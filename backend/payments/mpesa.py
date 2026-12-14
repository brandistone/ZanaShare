import requests
from django.conf import settings
import base64
from datetime import datetime
from zoneinfo import ZoneInfo

import requests
from django.conf import settings

def get_access_token():
    # Safaricom doesn't accept our consumer key and secret on every request.
    # We trade them once for a short-lived "access token", then send that token
    # with each real request (the STK Push in step M2). Tokens expire after
    # about an hour, so we ask for a fresh one when we need it.
    url = f"{settings.MPESA_BASE_URL}/oauth/v1/generate"

    response = requests.get(
        url,
        params={"grant_type": "client_credentials"},
        # requests turns this (key, secret) pair into the Basic authentication
        # header Safaricom expects: base64 of "key:secret".
        auth=(settings.MPESA_CONSUMER_KEY, settings.MPESA_CONSUMER_SECRET),
        timeout=15,   # never wait forever if Safaricom is slow
    )

    # If Safaricom answered with an error (for example 400 or 401),
    # this raises an exception instead of letting us carry on with bad data.
    response.raise_for_status()

    return response.json()["access_token"]

def stk_push(phone, amount, reference, description):
    # Asks Safaricom to show the payment prompt on the person's phone.
    # Returns Safaricom's reply as a dictionary; the view decides what it means.
    token = get_access_token()

    # Safaricom wants the time as YYYYMMDDHHMMSS, in Kenyan time.
    timestamp = datetime.now(ZoneInfo("Africa/Nairobi")).strftime("%Y%m%d%H%M%S")

    # The "password" is not a secret you remember: it's base64 of shortcode + passkey +
    # timestamp. Because the timestamp changes, each request has its own password.
    raw = f"{settings.MPESA_SHORTCODE}{settings.MPESA_PASSKEY}{timestamp}"
    password = base64.b64encode(raw.encode()).decode()

    payload = {
        "BusinessShortCode": settings.MPESA_SHORTCODE,
        "Password": password,
        "Timestamp": timestamp,
        "TransactionType": "CustomerPayBillOnline",
        "Amount": int(amount),              # whole shillings only; 200.00 becomes 200
        "PartyA": phone,                    # who pays
        "PartyB": settings.MPESA_SHORTCODE, # who receives
        "PhoneNumber": phone,               # where the prompt appears
        "CallBackURL": settings.MPESA_CALLBACK_URL,
        "AccountReference": reference,      # keep short: Daraja limits it to about 12 characters
        "TransactionDesc": description,     # keep short too: about 13 characters
    }

    response = requests.post(
        f"{settings.MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest",
        json=payload,
        headers={"Authorization": f"Bearer {token}"},
        timeout=30,
    )
    # No raise_for_status() here: when Safaricom rejects a request it still sends a JSON
    # explanation, and we want to read it and show something useful.
    return response.json()