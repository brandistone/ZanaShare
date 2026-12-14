from django.conf import settings
from rest_framework import generics, permissions
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Plan, Subscription
from .serializers import PlanSerializer


class PlanListView(generics.ListAPIView):
    # GET /api/subscriptions/plans/ : the packages on offer.
    # Public (AllowAny), so a pricing section on the home page can use it later.
    queryset = Plan.objects.filter(is_active=True)
    serializer_class = PlanSerializer
    permission_classes = [permissions.AllowAny]


class MySubscriptionView(APIView):
    # GET /api/subscriptions/me/ : where this owner stands right now.
    # The dashboard, the subscription page and the listing form all use it.
    def get(self, request):
        active = Subscription.active_for(request.user)
        return Response({
            "active": active is not None,
            "plan": active.plan.name if active else None,
            "max_tools": active.plan.max_tools if active else None,   # None = unlimited
            "paid_until": Subscription.paid_until(request.user),
            "tools_used": request.user.tools.count(),
        })


class TestActivateView(APIView):
    # TEMPORARY. Grants a plan WITHOUT payment so you can build and test the flow.
    # It refuses to run unless DEBUG is True. We delete this view when real
    # M-Pesa payment replaces it, because leaving it would mean free subscriptions.
    def post(self, request):
        if not settings.DEBUG:
            raise PermissionDenied("Test payments are disabled.")
        if request.user.role != "owner":
            raise PermissionDenied("Only owner accounts can subscribe.")

        # The plan id arrives in the request body as {"plan_id": 2}.
        try:
            plan = Plan.objects.filter(pk=int(request.data.get("plan_id")), is_active=True).first()
        except (TypeError, ValueError):
            plan = None
        if plan is None:
            raise ValidationError({"detail": "Choose a valid plan."})

        Subscription.grant(request.user, plan)
        return Response({"detail": f"{plan.name} plan activated (test mode)."})