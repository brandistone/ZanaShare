from django.db import models

# Create your models here.

from django.conf import settings
from django.db import models


class Payment(models.Model):
    # One row per payment attempt. We keep failed and cancelled ones too, so you
    # have a full history and can investigate "I paid but nothing happened".
    STATUSES = [
        ("pending", "Pending"),       # prompt sent, waiting for the person to enter their PIN
        ("success", "Success"),       # Safaricom confirmed the money
        ("failed", "Failed"),         # rejected, or the PIN was wrong or timed out
        ("cancelled", "Cancelled"),   # the person dismissed the prompt
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="payments"
    )
    # The plan being paid for. A string "subscriptions.Plan" refers to another app's
    # model by name, which avoids import loops. PROTECT stops a paid-for plan being
    # deleted. null=True because later payments (rentals, purchases) won't have a plan.
    plan = models.ForeignKey(
        "subscriptions.Plan", on_delete=models.PROTECT, null=True, blank=True
    )

    amount = models.DecimalField(max_digits=10, decimal_places=2)   # KES
    phone = models.CharField(max_length=12)                         # the number that pays, 2547...
    status = models.CharField(max_length=10, choices=STATUSES, default="pending")

    # Safaricom's reference numbers for this attempt. checkout_request_id is how the
    # callback in step M3 finds the right Payment, so it is indexed for fast lookup.
    merchant_request_id = models.CharField(max_length=60, blank=True)
    checkout_request_id = models.CharField(max_length=60, blank=True, db_index=True)
    # The receipt code, like "QGR7XYZ123", which appears in the person's M-Pesa SMS.
    mpesa_receipt = models.CharField(max_length=30, blank=True)
    # Safaricom's own explanation of the outcome, e.g. "Request cancelled by user".
    result_desc = models.CharField(max_length=255, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)   # refreshed on every save

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.username} KES {self.amount} ({self.status})"