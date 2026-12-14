
import re

from rest_framework import serializers
from .models import User


# Normalize Kenyan phone numbers
def normalize_phone(value):
    value = value.strip().replace(" ", "").replace("+", "")

    if re.fullmatch(r"0[71]\d{8}", value):
        value = "254" + value[1:]

    if not re.fullmatch(r"254[71]\d{8}", value):
        raise serializers.ValidationError(
            "Use a valid Kenyan phone number"
        )

    return value


# Registration serializer
class RegisterSerializer(serializers.ModelSerializer):

    phone = serializers.CharField()
    national_id = serializers.CharField(
        write_only=True,
        required=True
    )
    password = serializers.CharField(
        write_only=True,
        min_length=8
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "phone",
            "national_id",
            "county",
            "password",
            "email",
            "full_name",
            "role"
        ]

    def validate_phone(self, value):
        phone = normalize_phone(value)

        if User.objects.filter(phone=phone).exists():
            raise serializers.ValidationError(
                "Phone number already exists"
            )

        return phone

    def validate_email(self, value):
        email = value.strip().lower()

        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "Email already exists"
            )

        return email

    def validate_national_id(self, value):
        value = value.strip()

        if not re.fullmatch(r"\d{7,8}", value):
            raise serializers.ValidationError(
                "Enter a valid ID number (7 or 8 digits)."
            )

        if User.objects.filter(national_id=value).exists():
            raise serializers.ValidationError(
                "This National ID is already registered."
            )

        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


# User details serializer
class UserSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "full_name",
            "email",
            "phone",
            "county",
            "id_verified",
            "role"
        ]
class ProfileSerializer(serializers.ModelSerializer):
    # Used by /api/auth/me/ for both reading and editing a member's own profile.

    # Declared explicitly (like in RegisterSerializer) so DRF doesn't run its own
    # raw "must be unique" check before OUR cleaning code below.
    phone = serializers.CharField()
    email = serializers.EmailField()   # EmailField also checks the address format

    national_id_masked = serializers.SerializerMethodField()
    # A SerializerMethodField is read-only. Its value comes from get_national_id_masked below.

    class Meta:
        model = User
        fields = ["id", "username", "full_name", "email", "phone",
                  "county", "role", "id_verified", "national_id_masked"]
        # read_only_fields can be SEEN in responses but are ignored if a client sends them.
        # This stops someone making themselves an owner or verified by editing a request.
        read_only_fields = ["id", "username", "role", "id_verified"]

    def get_national_id_masked(self, obj):
        # obj is the User. Shows only the last 3 digits: 12345678 becomes *****678.
        nid = obj.national_id
        return "*" * max(len(nid) - 3, 0) + nid[-3:]

    def validate_phone(self, value):
        phone = normalize_phone(value)   # the same cleaner registration uses: 0712... becomes 254712...
        # exclude(pk=self.instance.pk) means "ignore this member's own row", so keeping
        # your own number doesn't count as a duplicate.
        if User.objects.filter(phone=phone).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("Phone number already exists")
        return phone

    def validate_email(self, value):
        email = value.strip().lower()   # store emails in lowercase
        # iexact ignores upper and lower case when comparing
        if User.objects.filter(email__iexact=email).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("Email already exists")
        return email

    def update(self, instance, validated_data):
        # update() runs when a valid edit is saved. instance = the member's current data.
        new_name = validated_data.get("full_name")
        # If the name is being changed, the old verification no longer applies.
        if new_name is not None and new_name != instance.full_name:
            instance.id_verified = False
        # super().update copies the new values onto instance and saves it.
        return super().update(instance, validated_data)   
