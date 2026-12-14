from django.urls import path
from .views import SubscribePaymentView, CallbackView, PaymentStatusView

urlpatterns = [
    path("subscribe/", SubscribePaymentView.as_view()),   # /api/payments/subscribe/
    path("callback/<str:secret>/", CallbackView.as_view()),         # Safaricom reports the result
    path("<int:pk>/", PaymentStatusView.as_view()),                 

]