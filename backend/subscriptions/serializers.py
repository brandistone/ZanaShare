from rest_framework import serializers
from .models import Plan


class PlanSerializer(serializers.ModelSerializer):
    # Only what the pricing page needs to show.
    class Meta:
        model = Plan
        fields = ["id", "name", "price", "days", "max_tools"]