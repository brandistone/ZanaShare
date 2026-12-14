from django.urls import path
from .views import PlanListView, MySubscriptionView, TestActivateView

urlpatterns = [
    path("plans/", PlanListView.as_view()),            # /api/subscriptions/plans/
    path("me/", MySubscriptionView.as_view()),         # /api/subscriptions/me/
    path("test-activate/", TestActivateView.as_view()),  # temporary
]