from django.contrib import admin                       # Django's admin panel tools
from django.contrib.auth.admin import UserAdmin        # the standard admin screens for users
from .models import User                               # our custom user


@admin.action(description="Mark selected members as ID verified")
# This decorator turns the function below into an entry in the admin's "Action" dropdown;
# the description is the text shown in that dropdown.
def verify_ids(modeladmin, request, queryset):
    # Django passes in the admin, the request, and "queryset" = the rows you ticked.
    queryset.update(id_verified=True)   # set id_verified to True on every ticked member in one go


@admin.register(User)    # shows the User table in /admin/ using the class below. Do this ONCE only.
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (
        # The edit screen is split into sections. We take the standard ones and add our own.
        ("ZanaShare", {"fields": ("full_name", "national_id", "phone", "county", "role", "id_verified")}),
    )
    list_display = ("username", "full_name", "role", "phone", "id_verified")   # columns in the members list
    list_filter = ("role", "id_verified")   # filter boxes on the right, e.g. "show only unverified members"
    actions = [verify_ids]                  # adds our verify action to the dropdown