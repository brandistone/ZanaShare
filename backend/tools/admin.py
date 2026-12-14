from django.contrib import admin

# Register your models here.
from .models import Tool, Interest

admin.site.register(Tool)       # shows the Tool table in /admin/
admin.site.register(Interest)   # shows the Interest table (who asked about what, and whether the email was sent)