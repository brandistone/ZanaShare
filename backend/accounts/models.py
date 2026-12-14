from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    # The ONLY values the database accepts for "role".
    ROLES = [
        ("owner", "Owner (lists tools)"),
        ("customer", "Renter / Buyer"),
    ]

    full_name = models.CharField(max_length=100)
    national_id = models.CharField(max_length=8, unique=True)
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=12, unique=True)
    county = models.CharField(max_length=50, blank=True)
    id_verified = models.BooleanField(default=False)
    role = models.CharField(max_length=10, choices=ROLES)
    