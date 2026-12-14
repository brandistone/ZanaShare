from rest_framework import serializers
from .models import Tool


class ToolSerializer(serializers.ModelSerializer):
    # Pulled from the owner so the browse page can show who owns the tool.
    # Only the full name and verified flag are exposed, never the ID number or phone.
    owner_name = serializers.CharField(source="owner.full_name", read_only=True)
    owner_verified = serializers.BooleanField(source="owner.id_verified", read_only=True)

    class Meta:
        model = Tool
        fields = [
            "id", "owner", "owner_name", "owner_verified", "name", "category",
            "description", "listing_type", "price", "county",
            "photo", "is_available", "created_at",
        ]
        # The server sets "owner" from the logged-in user. If the client could
        # send it, someone could create tools in another person's name.
        read_only_fields = ["owner", "created_at"]

    def validate_price(self, value):
        if value <=0:
            raise serializers.ValidationError("Enter a price greater than zero")
        return value
        