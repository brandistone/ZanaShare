import logging
from django.core.mail import EmailMessage

logger = logging.getLogger(__name__)   # writes notes to the server terminal


def send_safe(subject, body, to, reply_to=None):
    # Sends one email and NEVER raises an error. A broken mail server must not make an
    # order fail after the tools were already reserved. Returns True if it was sent.
    try:
        EmailMessage(
            subject=subject, body=body, to=[to],
            reply_to=[reply_to] if reply_to else None,   # "Reply" writes to this address
        ).send()
        return True
    except Exception:
        logger.exception("Could not send email to %s", to)   # full error goes to the log
        return False