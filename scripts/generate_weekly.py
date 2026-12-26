#!/usr/bin/env python3
"""
Weekly AI Megatrend Synthesizer (100% Free Tier / $0).
Reads the latest 7 days of daily briefings from `data/briefings.json` and uses
Gemini API free tier (`gemini-4-hydrogen`) to synthesize 3 weekly takeaways
into `data/weekly_insights.json`.
"""

from __future__ import annotations

import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
BRIEFINGS_PATH = DATA_DIR / "briefings.json"
WEEKLY_PATH = DATA_DIR / "weekly_insights.json"
KST = timezone(timedelta(hours=9))


def extract_json_object(text: str) -> dict[str, Any]:
    cleaned = text.strip()
    fence = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fence:
        cleaned = fence.group(1)
    else:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]
    return json.loads(cleaned)


def call_gemini_free(prompt: str, model: str) -> str:
    from google import genai

    client = genai.Client()
    interaction = client.interactions.create(model=model, input=prompt)
    output_text = getattr(interaction, "output_text", None)
    if not output_text:
        parts: list[str] = []
        for step in getattr(interaction, "steps", []) or []:
            if getattr(step, "type", "") == "model_output":
                for block in getattr(step, "content", []) or []:
                    if getattr(block, "type", "") == "text" and getattr(block, "text", None):
                        parts.append(block.text)
        output_text = "\n".join(parts)
    if not output_text:
        raise RuntimeError("Gemini returned empty output_text.")
    return output_text


def main() -> None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("[WEEKLY] GEMINI_API_KEY not set; skipping weekly synthesis.")
        return

    if not BRIEFINGS_PATH.exists():
        sys.exit("ERROR: data/briefings.json not found.")

    all_briefings = json.loads(BRIEFINGS_PATH.read_text(encoding="utf-8")).get("briefings", [])
    # Use recent 7 calendar days up to latest briefing date
    valid = [b for b in all_briefings if re.match(r"^\d{4}-\d{2}-\d{2}$", b.get("date", ""))]
    if not valid:
        print("[WEEKLY] No briefings available.")
        return

    latest_dt = datetime.strptime(valid[0]["date"], "%Y-%m-%d").replace(tzinfo=KST)
    cutoff_dt = latest_dt - timedelta(days=6)
    window = [
        b for b in valid
        if cutoff_dt <= datetime.strptime(b["date"], "%Y-%m-%d").replace(tzinfo=KST) <= latest_dt
    ]
    if len(window) < 2:
        window = valid[:7]

    iso_year, iso_week, _ = latest_dt.isocalendar()
    week_key = f"{iso_year}-W{iso_week:02d}"
    oldest_str = window[-1]["date"].replace("-", ". ")
    newest_str = window[0]["date"][5:].replace("-", ". ")
    range_str = f"{oldest_str} ~ {newest_str}"

    digest_lines: list[str] = []
    for b in reversed(window):
        digest_lines.append(f"### {b.get('date')} ({b.get('date_label', '')})")
        for t in b.get("titles", []):
            digest_lines.append(f"- {t}")
        for p in b.get("players", []):
            digest_lines.append(f"  * [{p.get('company', '')}] {p.get('summary', '')}")

    prompt = f"""당신은 AI 산업·연구 주간 리포트 수석 애널리스트입니다.
아래 {len(window)}일치({range_str}) 데일리 브리핑 기록만 근거로 이번 주({week_key}) AI 판도를 바꾼 핵심 메가트렌드 3가지를 한국어로 압축 정리하세요.

[이번 주 브리핑 원천 데이터]
{chr(10).join(digest_lines)}

[작성 규칙]
1. 반드시 위 데이터에 실제로 등장한 날짜·기업·수치만 인용하세요(없는 사실 창작 금지).
2. `headline`: 이번 주 전체를 관통하는 한 줄 요약 (35~55자).
3. `takeaways`: 정확히 3개. 각 항목은 `title`(번호 포함 25~40자)과 `detail`(구체적 날짜·수치를 묶어 2문장 이내, 110~170자)로 구성.
4. 오직 순수 JSON 객체 1개만 반환하세요.

{{
  "week": "{week_key}",
  "range": "{range_str}",
  "headline": "...",
  "takeaways": [
    {{"title": "1. ...", "detail": "..."}},
    {{"title": "2. ...", "detail": "..."}},
    {{"title": "3. ...", "detail": "..."}}
  ]
}}
"""
    model = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"
    print(f"[WEEKLY] Synthesizing {week_key} ({len(window)} days: {range_str}) with {model}...")
    raw = call_gemini_free(prompt, model=model)
    entry = extract_json_object(raw)

    takeaways = entry.get("takeaways")
    if not isinstance(takeaways, list) or len(takeaways) < 3:
        raise RuntimeError("Weekly synthesis returned fewer than 3 takeaways.")

    clean_entry = {
        "week": week_key,
        "range": range_str,
        "headline": str(entry.get("headline") or f"{week_key} AI 주간 핵심 흐름"),
        "takeaways": [
            {
                "title": str(t.get("title") or f"{i + 1}. 핵심 흐름"),
                "detail": str(t.get("detail") or ""),
            }
            for i, t in enumerate(takeaways[:3])
        ],
    }

    db = {"updated_kst": "", "weeks": []}
    if WEEKLY_PATH.exists():
        try:
            db = json.loads(WEEKLY_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass

    weeks = [w for w in db.get("weeks", []) if w.get("week") != week_key]
    weeks.insert(0, clean_entry)
    weeks.sort(key=lambda w: w.get("week", ""), reverse=True)

    db["updated_kst"] = datetime.now(timezone.utc).astimezone(KST).strftime("%Y-%m-%d %H:%M KST")
    db["weeks"] = weeks
    WEEKLY_PATH.write_text(json.dumps(db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[WEEKLY OK] Saved {week_key} into {WEEKLY_PATH.name} (total weeks: {len(weeks)})")


if __name__ == "__main__":
    main()
