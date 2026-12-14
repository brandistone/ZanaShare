from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsOwnerOrReadOnly(BasePermission):
    # Runs when someone opens ONE specific tool.
    # SAFE_METHODS are GET, HEAD and OPTIONS: reading only.
    # Anyone logged in can READ any tool, but only its owner can edit or delete it.
    def has_object_permission(self, request, view, obj):
        if request.method in SAFE_METHODS:
            return True
        return obj.owner == request.user