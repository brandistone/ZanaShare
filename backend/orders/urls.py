from django.urls import path
from .views import (
    CartView, CartItemView, CheckoutView, OrderListView, OrderStatusView,
    WishlistView, WishlistToggleView,
)

urlpatterns = [
    path("", OrderListView.as_view()),                          # /api/orders/
    path("cart/", CartView.as_view()),                          # /api/orders/cart/
    path("cart/<int:pk>/", CartItemView.as_view()),             # /api/orders/cart/7/
    path("checkout/", CheckoutView.as_view()),                  # /api/orders/checkout/
    path("<int:pk>/status/", OrderStatusView.as_view()),        # /api/orders/3/status/
    path("wishlist/", WishlistView.as_view()),                  # /api/orders/wishlist/
    path("wishlist/toggle/", WishlistToggleView.as_view()),     # /api/orders/wishlist/toggle/
]