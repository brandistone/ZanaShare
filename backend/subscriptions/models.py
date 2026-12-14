from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class Plan(models.Model):
    # A package an owner can buy. You edit these in the admin panel or the shell,
    # so changing a price never needs a code change.
    name = models.CharField(max_length=50)
    price = models.DecimalField(max_digits=10, decimal_places=2)   # in KES
    days = models.PositiveIntegerField()                           # how long it lasts
    # How many tools the owner may have listed. null (empty) means unlimited.
    max_tools = models.PositiveIntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)                  # False hides it from owners

    class Meta:
        ordering = ["price"]   # cheapest first

    def __str__(self):
        return f"{self.name} (KES {self.price})"


class Subscription(models.Model):
    # One row per purchase. Keeping every purchase (instead of one row that gets
    # overwritten) gives us a payment history for free.
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="subscriptions"
    )
    # PROTECT: a plan that people have bought can't be deleted, so history stays intact.
    plan = models.ForeignKey(Plan, on_delete=models.PROTECT)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    @classmethod
    def active_for(cls, user):
        # The subscription that is running RIGHT NOW, or None.
        # starts_at__lte means "starts at or before now", ends_at__gt means "ends after now".
        now = timezone.now()
        return (
            cls.objects.filter(owner=user, starts_at__lte=now, ends_at__gt=now)
            .select_related("plan")
            .first()
        )

    @classmethod
    def paid_until(cls, user):
        # The latest end date across all purchases (may be in the past), or None.
        last = cls.objects.filter(owner=user).order_by("-ends_at").first()
        return last.ends_at if last else None

    @classmethod
    def grant(cls, user, plan):
        # Create a subscription. If the owner is still covered, the new one starts
        # when the old one ends, so renewing early never loses days.
        now = timezone.now()
        latest = cls.paid_until(user)
        start = latest if latest and latest > now else now
        return cls.objects.create(
            owner=user, plan=plan,
            starts_at=start, ends_at=start + timedelta(days=plan.days),
        )

    def __str__(self):
        return f"{self.owner.username}: {self.plan.name} until {self.ends_at:%Y-%m-%d}"