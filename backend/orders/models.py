from django.conf import settings   # gives us AUTH_USER_MODEL, our custom User
from django.db import models


class CartItem(models.Model):
    # One row = one tool sitting in one member's cart.
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="cart_items")
    # "tools.Tool" names another app's model as text, which avoids circular imports.
    tool = models.ForeignKey("tools.Tool", on_delete=models.CASCADE, related_name="in_carts")
    days = models.PositiveIntegerField(default=1)      # rental days; ignored for sales
    added_at = models.DateTimeField(auto_now_add=True)  # filled in automatically on creation

    class Meta:
        ordering = ["-added_at"]   # newest first
        constraints = [
            # The database itself refuses the same tool twice in one cart.
            models.UniqueConstraint(fields=["user", "tool"], name="one_cart_line_per_tool")
        ]


class WishlistItem(models.Model):
    # One row = one tool a member has saved with the heart button.
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist_items")
    tool = models.ForeignKey("tools.Tool", on_delete=models.CASCADE, related_name="wishlisted_by")
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-added_at"]
        constraints = [models.UniqueConstraint(fields=["user", "tool"], name="one_wish_per_tool")]


class Order(models.Model):
    # One order = one buyer buying from ONE seller. A cart holding tools from two owners
    # becomes two orders, so each owner only ever sees their own part.
    STATUSES = [
        ("pending", "Pending"),        # placed; waiting for the seller to respond
        ("confirmed", "Confirmed"),    # the seller accepted it
        ("completed", "Completed"),    # handed over / returned: finished
        ("cancelled", "Cancelled"),    # declined or cancelled
    ]

    buyer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="orders_placed")
    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="orders_received")
    status = models.CharField(max_length=10, choices=STATUSES, default="pending")
    start_date = models.DateField(null=True, blank=True)       # when rented tools are needed; empty for sales
    total = models.DecimalField(max_digits=12, decimal_places=2)   # the order's total in KES
    paid = models.BooleanField(default=False)                  # M-Pesa will switch this on later
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)           # refreshed on every save

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Order #{self.pk}: {self.buyer.username} from {self.seller.username} ({self.status})"


class OrderItem(models.Model):
    # One row per tool in an order. The name and price are COPIED here ("snapshot"),
    # so the order history stays correct even if the owner later edits or deletes the tool.
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    # SET_NULL: if the tool is deleted, this row stays and just loses its link.
    tool = models.ForeignKey("tools.Tool", on_delete=models.SET_NULL, null=True, blank=True, related_name="order_items")
    tool_name = models.CharField(max_length=100)
    listing_type = models.CharField(max_length=10)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)   # price at the moment of ordering
    days = models.PositiveIntegerField(default=1)
    line_total = models.DecimalField(max_digits=12, decimal_places=2)