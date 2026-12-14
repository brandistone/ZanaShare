from django.shortcuts import render

from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated

@api_view(["GET"])
@permission_classes([AllowAny])
def health(request):
    return Response({"message": "ZanaShare API is running"})