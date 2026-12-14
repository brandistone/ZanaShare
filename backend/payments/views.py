import secrets            # compare_digest compares secrets without leaking timing hints
from decimal import Decimal

import requests
from django.conf import settings
from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.serializers import normalize_phone
from subscriptions.models import Plan, Subscription
from . import mpesa
from .models import Payment


class SubscribePaymentView(APIView):
    # POST /api/payments/subscribe/   body: {"plan_id": 2, "phone": "0712345678"}
    # Starts a payment for a plan. It does NOT grant the subscription: only a confirmed
    # payment does that (step M3). Login is required by the project-wide default.
    def post(self, request):
        user = request.user

        if user.role != "owner":
            raise PermissionDenied("Only owner accounts can subscribe.")

        # Find the plan. The price is read from OUR database, never from the request,
        # so nobody can pay KES 1 for a yearly plan by editing the request.
        try:
            plan = Plan.objects.get(pk=int(request.data.get("plan_id")), is_active=True)
        except (TypeError, ValueError, Plan.DoesNotExist):
            raise ValidationError({"detail": "Choose a valid plan."})

        # Pay from the number given, or the account's own number if none was given.
        phone = normalize_phone(str(request.data.get("phone") or user.phone))

        # Record the attempt BEFORE contacting Safaricom, so a record exists even if
        # something fails halfway.
        payment = Payment.objects.create(user=user, plan=plan, amount=plan.price, phone=phone)

        try:
            result = mpesa.stk_push(
                phone=phone,
                amount=plan.price,
                reference=f"SUB{payment.id}",
                description="Subscription",
            )
        except requests.RequestException:
            payment.status = "failed"
            payment.result_desc = "Could not reach M-Pesa."
            payment.save()
            raise ValidationError({"detail": "Could not reach M-Pesa. Please try again."})

        # ResponseCode "0" means Safaricom ACCEPTED the request and sent the prompt.
        # It does not mean the person has paid yet.
        if str(result.get("ResponseCode")) != "0":
            payment.status = "failed"
            payment.result_desc = (
                result.get("errorMessage") or result.get("ResponseDescription") or "Request rejected."
            )[:255]
            payment.save()
            raise ValidationError({"detail": payment.result_desc})

        # Keep Safaricom's reference numbers: the callback uses them to find this payment.
        payment.merchant_request_id = result.get("MerchantRequestID", "")
        payment.checkout_request_id = result.get("CheckoutRequestID", "")
        payment.save()

        return Response(
            {
                "payment_id": payment.id,
                "detail": result.get("CustomerMessage", "Check your phone to enter your M-Pesa PIN."),
            },
            status=201,
        )

class CallbackView(APIView):
    # POST /api/payments/callback/<secret>/ : called BY SAFARICOM, not by our React app.
    # No login is possible here, so authentication is switched off and anyone may call.
    # The secret in the address and the checks below are what protect it.
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, secret):
        # Wrong or missing secret: pretend the page doesn't exist.
        if not settings.MPESA_CALLBACK_SECRET or not secrets.compare_digest(
            secret, settings.MPESA_CALLBACK_SECRET
        ):
            raise Http404

        # Whatever happens below, we answer Safaricom with this "received" message.
        # If we answered with an error, Safaricom might keep re-sending.
        ack = Response({"ResultCode": 0, "ResultDesc": "Accepted"})

        # Dig out the parts we need. If the shape is wrong, ignore it quietly.
        try:
            cb = request.data["Body"]["stkCallback"]
            checkout_id = cb["CheckoutRequestID"]
            code = int(cb["ResultCode"])
        except (KeyError, TypeError, ValueError):
            return ack

        # Find the payment this result belongs to.
        payment = Payment.objects.filter(checkout_request_id=checkout_id).first()

        # Unknown payment, or one already settled: do nothing. This is what stops a
        # repeated or replayed callback from granting a second subscription.
        if payment is None or payment.status != "pending":
            return ack

        payment.result_desc = str(cb.get("ResultDesc", ""))[:255]

        if code == 0:
            # Turn the list of {"Name": ..., "Value": ...} items into a dictionary.
            items = {
                i.get("Name"): i.get("Value")
                for i in cb.get("CallbackMetadata", {}).get("Item", [])
            }
            paid = Decimal(str(items.get("Amount", 0)))

            # The amount paid must cover what we asked for.
            if paid < Decimal(int(payment.amount)):
                payment.status = "failed"
                payment.result_desc = "Amount paid did not match the plan price."
                payment.save()
                return ack

            # atomic: either BOTH happen (payment marked paid AND subscription granted)
            # or NEITHER does, so a crash halfway can't leave a paid-but-unsubscribed owner.
            with transaction.atomic():
                payment.status = "success"
                payment.mpesa_receipt = str(items.get("MpesaReceiptNumber", ""))[:30]
                payment.save()
                Subscription.grant(payment.user, payment.plan)
        else:
            # 1032 means the person dismissed the prompt; anything else is a failure.
            payment.status = "cancelled" if code == 1032 else "failed"
            payment.save()

        return ack


class PaymentStatusView(APIView):
    # GET /api/payments/<id>/ : React asks this every few seconds while the person is
    # entering their PIN. Filtering by user=request.user means nobody can read
    # someone else's payment by guessing ids.
    def get(self, request, pk):
        payment = get_object_or_404(Payment, pk=pk, user=request.user)
        return Response({
            "status": payment.status,
            "detail": payment.result_desc,
            "receipt": payment.mpesa_receipt,
        })    