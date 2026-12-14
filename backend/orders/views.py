from datetime import date
from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from tools.models import Tool
from tools.serializers import ToolSerializer
from .emails import send_safe
from .models import CartItem, Order, OrderItem, WishlistItem


# ---------- helpers ----------

def line_total(tool, days):
    # Rentals cost price x days. A sale is just the price.
    return tool.price * days if tool.listing_type == "rent" else tool.price


def cart_payload(request):
    # Builds the JSON for the whole cart: every line, plus the total.
    items = CartItem.objects.filter(user=request.user).select_related("tool", "tool__owner")
    rows, total = [], Decimal("0")
    for it in items:
        t = it.tool
        lt = line_total(t, it.days)
        total += lt
        rows.append({
            "id": it.id,
            "days": it.days,
            "line_total": lt,
            "tool": {
                "id": t.id, "name": t.name, "county": t.county, "price": t.price,
                "listing_type": t.listing_type, "is_available": t.is_available,
                "owner_name": t.owner.full_name,
                # build_absolute_uri turns "/media/x.jpg" into a full web address
                "photo": request.build_absolute_uri(t.photo.url) if t.photo else None,
            },
        })
    return {"items": rows, "total": total}


def order_payload(order, viewer):
    # Builds the JSON for one order. viewer is "buyer" or "seller".
    other = order.seller if viewer == "buyer" else order.buyer   # the person on the other side
    # Sellers always see the buyer's contact (buyers must be verified to order).
    # Buyers see the seller's contact only after the seller confirms.
    show_contact = viewer == "seller" or order.status in ("confirmed", "completed")
    return {
        "id": order.id, "status": order.status, "start_date": order.start_date,
        "total": order.total, "paid": order.paid, "created_at": order.created_at,
        "items": [
            {"id": i.id, "tool_id": i.tool_id, "name": i.tool_name, "listing_type": i.listing_type,
             "unit_price": i.unit_price, "days": i.days, "line_total": i.line_total}
            for i in order.items.all()
        ],
        "other": {
            "name": other.full_name,
            "email": other.email if show_contact else None,    # None = hidden for now
            "phone": other.phone if show_contact else None,
            "county": other.county if show_contact else None,
        },
    }


def describe(order):
    # The item lines used in emails.
    lines = []
    for i in order.items.all():
        rent = i.listing_type == "rent"
        detail = f" x {i.days} day(s)" if rent else ""
        lines.append(f"  - {i.tool_name}: KES {i.unit_price:,.0f}{' per day' if rent else ''}{detail} = KES {i.line_total:,.0f}")
    return "\n".join(lines)


# ---------- cart ----------

class CartView(APIView):
    # GET /api/orders/cart/  -> my cart.   POST -> add a tool {"tool_id": 5}.
    def get(self, request):
        return Response(cart_payload(request))

    def post(self, request):
        try:
            tool_id = int(request.data.get("tool_id"))
        except (TypeError, ValueError):
            raise ValidationError({"detail": "Choose a tool."})
        tool = get_object_or_404(Tool, pk=tool_id)

        if tool.owner_id == request.user.id:
            raise PermissionDenied("You can't order your own tool.")
        if not tool.is_available:
            raise ValidationError({"detail": "This tool is no longer available."})

        CartItem.objects.get_or_create(user=request.user, tool=tool)   # a second click changes nothing
        return Response(cart_payload(request), status=201)


class CartItemView(APIView):
    # /api/orders/cart/<id>/ : PATCH changes the rental days, DELETE removes the line.
    # Filtering by user=request.user means nobody can touch someone else's cart.
    def patch(self, request, pk):
        item = get_object_or_404(CartItem, pk=pk, user=request.user)
        try:
            days = int(request.data.get("days"))
        except (TypeError, ValueError):
            raise ValidationError({"detail": "Enter a number of days."})
        if not 1 <= days <= 90:
            raise ValidationError({"detail": "Choose between 1 and 90 days."})
        item.days = days
        item.save(update_fields=["days"])
        return Response(cart_payload(request))

    def delete(self, request, pk):
        get_object_or_404(CartItem, pk=pk, user=request.user).delete()
        return Response(cart_payload(request))


# ---------- checkout ----------

class CheckoutView(APIView):
    # POST /api/orders/checkout/ {"start_date": "2026-12-20"}
    def post(self, request):
        user = request.user

        if not user.id_verified:
            raise PermissionDenied("Your ID must be verified before you can place an order.")

        items = list(CartItem.objects.filter(user=user).select_related("tool", "tool__owner"))
        if not items:
            raise ValidationError({"detail": "Your cart is empty."})

        gone = [i.tool.name for i in items if not i.tool.is_available]
        if gone:
            raise ValidationError({"detail": "No longer available: " + ", ".join(gone) + ". Remove them and try again."})

        # Rentals need a start date; a cart of only purchases doesn't.
        start = None
        if any(i.tool.listing_type == "rent" for i in items):
            try:
                start = date.fromisoformat(str(request.data.get("start_date")))
            except ValueError:
                raise ValidationError({"start_date": ["Choose the date you need the tools."]})
            if start < date.today():
                raise ValidationError({"start_date": ["The start date can't be in the past."]})

        # Group the cart lines by seller: one order per seller.
        by_seller = {}
        for i in items:
            by_seller.setdefault(i.tool.owner_id, []).append(i)

        created = []
        # atomic = all-or-nothing. If any step fails, nothing is saved, so we never end up
        # with half an order or tools reserved by an order that doesn't exist.
        with transaction.atomic():
            for group in by_seller.values():
                seller = group[0].tool.owner
                total = sum((line_total(i.tool, i.days) for i in group), Decimal("0"))
                has_rent = any(i.tool.listing_type == "rent" for i in group)
                order = Order.objects.create(
                    buyer=user, seller=seller, total=total,
                    start_date=start if has_rent else None,
                )
                for i in group:
                    t = i.tool
                    rent = t.listing_type == "rent"
                    # Reserve the tool in ONE database step: it only flips if it is still
                    # available. If someone else got it a split second earlier, 0 rows change,
                    # and we cancel the whole checkout.
                    if not Tool.objects.filter(pk=t.pk, is_available=True).update(is_available=False):
                        raise ValidationError({"detail": f"{t.name} was just taken by someone else."})
                    OrderItem.objects.create(
                        order=order, tool=t, tool_name=t.name, listing_type=t.listing_type,
                        unit_price=t.price, days=i.days if rent else 1, line_total=line_total(t, i.days),
                    )
                created.append(order)
            CartItem.objects.filter(user=user).delete()   # the cart is emptied only if all of the above worked

        # Emails go AFTER the transaction, so a slow mail server can't hold the database.
        for order in created:
            when = f"Needed from: {order.start_date}\n" if order.start_date else ""
            send_safe(
                subject=f"New order #{order.id} on ZanaShare",
                body=(
                    f"Hello {order.seller.full_name},\n\n{user.full_name} has ordered from you:\n\n"
                    f"{describe(order)}\n\nTotal: KES {order.total:,.0f}\n{when}\n"
                    f"Buyer details:\n  Email:  {user.email}\n  Phone:  {user.phone}\n  County: {user.county or 'not given'}\n\n"
                    f"Open ZanaShare > Incoming orders to confirm or decline it.\n\n- ZanaShare"
                ),
                to=order.seller.email, reply_to=user.email,
            )
        return Response({"orders": [o.id for o in created]}, status=201)


# ---------- orders ----------

class OrderListView(APIView):
    # GET /api/orders/?as=buyer  -> orders I placed.   ?as=seller -> orders I received.
    def get(self, request):
        viewer = "seller" if request.query_params.get("as") == "seller" else "buyer"
        # {viewer: user} becomes buyer=user or seller=user, whichever field we need.
        orders = (
            Order.objects.filter(**{viewer: request.user})
            .select_related("buyer", "seller").prefetch_related("items")
        )
        return Response([order_payload(o, viewer) for o in orders])


# Who may move an order to which status. Anything not listed here is refused.
ALLOWED = {
    ("seller", "pending"): {"confirmed", "cancelled"},      # accept or decline
    ("seller", "confirmed"): {"completed", "cancelled"},    # finish, or call it off
    ("buyer", "pending"): {"cancelled"},                    # the buyer can cancel before it is accepted
}


class OrderStatusView(APIView):
    # POST /api/orders/<id>/status/ {"status": "confirmed"}
    def post(self, request, pk):
        order = get_object_or_404(Order.objects.select_related("buyer", "seller"), pk=pk)
        user = request.user

        if user.id == order.seller_id:
            actor = "seller"
        elif user.id == order.buyer_id:
            actor = "buyer"
        else:
            raise NotFound()   # 404, not 403: don't confirm that someone else's order exists

        new = request.data.get("status")
        if new not in ALLOWED.get((actor, order.status), set()):
            raise ValidationError({"detail": "That change isn't allowed for this order."})

        with transaction.atomic():
            order.status = new
            order.save(update_fields=["status", "updated_at"])
            ids = list(order.items.filter(tool__isnull=False).values_list("tool_id", flat=True))
            if new == "cancelled":
                # Cancelled: every tool in the order goes back on sale.
                Tool.objects.filter(pk__in=ids).update(is_available=True)
            elif new == "completed":
                # Completed: rented tools are returned and can be rented again.
                # Sold tools stay unavailable, because they now belong to the buyer.
                rent_ids = list(order.items.filter(listing_type="rent", tool__isnull=False).values_list("tool_id", flat=True))
                Tool.objects.filter(pk__in=rent_ids).update(is_available=True)

        # Tell the other person.
        other = order.buyer if actor == "seller" else order.seller
        send_safe(
            subject=f"Order #{order.id} is now {new}",
            body=f"Hello {other.full_name},\n\nOrder #{order.id} is now {new}.\n\n{describe(order)}\n\n- ZanaShare",
            to=other.email, reply_to=user.email,
        )
        return Response(order_payload(order, actor))


# ---------- wishlist ----------

class WishlistView(APIView):
    # GET /api/orders/wishlist/ -> the saved tools, and a list of their ids (for the hearts).
    def get(self, request):
        tools = Tool.objects.filter(wishlisted_by__user=request.user).select_related("owner")
        return Response({
            "ids": list(tools.values_list("id", flat=True)),
            "tools": ToolSerializer(tools, many=True, context={"request": request}).data,
        })


class WishlistToggleView(APIView):
    # POST /api/orders/wishlist/toggle/ {"tool_id": 5} -> saves it, or removes it if already saved.
    def post(self, request):
        try:
            tool_id = int(request.data.get("tool_id"))
        except (TypeError, ValueError):
            raise ValidationError({"detail": "Choose a tool."})
        tool = get_object_or_404(Tool, pk=tool_id)
        obj, created = WishlistItem.objects.get_or_create(user=request.user, tool=tool)
        if not created:
            obj.delete()   # it was already saved, so this click un-saves it
        return Response({"wished": created})