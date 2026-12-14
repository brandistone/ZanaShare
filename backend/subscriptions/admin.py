from django.contrib import admin
from .models import Plan, Subscription

# Lets you add and edit plans, and see who has paid, at /admin/.
admin.site.register(Plan)
admin.site.register(Subscription)