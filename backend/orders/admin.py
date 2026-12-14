from django.contrib import admin
from .models import Order, OrderItem, CartItem, WishlistItem


class OrderItemInline(admin.TabularInline):
    model = OrderItem   # shows an order's items inside the order's own page
    extra = 0           # no empty extra rows


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("id", "buyer", "seller", "status", "total", "paid", "created_at")
    list_filter = ("status", "paid")
    inlines = [OrderItemInline]


admin.site.register(CartItem)
admin.site.register(WishlistItem)