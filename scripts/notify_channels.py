#!/usr/bin/env python3
"""
Optional Zero-Cost Morning Push Notifier (Telegram / Discord / Slack).
Reads the latest briefing from `data/briefings.json` and pushes the 1080x1920 PNG
+ headlines + live URL to any configured webhook/bot secrets.
Exits 0 cleanly if no secrets are configured.
"""

from __future__ import annotations

import json
import os
import urllib.request
import uuid
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
BRIEFINGS_PATH = ROOT_DIR / "data" / "briefings.json"
SITE_BASE = os.getenv("SITE_URL", "https://dorlenddl792-hub.github.io/ai-briefing-hub/").rstrip("/")


def build_multipart(fields: dict[str, str], files: dict[str, tuple[str, bytes, str]]) -> tuple[bytes, str]:
    boundary = f"----AIBriefingBoundary{uuid.uuid4().hex}"
    body = bytearray()
    for name, value in fields.items():
        body.extend(f"--{boundary}\r\n".encode("utf-8"))
        body.extend(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode("utf-8"))
        body.extend(value.encode("utf-8"))
        body.extend(b"\r\n")
    for name, (filename, data, mime) in files.items():
        body.extend(f"--{boundary}\r\n".encode("utf-8"))
        body.extend(f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'.encode("utf-8"))
        body.extend(f"Content-Type: {mime}\r\n\r\n".encode("utf-8"))
        body.extend(data)
        body.extend(b"\r\n")
    body.extend(f"--{boundary}--\r\n".encode("utf-8"))
    return bytes(body), f"multipart/form-data; boundary={boundary}"


def post_request(url: str, data: bytes, content_type: str) -> int:
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": content_type,
            "User-Agent": "AI-Briefing-Hub-Notifier/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return resp.status


def send_telegram(token: str, chat_id: str, item: dict[str, Any], png_path: Path, live_url: str) -> None:
    titles = "\n".join(item.get("titles", [])[:4])
    caption = f"[{item.get('date_label', item['date'])}] AI 데일리 브리핑\n\n{titles}\n\n웹에서 근거·기본기 보기:\n{live_url}"
    caption = caption[:1020]
    url = f"https://api.telegram.org/bot{token}/sendPhoto"
    if png_path.exists():
        body, ctype = build_multipart(
            {"chat_id": chat_id, "caption": caption},
            {"photo": (png_path.name, png_path.read_bytes(), "image/png")},
        )
        status = post_request(url, body, ctype)
    else:
        msg_url = f"https://api.telegram.org/bot{token}/sendMessage"
        payload = json.dumps({"chat_id": chat_id, "text": caption}).encode("utf-8")
        status = post_request(msg_url, payload, "application/json")
    print(f"[NOTIFY OK] Telegram HTTP {status}")


def send_discord(webhook_url: str, item: dict[str, Any], png_path: Path, live_url: str) -> None:
    titles = "\n".join(item.get("titles", [])[:4])
    payload_json = json.dumps(
        {
            "content": f"**{item.get('date_label', item['date'])} AI 데일리 브리핑 도착**\n{live_url}",
            "embeds": [
                {
                    "title": item.get("headline", "AI 연구·기술 데일리 브리핑"),
                    "url": live_url,
                    "description": titles,
                    "color": 0x1D4ED8,
                }
            ],
        },
        ensure_ascii=False,
    )
    if png_path.exists():
        body, ctype = build_multipart(
            {"payload_json": payload_json},
            {"files[0]": (png_path.name, png_path.read_bytes(), "image/png")},
        )
        status = post_request(webhook_url, body, ctype)
    else:
        status = post_request(webhook_url, payload_json.encode("utf-8"), "application/json")
    print(f"[NOTIFY OK] Discord HTTP {status}")


def send_slack(webhook_url: str, item: dict[str, Any], png_url: str, live_url: str) -> None:
    titles = "\n".join(f"• {t}" for t in item.get("titles", [])[:4])
    payload = {
        "text": f"[{item.get('date_label', item['date'])}] AI 데일리 브리핑 — {live_url}",
        "blocks": [
            {
                "type": "header",
                "text": {"type": "plain_text", "text": f"{item.get('date_label', item['date'])} AI 데일리 브리핑"},
            },
            {
                "type": "section",
                "text": {"type": "mrkdwn", "text": f"{titles}\n\n<{live_url}|웹에서 원문·기본기 도감 열기 →>"},
            },
            {
                "type": "image",
                "image_url": png_url,
                "alt_text": item.get("headline", "AI Briefing PNG"),
            },
        ],
    }
    status = post_request(webhook_url, json.dumps(payload, ensure_ascii=False).encode("utf-8"), "application/json")
    print(f"[NOTIFY OK] Slack HTTP {status}")


def main() -> None:
    tg_token = os.getenv("TELEGRAM_BOT_TOKEN", "").strip()
    tg_chat = os.getenv("TELEGRAM_CHAT_ID", "").strip()
    discord_url = os.getenv("DISCORD_WEBHOOK_URL", "").strip()
    slack_url = os.getenv("SLACK_WEBHOOK_URL", "").strip()

    if not ((tg_token and tg_chat) or discord_url or slack_url):
        print("[NOTIFY] Skipped (no TELEGRAM/DISCORD/SLACK secrets configured).")
        return

    if not BRIEFINGS_PATH.exists():
        print("[NOTIFY] data/briefings.json missing; skipped.")
        return

    briefings = json.loads(BRIEFINGS_PATH.read_text(encoding="utf-8")).get("briefings", [])
    if not briefings:
        print("[NOTIFY] No briefings found; skipped.")
        return

    latest = briefings[0]
    live_url = f"{SITE_BASE}/#{latest['date']}"
    png_rel = latest.get("png", "")
    png_path = ROOT_DIR / png_rel
    png_url = f"{SITE_BASE}/{png_rel}"

    if tg_token and tg_chat:
        try:
            send_telegram(tg_token, tg_chat, latest, png_path, live_url)
        except Exception as exc:
            print(f"[NOTIFY WARN] Telegram failed: {exc}")

    if discord_url:
        try:
            send_discord(discord_url, latest, png_path, live_url)
        except Exception as exc:
            print(f"[NOTIFY WARN] Discord failed: {exc}")

    if slack_url:
        try:
            send_slack(slack_url, latest, png_url, live_url)
        except Exception as exc:
            print(f"[NOTIFY WARN] Slack failed: {exc}")


if __name__ == "__main__":
    main()
