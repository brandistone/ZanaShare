from rest_framework import generics, permissions
from .models import Tool
from .serializers import ToolSerializer
from .permissions import IsOwnerOrReadOnly
from rest_framework.exceptions import PermissionDenied
from subscriptions.models import Subscription
import logging                                   # Python's tool for writing messages to the server log

from django.core.mail import EmailMessage        # builds and sends an email
from django.shortcuts import get_object_or_404   # fetch a row, or reply "404 not found" if it doesn't exist
from rest_framework.exceptions import PermissionDenied, ValidationError
# PermissionDenied = reply 403 ("you may not do that"); ValidationError = reply 400 ("bad request")
from rest_framework.response import Response     # what a view sends back (JSON)
from rest_framework.views import APIView         # base class for views where we write get() and post() ourselves

from .models import Tool, Interest               # the two tables we use here ("." = this same app)         # base class for views where we write get() and post() ourselves
from decimal import Decimal, InvalidOperation






class ToolListCreateView(generics.ListCreateAPIView):
    # ListCreate = GET gives a list of tools, POST adds a new one.
    serializer_class = ToolSerializer
    # The default in settings already requires login, so only logged-in users get here.

    def get_queryset(self):
        # Start with every tool; select_related fetches the owner in the same
        # database query, which is faster than one extra query per tool.
        qs = Tool.objects.select_related("owner")
        p = self.request.query_params   # the ?key=value part of the address

        # ?mine=true -> only MY tools (including ones not available).
        # Otherwise show only available tools, for browsing.
        if p.get("mine") == "true":
            qs = qs.filter(owner=self.request.user)
        else:
            qs = qs.filter(is_available=True)

        # Optional filters. Each one narrows the list only if it was given.
        if p.get("county"):
            qs = qs.filter(county__icontains=p["county"])       # icontains ignores case
        if p.get("category"):
            qs = qs.filter(category=p["category"])
        if p.get("listing_type"):
            qs = qs.filter(listing_type=p["listing_type"])
        if p.get("q"):
            qs = qs.filter(name__icontains=p["q"])              # search by name
        return qs

    def perform_create(self, serializer):
        # The real lock. Hiding links in React is only for looks, because anyone can
        # call the API directly. Each refusal is a 403 with a message React can show.
        user = self.request.user

        if user.role != "owner":
            raise PermissionDenied("Only owner accounts can list tools.")

        # No running subscription means no listing.
        active = Subscription.active_for(user)
        if active is None:
            raise PermissionDenied("Subscribe to a plan before listing tools.")

        # Plans can cap the number of tools. max_tools of None means unlimited.
        limit = active.plan.max_tools
        if limit is not None and user.tools.count() >= limit:
            raise PermissionDenied(
                f"Your {active.plan.name} plan allows {limit} tools. Upgrade to list more."
            )

        serializer.save(owner=user)


class ToolDetailView(generics.RetrieveUpdateDestroyAPIView):
    # One tool: GET reads it, PUT/PATCH edits it, DELETE removes it.
    queryset = Tool.objects.select_related("owner")
    serializer_class = ToolSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]


logger = logging.getLogger(__name__)
# A logger writes notes to the server terminal. __name__ is this file's name,
# so a note shows which file wrote it. We use it below when an email fails.


def owner_contact(owner):
    # A small helper that returns the details we reveal about a seller.
    # It is a function so the same list is used in two places (GET and POST below).
    return {
        "name": owner.full_name,    # the seller's full name
        "email": owner.email,       # so the buyer can write to them
        "phone": owner.phone,       # so the buyer can call them
        "county": owner.county,     # so the buyer knows where they are
        # national_id is NOT here on purpose: an ID number must never be sent to anyone.
    }


class ToolInterestView(APIView):
    # One view that handles two request types on the same address:
    # /api/tools/<id>/interest/   (GET = "have I asked already?", POST = "I'm interested")

    def get(self, request, pk):
        # Runs for GET requests. "pk" is the tool's id, taken from the address by urls.py.
        tool = get_object_or_404(Tool.objects.select_related("owner"), pk=pk)
        # Find the tool with this id, or answer 404. select_related("owner") fetches the
        # owner in the same database query, instead of making a second query later.

        interested = Interest.objects.filter(tool=tool, customer=request.user).exists()
        # Look for an enquiry from the person making this request (request.user comes from
        # their login token). exists() answers True or False without loading the row.

        return Response({
            "verified": request.user.id_verified,
            # Tells React whether this person's ID is verified, so it can show or hide the button.
            "interested": interested,
            # Tells React whether they already asked, so a page reload still shows the seller's details.
            "contact": owner_contact(tool.owner) if interested else None,
            # The seller's details are included ONLY if they already asked. Otherwise None (empty).
        })

    def post(self, request, pk):
        # Runs for POST requests: the person clicked "I'm interested".
        tool = get_object_or_404(Tool.objects.select_related("owner"), pk=pk)   # same lookup as above
        user = request.user   # shorter name for the person asking

        if tool.owner_id == user.id:
            # owner_id is the id of the tool's owner. If it equals the asker's id, they own this tool.
            raise PermissionDenied("This is your own listing.")
            # raise stops the view and sends a 403 reply with this message.

        if not user.id_verified:
            # The buyer's own ID must be verified, because THEIR details are about to be sent to a stranger.
            raise PermissionDenied("Your ID must be verified before you can contact sellers.")

        already = Interest.objects.filter(tool=tool, customer=user).exists()
        # Have they asked about this tool before? Used in the next check.

        if not tool.is_available and not already:
            # A sold or rented-out tool takes no NEW enquiries. People who already asked
            # may still reload the page, so we only block people who haven't asked.
            raise ValidationError({"detail": "This tool is no longer available."})

        message = str(request.data.get("message", "")).strip()[:500]
        # request.data holds what React sent. .get("message", "") reads it, or "" if absent.
        # str() makes sure it is text, .strip() trims spaces at both ends,
        # and [:500] cuts it to 500 characters in case someone sent a huge message.

        interest, created = Interest.objects.get_or_create(
            tool=tool, customer=user,            # look for a row with this tool and this customer
            defaults={"message": message},       # if none exists, create one with this message
        )
        # get_or_create returns TWO things: the row, and True/False for "was it just created?".
        # Clicking twice gives created=False the second time, so no second email is sent.

        if created:
            # Only a NEW enquiry sends an email.
            price = f"KES {tool.price:,.0f}" + (" per day" if tool.listing_type == "rent" else "")
            # f"..." puts values inside text. ":,.0f" formats a number with commas and no decimals
            # (8500 becomes 8,500). Rentals get " per day" added; sales don't.

            body = (
                f"Hello {tool.owner.full_name},\n\n"                                    # greeting; \n is a new line
                f"{user.full_name} is interested in your tool \"{tool.name}\" ({price}).\n\n"
                f"Their details:\n"
                f"  Name:   {user.full_name}\n"                                        # the buyer's name
                f"  Email:  {user.email}\n"                                            # the buyer's email
                f"  Phone:  {user.phone}\n"                                            # the buyer's phone
                f"  County: {user.county or 'not given'}\n\n"                          # county, or "not given" if empty
                f"Message: {message or '(none)'}\n\n"                                   # their note, or "(none)"
                f"Reply to this email to reach them directly, or call the number above.\n\n"
                f"- ZanaShare"
            )
            # The brackets around the pieces join them into one long piece of text.

            try:
                # try/except: attempt something that might fail, and handle the failure
                # instead of crashing. Email servers can be down or misconfigured.
                EmailMessage(
                    subject=f"Someone is interested in your {tool.name}",   # the subject line
                    body=body,                                               # the text we built above
                    to=[tool.owner.email],                                   # sent to the seller (a list, so several are possible)
                    reply_to=[user.email],                                   # pressing Reply writes to the BUYER, not to ZanaShare
                ).send()                                                     # send it (or print it, in console mode)

                interest.notified = True                                     # remember that the seller was told
                interest.save(update_fields=["notified"])                    # save only that one column

            except Exception:
                # If anything above failed, we end up here instead of crashing.
                logger.exception("Could not email seller about interest %s", interest.pk)
                # Write the full error to the server log. "notified" stays False,
                # so the enquiry isn't lost and you can see it in /admin/.

        return Response(
            {"interested": True, "contact": owner_contact(tool.owner)},     # React uses this to show the seller's details
            status=201 if created else 200,                                  # 201 = "created"; 200 = "already existed"
        )
    
def as_money(value):
    # Turns "500" into Decimal("500"), or None if it isn't a usable number.
    # Without this, typing "abc" in a price box would crash the request.
    try:
        number = Decimal(value)
    except (InvalidOperation, TypeError):
        return None
    return number if number.is_finite() else None   # rejects "NaN" and "Infinity"
