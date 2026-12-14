
from django.db import models

from django.conf import settings

# Create your models here.
class Tool(models.Model):
      CATEGORIES = [
         ("electrical", "Electrical"),
         ("plumbing", "Plumbing"),
         ("painting", "Painting"),
         ("carpentry", "Carpentry"),
      ]

      LISTING_TYPES = [
         ("rent", "For Rent (price per day)"),
         ("sale", "For Sale"),
      ]

      owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tools")
      name  = models.CharField(max_length=100)
      category = models.CharField(max_length=20, choices=CATEGORIES)
      listing_type = models.CharField(max_length=10, choices=LISTING_TYPES)
      description = models.TextField(blank=True)

      price = models.DecimalField(max_digits=10, decimal_places=2)
      deposit = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
      county = models.CharField(max_length=50, blank=True)
      photo = models.ImageField(upload_to="tools/", null=True, blank=True)

      is_available = models.BooleanField(default=True) #false when the tool is out
      created_at = models.DateTimeField(auto_now_add=True)

      class Meta:
            ordering = ["-created_at"]

            
      def __str__(self):
          return f"{self.name} ({self.owner.username})"


class Interest(models.Model):
    # A class that inherits models.Model becomes a database table.
    # One row = one person saying "I'm interested" about one tool.

    tool = models.ForeignKey(
        Tool,                       # a ForeignKey means "this row points at ONE row in another table"; here, the Tool table
        on_delete=models.CASCADE,   # if the tool is deleted, its enquiries are deleted too (no orphans left behind)
        related_name="interests",   # lets us write tool.interests.all() to get every enquiry about a tool
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,   # our custom User table (the person who is interested)
        on_delete=models.CASCADE,   # if the user is deleted, their enquiries go too
        related_name="interests",   # lets us write user.interests.all()
    )
    message = models.CharField(max_length=500, blank=True)
    # A short optional note from the buyer. max_length caps it at 500 characters;
    # blank=True means the form may leave it empty.

    notified = models.BooleanField(default=False)
    # True once the email to the seller was sent. It starts False, so if sending
    # fails we can see in /admin/ which sellers were never told.

    created_at = models.DateTimeField(auto_now_add=True)
    # auto_now_add fills in the date and time automatically when the row is first saved.

    class Meta:
        # Meta holds settings about the table itself, not about a column.
        ordering = ["-created_at"]   # newest first; the minus sign means "descending"
        constraints = [
            # A constraint is a rule the DATABASE enforces, even if our code has a bug.
            models.UniqueConstraint(
                fields=["tool", "customer"],                 # this PAIR of values must be unique...
                name="one_interest_per_customer_per_tool",   # ...a name Django uses to identify the rule
            )
            # Result: the same person can't enquire twice about the same tool,
            # even if a double click sends two requests at the same instant.
        ]

    def __str__(self):
        # __str__ decides how a row is shown as text, e.g. in the admin panel.
        return f"{self.customer.username} -> {self.tool.name}"