from django.contrib import admin

# Register your models here.
from django.contrib import admin
from .models import Payment

@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    # Lets you watch payments in /admin/ while we build and test.
    list_display = ("id", "user", "amount", "phone", "status", "mpesa_receipt", "created_at")
    list_filter = ("status",)