"""
Verify Economic Pulse SMTP / Email Configuration without exposing secrets.

Usage (from backend/):
  python -m scripts.verify_email_config
  python -m scripts.verify_email_config --connect
"""

import argparse
import json
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.services.email_service import EmailService  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify Economic Pulse email & Gmail SMTP configuration.")
    parser.add_argument(
        "--connect",
        action="store_true",
        help="Attempt live SMTP connection and authentication using configured environment variables.",
    )
    args = parser.parse_args()

    result = EmailService.verify_smtp_connection() if args.connect else EmailService.get_configuration_status()
    print(json.dumps(result, indent=2))

    if args.connect and not result.get("connection_ok", False):
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
