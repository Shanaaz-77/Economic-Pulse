"""Email delivery service supporting Gmail/SMTP and local development outbox."""

from datetime import datetime, timezone
from email.message import EmailMessage as StdEmailMessage
from email.utils import formataddr
import html
import json
from pathlib import Path
import smtplib
import ssl
from typing import Any, Callable, Dict, List, Optional
import uuid

from fastapi import status

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.logging import get_logger

logger = get_logger("economic_pulse.email")

# Optional in-process hook used by automated tests without exposing tokens over HTTP
_test_email_hook: Optional[Callable[[dict], None]] = None


def set_test_email_hook(hook: Optional[Callable[[dict], None]]) -> None:
    global _test_email_hook
    _test_email_hook = hook


class EmailService:
    @staticmethod
    def _format_from_header() -> str:
        settings = get_settings()
        sender_email = settings.EMAIL_FROM.strip()
        sender_name = settings.EMAIL_FROM_NAME.strip()
        if sender_name:
            return formataddr((sender_name, sender_email))
        return sender_email

    @staticmethod
    def validate_smtp_config() -> List[str]:
        """Return list of missing or placeholder SMTP configuration fields."""
        settings = get_settings()
        issues: List[str] = []
        if not settings.EMAIL_FROM.strip():
            issues.append("EMAIL_FROM")
        if not settings.SMTP_HOST.strip():
            issues.append("SMTP_HOST")
        if not settings.SMTP_USERNAME.strip():
            issues.append("SMTP_USERNAME")
        pwd = settings.SMTP_PASSWORD.strip()
        if not pwd or "CHANGE_ME" in pwd or "YOUR_APP_PASSWORD" in pwd:
            issues.append("SMTP_PASSWORD")
        return issues

    @staticmethod
    def get_configuration_status() -> Dict[str, Any]:
        """Return non-secret diagnostic summary of the active email configuration."""
        settings = get_settings()
        mode = settings.EMAIL_MODE.lower().strip()
        missing = EmailService.validate_smtp_config() if mode == "smtp" else []
        return {
            "email_mode": mode,
            "email_from": settings.EMAIL_FROM,
            "email_from_name": settings.EMAIL_FROM_NAME,
            "smtp_host": settings.SMTP_HOST,
            "smtp_port": settings.SMTP_PORT,
            "smtp_username": settings.SMTP_USERNAME,
            "smtp_password_configured": bool(settings.SMTP_PASSWORD.strip())
            and "CHANGE_ME" not in settings.SMTP_PASSWORD
            and "YOUR_APP_PASSWORD" not in settings.SMTP_PASSWORD,
            "smtp_use_tls": settings.SMTP_USE_TLS,
            "smtp_use_ssl": settings.SMTP_USE_SSL,
            "ready": (mode == "local_outbox") or (len(missing) == 0),
            "missing_fields": missing,
        }

    @staticmethod
    def _open_smtp_connection():
        settings = get_settings()
        missing = EmailService.validate_smtp_config()
        if missing:
            logger.error(
                "SMTP delivery requested with incomplete configuration",
                extra={"event": "email.smtp_misconfigured"},
            )
            raise AppError(
                code="EMAIL_CONFIGURATION_ERROR",
                message=(
                    "Email delivery is not configured on the server yet. "
                    "Please contact the administrator to complete SMTP setup."
                ),
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        tls_context = ssl.create_default_context()
        if not (settings.SMTP_USE_SSL or settings.SMTP_PORT == 465):
            server = smtplib.SMTP(
                settings.SMTP_HOST.strip(),
                settings.SMTP_PORT,
                timeout=settings.SMTP_TIMEOUT_SECONDS,
            )
            try:
                server.ehlo()
                if settings.SMTP_USE_TLS:
                    server.starttls(context=tls_context)
                    server.ehlo()
                server.login(settings.SMTP_USERNAME.strip(), settings.SMTP_PASSWORD.strip())
            except Exception:
                try:
                    server.close()
                except Exception:
                    pass
                raise
            return server

        server = smtplib.SMTP_SSL(
            settings.SMTP_HOST.strip(),
            settings.SMTP_PORT,
            timeout=settings.SMTP_TIMEOUT_SECONDS,
            context=tls_context,
        )
        try:
            server.login(settings.SMTP_USERNAME.strip(), settings.SMTP_PASSWORD.strip())
        except Exception:
            try:
                server.close()
            except Exception:
                pass
            raise
        return server

    @staticmethod
    def verify_smtp_connection() -> Dict[str, Any]:
        """Verify SMTP connectivity and authentication using configured environment settings."""
        status_info = EmailService.get_configuration_status()
        if status_info["email_mode"] != "smtp":
            return {
                **status_info,
                "connection_ok": False,
                "message": "EMAIL_MODE is set to 'local_outbox'; SMTP transport was not contacted.",
            }
        try:
            with EmailService._open_smtp_connection() as server:
                server.noop()
            return {
                **status_info,
                "connection_ok": True,
                "message": "SMTP connection and authentication succeeded.",
            }
        except AppError as exc:
            return {**status_info, "connection_ok": False, "message": exc.message}
        except smtplib.SMTPAuthenticationError:
            return {
                **status_info,
                "connection_ok": False,
                "message": "SMTP authentication failed. Verify SMTP_USERNAME and Gmail App Password.",
            }
        except (smtplib.SMTPException, OSError) as exc:
            return {
                **status_info,
                "connection_ok": False,
                "message": f"SMTP connection failed ({type(exc).__name__}).",
            }

    @staticmethod
    def _deliver(
        to_email: str,
        subject: str,
        body_text: str,
        body_html: str,
        metadata: dict,
    ) -> None:
        settings = get_settings()
        record = {
            "id": str(uuid.uuid4()),
            "to": to_email,
            "from": settings.EMAIL_FROM,
            "subject": subject,
            "body": body_text,
            "created_at": datetime.now(timezone.utc).isoformat(),
            **metadata,
        }

        if _test_email_hook is not None:
            _test_email_hook(record)

        if settings.EMAIL_MODE.lower().strip() == "smtp":
            msg = StdEmailMessage()
            msg["Subject"] = subject
            msg["From"] = EmailService._format_from_header()
            msg["Reply-To"] = settings.EMAIL_FROM.strip()
            msg["To"] = to_email
            msg.set_content(body_text)
            msg.add_alternative(body_html, subtype="html")

            try:
                with EmailService._open_smtp_connection() as server:
                    server.send_message(msg)
                logger.info(
                    "Authentication email dispatched via SMTP",
                    extra={"event": "email.sent"},
                )
                return
            except AppError:
                raise
            except smtplib.SMTPAuthenticationError:
                logger.error(
                    "SMTP authentication failed while sending authentication email",
                    extra={"event": "email.smtp_auth_failed"},
                )
                raise AppError(
                    code="EMAIL_DELIVERY_FAILED",
                    message=(
                        "Unable to deliver email because SMTP authentication failed. "
                        "Please contact the administrator."
                    ),
                    status_code=status.HTTP_502_BAD_GATEWAY,
                )
            except smtplib.SMTPRecipientsRefused:
                logger.warning(
                    "SMTP rejected recipient address",
                    extra={"event": "email.recipient_refused"},
                )
                raise AppError(
                    code="EMAIL_RECIPIENT_REJECTED",
                    message="The recipient email address could not accept messages. Please check your email address.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                )
            except (smtplib.SMTPException, OSError) as exc:
                logger.error(
                    "SMTP transport error: %s",
                    type(exc).__name__,
                    extra={"event": "email.smtp_error"},
                )
                raise AppError(
                    code="EMAIL_DELIVERY_FAILED",
                    message="Unable to send email at this time due to a mail delivery error. Please try again shortly.",
                    status_code=status.HTTP_502_BAD_GATEWAY,
                )

        # Local development outbox (writes to gitignored folder; never returns token in API responses)
        outbox_dir: Path = settings.dev_outbox_path
        outbox_dir.mkdir(parents=True, exist_ok=True)
        timestamp_slug = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        out_file = outbox_dir / f"{timestamp_slug}_{record['id'][:8]}.json"
        out_file.write_text(json.dumps(record, indent=2), encoding="utf-8")
        logger.info("Email written to local development outbox", extra={"event": "email.outbox_written"})

    @staticmethod
    def send_verification_email(
        to_email: str,
        full_name: str,
        raw_token: str,
        expires_minutes: int,
    ) -> None:
        settings = get_settings()
        base_url = settings.FRONTEND_BASE_URL.rstrip("/")
        verify_url = f"{base_url}/?auth=verify-email&token={raw_token}"
        subject = "Verify your Economic Pulse account"
        safe_name = html.escape(full_name)
        safe_url = html.escape(verify_url, quote=True)
        safe_token = html.escape(raw_token)

        body = (
            f"Hello {full_name},\n\n"
            "Thank you for registering with Economic Pulse.\n"
            "Please verify your email address using the link or verification code below:\n\n"
            f"Verification Link:\n{verify_url}\n\n"
            f"Verification Code:\n{raw_token}\n\n"
            f"This verification code expires in {expires_minutes} minutes and can only be used once.\n"
            "If you did not create this account, you may safely ignore this email.\n\n"
            "— Economic Pulse Support\n"
            f"{settings.EMAIL_FROM}\n"
        )

        body_html = (
            "<!DOCTYPE html><html><body style='font-family:Inter,Arial,sans-serif;background:#FAFAF7;padding:24px;color:#292D27;'>"
            "<div style='max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E1E5D8;border-radius:16px;padding:28px;'>"
            "<div style='font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#687747;margin-bottom:8px;'>ECONOMIC PULSE</div>"
            "<h2 style='margin:0 0 12px;color:#183820;font-family:Georgia,serif;'>Verify Your Email Address</h2>"
            f"<p style='font-size:14px;line-height:1.6;margin:0 0 16px;'>Hello {safe_name},</p>"
            "<p style='font-size:14px;line-height:1.6;margin:0 0 20px;'>"
            "Please confirm your email address to activate your Economic Pulse account.</p>"
            f"<p style='margin:0 0 22px;'><a href='{safe_url}' style='display:inline-block;background:#163F22;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;font-weight:600;'>Verify Email Address</a></p>"
            "<div style='background:#F2F4EC;border:1px solid #DDE2D5;border-radius:10px;padding:14px;margin:0 0 18px;'>"
            "<div style='font-size:11px;font-weight:700;text-transform:uppercase;color:#414B32;margin-bottom:6px;'>Or paste this single-use verification code:</div>"
            f"<code style='font-family:Consolas,monospace;font-size:13px;word-break:break-all;color:#183820;'>{safe_token}</code>"
            "</div>"
            f"<p style='font-size:12px;color:#646B61;line-height:1.5;margin:0;'>This code expires in {expires_minutes} minutes and can only be used once. "
            "If you did not request this, you can safely ignore this message.</p>"
            "</div></body></html>"
        )

        EmailService._deliver(
            to_email=to_email,
            subject=subject,
            body_text=body,
            body_html=body_html,
            metadata={"kind": "email_verification", "action_url": verify_url, "token": raw_token},
        )

    @staticmethod
    def send_password_reset_email(
        to_email: str,
        full_name: str,
        raw_token: str,
        expires_minutes: int,
    ) -> None:
        settings = get_settings()
        base_url = settings.FRONTEND_BASE_URL.rstrip("/")
        reset_url = f"{base_url}/?auth=reset-password&token={raw_token}"
        subject = "Reset your Economic Pulse password"
        safe_name = html.escape(full_name)
        safe_url = html.escape(reset_url, quote=True)
        safe_token = html.escape(raw_token)

        body = (
            f"Hello {full_name},\n\n"
            "We received a request to reset the password for your Economic Pulse account.\n"
            "Use the link or reset code below to set a new password:\n\n"
            f"Reset Link:\n{reset_url}\n\n"
            f"Reset Code:\n{raw_token}\n\n"
            f"This reset code expires in {expires_minutes} minutes and can only be used once.\n"
            "If you did not request a password reset, you may safely ignore this email.\n\n"
            "— Economic Pulse Support\n"
            f"{settings.EMAIL_FROM}\n"
        )

        body_html = (
            "<!DOCTYPE html><html><body style='font-family:Inter,Arial,sans-serif;background:#FAFAF7;padding:24px;color:#292D27;'>"
            "<div style='max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E1E5D8;border-radius:16px;padding:28px;'>"
            "<div style='font-size:12px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#687747;margin-bottom:8px;'>ECONOMIC PULSE</div>"
            "<h2 style='margin:0 0 12px;color:#183820;font-family:Georgia,serif;'>Reset Your Password</h2>"
            f"<p style='font-size:14px;line-height:1.6;margin:0 0 16px;'>Hello {safe_name},</p>"
            "<p style='font-size:14px;line-height:1.6;margin:0 0 20px;'>"
            "Use the link below to set a new password for your Economic Pulse account.</p>"
            f"<p style='margin:0 0 22px;'><a href='{safe_url}' style='display:inline-block;background:#163F22;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:14px;font-weight:600;'>Reset Password</a></p>"
            "<div style='background:#F2F4EC;border:1px solid #DDE2D5;border-radius:10px;padding:14px;margin:0 0 18px;'>"
            "<div style='font-size:11px;font-weight:700;text-transform:uppercase;color:#414B32;margin-bottom:6px;'>Or paste this single-use reset code:</div>"
            f"<code style='font-family:Consolas,monospace;font-size:13px;word-break:break-all;color:#183820;'>{safe_token}</code>"
            "</div>"
            f"<p style='font-size:12px;color:#646B61;line-height:1.5;margin:0;'>This code expires in {expires_minutes} minutes and can only be used once. "
            "If you did not request a password reset, you can safely ignore this message.</p>"
            "</div></body></html>"
        )

        EmailService._deliver(
            to_email=to_email,
            subject=subject,
            body_text=body,
            body_html=body_html,
            metadata={"kind": "password_reset", "action_url": reset_url, "token": raw_token},
        )
