import logging

from django.conf import settings
from django.contrib.auth.tokens import default_token_generator   # makes and checks one-time reset tokens
from django.core.mail import EmailMessage
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode   # turn the user id into link-safe text and back
from rest_framework import generics, permissions
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import User
from .serializers import RegisterSerializer, ProfileSerializer

logger = logging.getLogger(__name__)


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []   # ignore any old login token a visitor's browser still holds


class MeView(generics.RetrieveUpdateAPIView):
    # /api/auth/me/ : GET reads my profile, PATCH changes it.
    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user   # always MY profile, never someone else's


class ChangePasswordView(APIView):
    # /api/auth/password/ : for a logged-in member who knows their current password.
    def post(self, request):
        user = request.user
        current = request.data.get("current_password", "")
        new = request.data.get("new_password", "")
        if not user.check_password(current):
            raise ValidationError({"current_password": ["Current password is wrong."]})
        if len(new) < 8:
            raise ValidationError({"new_password": ["Use at least 8 characters."]})
        if new == current:
            raise ValidationError({"new_password": ["Choose a password different from the current one."]})
        user.set_password(new)   # set_password HASHES it
        user.save()
        return Response({"detail": "Password changed."})


class ForgotPasswordView(APIView):
    # POST /api/auth/forgot-password/ {"email": "..."}
    # Open to everyone. authentication_classes = [] matters here: a visitor's browser may
    # still hold an EXPIRED login token, and Django would reject the request because of it.
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        user = User.objects.filter(email__iexact=email, is_active=True).first()

        if user:
            # uid = the user's id as link-safe text. token = a one-time code that Django
            # derives from the user's current password, so it STOPS working the moment the
            # password changes (single use), and it also expires after a few days.
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password/{uid}/{token}"
            try:
                EmailMessage(
                    subject="Reset your ZanaShare password",
                    body=(
                        f"Hello {user.full_name},\n\nSomeone asked to reset your ZanaShare password. "
                        f"Open this link to choose a new one:\n\n{link}\n\n"
                        f"If it wasn't you, ignore this email and your password stays the same.\n\n- ZanaShare"
                    ),
                    to=[user.email],
                ).send()
            except Exception:
                logger.exception("Could not send reset email to user %s", user.pk)

        # The SAME answer whether or not the email exists. Otherwise this form would let
        # a stranger test which email addresses have accounts.
        return Response({"detail": "If that email is registered, a reset link has been sent."})


class ResetPasswordView(APIView):
    # POST /api/auth/reset-password/ {"uid": "...", "token": "...", "new_password": "..."}
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        uid = str(request.data.get("uid", ""))
        token = str(request.data.get("token", ""))
        new = str(request.data.get("new_password", ""))

        # Turn the link-safe text back into the user's id and find them.
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(uid)))
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        # One message for every kind of failure, so it reveals nothing.
        if user is None or not default_token_generator.check_token(user, token):
            raise ValidationError({"detail": "This reset link is invalid or has expired."})
        if len(new) < 8:
            raise ValidationError({"new_password": ["Use at least 8 characters."]})

        user.set_password(new)
        user.save()   # saving a new password also kills the token, so the link works once
        return Response({"detail": "Password reset. You can log in now."})