#!/usr/bin/env python3
"""
Daily AI Research & Tech PNG Briefing Generator (100% Free Tier / $0).
1) Collects fresh 24h-48h AI news/papers from free public RSS/Atom/HN/arXiv feeds
2) Calls Gemini API free tier (`gemini-4-hydrogen` via official `google-genai` SDK)
   using the user's exact Gemini Scheduled Action prompt & 720x1280 HTML/SVG design
3) Renders 1080x1920 single-page PNG via WeasyPrint + pypdfium2 + pixel QA
4) Archives HTML, PNG, metadata, and updates `data/briefings.json`
"""

from __future__ import annotations

import argparse
import email.utils
import html as html_lib
import json
import os
import re
import ssl
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

from render_png import BRIEFINGS_DIR, DATA_DIR, KST, ROOT_DIR, rebuild_index, render_html_to_png, render_missing_pngs

PROMPT_PATH = ROOT_DIR / "prompts" / "daily_briefing_prompt.txt"
REFERENCE_HTML_PATH = BRIEFINGS_DIR / "2026-12-25" / "briefing.html"
CONCEPTS_PATH = DATA_DIR / "concepts.json"
RADAR_THEMES = ["에이전트 보안", "초저가·경량화", "프론티어·평가", "자율 에이전트", "피지컬·인프라"]
CONCEPT_STAGES = ["brain", "hands", "shield", "score"]
CONCEPT_LEVELS = ["Lv.1 모델 기초", "Lv.2 비용·경량화", "Lv.3 에이전트·도구", "Lv.4 평가·벤치마크", "Lv.5 보안·통제"]
STAGE_FROM_LEVEL = {
    "Lv.1 모델 기초": "brain",
    "Lv.2 비용·경량화": "score",
    "Lv.3 에이전트·도구": "hands",
    "Lv.4 평가·벤치마크": "score",
    "Lv.5 보안·통제": "shield",
}

WEEKDAYS_KO = ["월", "화", "수", "목", "금", "토", "일"]
USER_AGENT = "AI-Briefing-Hub/2.0 (+https://github.com/dorlenddl792-hub/ai-briefing-hub)"

FREE_FEEDS: list[tuple[str, str]] = [
    ("OpenAI News", "https://openai.com/news/rss.xml"),
    ("Anthropic News", "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml"),
    ("Google AI Blog", "https://blog.google/technology/ai/rss/"),
    ("Google Research", "https://research.google/blog/rss/"),
    ("Hugging Face Blog", "https://huggingface.co/blog/feed.xml"),
    ("Hugging Face Papers", "https://papers.takara.ai/api/feed"),
    ("NVIDIA Blog", "https://blogs.nvidia.com/feed/"),
    ("Microsoft Security", "https://www.microsoft.com/en-us/security/blog/feed/"),
    ("Cloudflare Blog", "https://blog.cloudflare.com/rss/"),
    ("TechCrunch AI", "https://techcrunch.com/category/artificial-intelligence/feed/"),
    ("MIT Tech Review AI", "https://www.technologyreview.com/topic/artificial-intelligence/feed"),
    ("The Verge AI", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml"),
    ("Ars Technica AI", "https://feeds.arstechnica.com/arstechnica/technology-lab"),
    ("The Decoder", "https://the-decoder.com/feed/"),
    ("Simon Willison", "https://simonwillison.net/atom/everything/"),
    ("arXiv cs.AI", "https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=8"),
    ("arXiv cs.CL", "https://export.arxiv.org/api/query?search_query=cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=8"),
    ("arXiv cs.RO", "https://export.arxiv.org/api/query?search_query=cat:cs.RO&sortBy=submittedDate&sortOrder=descending&max_results=6"),
]

HN_API = "https://hn.algolia.com/api/v1/search_by_date?query=AI&tags=story&numericFilters=points>25&hitsPerPage=12"


def fetch_bytes(url: str, timeout: int = 16) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        return resp.read()


def clean_str(raw: str | None, max_len: int = 260) -> str:
    if not raw:
        return ""
    s = html_lib.unescape(raw)
    s = re.sub(r"<[^>]+>", " ", s)
    s = re.sub(r"\s+", " ", s).strip()
    return s[:max_len]


def local_tag(tag: str) -> str:
    return tag.split("}", 1)[1].lower() if "}" in tag else tag.lower()


def parse_dt(raw: str | None) -> datetime:
    now = datetime.now(timezone.utc)
    if not raw:
        return now
    raw = raw.strip()
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)
    except Exception:
        pass
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).astimezone(timezone.utc)
    except Exception:
        return now


def collect_fresh_candidates() -> list[dict[str, str]]:
    cutoff = datetime.now(timezone.utc) - timedelta(hours=72)
    items: list[dict[str, str]] = []

    for name, url in FREE_FEEDS:
        try:
            root = ET.fromstring(fetch_bytes(url))
            nodes = [el for el in root.iter() if local_tag(el.tag) in ("item", "entry")]
            count = 0
            for n in nodes[:8]:
                title = ""
                summary = ""
                link = ""
                pub = ""
                for ch in n:
                    t = local_tag(ch.tag)
                    if t == "title" and not title:
                        title = clean_str(ch.text, 160)
                    elif t in ("description", "summary", "content") and not summary:
                        summary = clean_str(ch.text, 280)
                    elif t == "link" and not link:
                        link = (ch.attrib.get("href") or ch.text or "").strip()
                    elif t in ("pubdate", "published", "updated", "date") and not pub:
                        pub = (ch.text or "").strip()
                dt = parse_dt(pub)
                if title and dt >= cutoff:
                    items.append(
                        {
                            "source": name,
                            "published_utc": dt.strftime("%Y-%m-%d %H:%M UTC"),
                            "title": title,
                            "summary": summary,
                            "url": link,
                        }
                    )
                    count += 1
            print(f"[FEED OK] {name}: {count} recent items")
        except Exception as exc:
            print(f"[FEED WARN] {name}: {exc}")

    try:
        payload = json.loads(fetch_bytes(HN_API).decode("utf-8", errors="replace"))
        for hit in payload.get("hits", [])[:8]:
            title = clean_str(hit.get("title"), 160)
            if title:
                items.append(
                    {
                        "source": "Hacker News",
                        "published_utc": (hit.get("created_at") or "")[:16].replace("T", " "),
                        "title": title,
                        "summary": f"points={hit.get('points', 0)}, comments={hit.get('num_comments', 0)}",
                        "url": hit.get("url") or f"https://news.ycombinator.com/item?id={hit.get('objectID', '')}",
                    }
                )
        print("[FEED OK] Hacker News AI")
    except Exception as exc:
        print(f"[FEED WARN] Hacker News: {exc}")

    items.sort(key=lambda x: x["published_utc"], reverse=True)
    return items[:65]


def get_recent_titles(days: int = 5) -> list[str]:
    idx_path = DATA_DIR / "briefings.json"
    if not idx_path.exists():
        return []
    try:
        data = json.loads(idx_path.read_text(encoding="utf-8"))
        titles: list[str] = []
        for entry in data.get("briefings", [])[:days]:
            date_s = entry.get("date", "")
            for t in entry.get("titles", []):
                titles.append(f"[{date_s}] {t}")
        return titles
    except Exception:
        return []


def is_article_permalink(url: str) -> bool:
    """Return True only for concrete article/paper/post URLs (not root/section homepages)."""
    if not url:
        return False
    p = urlparse(url.strip())
    if p.scheme not in ("http", "https") or not p.netloc:
        return False
    path = p.path.strip("/")
    if not path:
        return False
    shallow_sections = {
        "tech", "news", "blog", "research", "articles", "ai",
        "discover/blog", "data-studies", "en-us/security/blog", "list/cs.ai/recent",
    }
    if path.lower() in shallow_sections:
        return False
    # Accept if query identifies an item (e.g. HN ?id=...) or path has slug depth / length
    if p.query and "id=" in p.query:
        return True
    segments = [seg for seg in path.split("/") if seg]
    return len(segments) >= 2 or len(path) >= 12


def match_candidate_permalink(
    article: dict[str, Any],
    card_title: str,
    candidates: list[dict[str, str]],
) -> str:
    """Fallback matcher: pick the highest-overlap direct article URL from fetched feed candidates."""
    query_text = f"{card_title} {article.get('source', '')} {article.get('evidence', '')}".lower()
    tokens = set(re.findall(r"[a-z0-9]{3,}", query_text))
    if not tokens:
        return ""
    best_url = ""
    best_score = 0
    for c in candidates:
        u = (c.get("url") or "").strip()
        if not is_article_permalink(u):
            continue
        hay = f"{c.get('source', '')} {c.get('title', '')} {c.get('summary', '')} {u}".lower()
        cand_tokens = set(re.findall(r"[a-z0-9]{3,}", hay))
        score = len(tokens & cand_tokens)
        if score > best_score:
            best_score = score
            best_url = u
    return best_url if best_score >= 2 else ""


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


def call_gemini_free(prompt: str, model: str, use_google_search: bool = False) -> str:
    from google import genai

    client = genai.Client()
    kwargs: dict[str, Any] = {
        "model": model,
        "input": prompt,
    }
    if use_google_search:
        kwargs["tools"] = [{"type": "google_search"}]

    interaction = client.interactions.create(**kwargs)
    output_text = getattr(interaction, "output_text", None)
    if not output_text:
        # Fallback extraction from steps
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


def load_concepts_db() -> dict[str, Any]:
    if CONCEPTS_PATH.exists():
        try:
            return json.loads(CONCEPTS_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"updated_kst": "", "levels": CONCEPT_LEVELS, "concepts": []}


def merge_concepts_into_db(
    date_iso: str,
    linked_ids: list[str],
    new_concepts: list[dict[str, Any]],
    news_notes: dict[str, str] | None = None,
) -> list[str]:
    db = load_concepts_db()
    concepts = db.get("concepts", [])
    by_id = {c["id"]: c for c in concepts if c.get("id")}
    final_ids: list[str] = []
    news_notes = news_notes or {}

    def record_seen(entry: dict[str, Any], summary_text: str = "") -> None:
        seen = entry.setdefault("seen_dates", [])
        if date_iso not in seen:
            seen.insert(0, date_iso)
        if summary_text:
            hist = entry.setdefault("news_history", [])
            if not any(h.get("date") == date_iso for h in hist):
                hist.insert(0, {"date": date_iso, "text": summary_text})

    for cid in linked_ids:
        if cid in by_id:
            record_seen(by_id[cid], news_notes.get(cid, ""))
            if cid not in final_ids:
                final_ids.append(cid)

    # Cap at 1 brand-new deep-dive concept per day for long-term editorial quality
    added_today = 0
    for nc in new_concepts or []:
        cid = re.sub(r"[^a-z0-9_]+", "_", str(nc.get("id", "")).lower()).strip("_")
        if not cid or not nc.get("term") or not nc.get("analogy"):
            continue
        if cid in by_id:
            record_seen(by_id[cid], str(nc.get("why_news") or ""))
        else:
            if added_today >= 1:
                continue
            lvl = nc.get("level") if nc.get("level") in CONCEPT_LEVELS else CONCEPT_LEVELS[0]
            stage = nc.get("stage") if nc.get("stage") in CONCEPT_STAGES else STAGE_FROM_LEVEL.get(lvl, "brain")
            big_svg = str(nc.get("big_svg") or nc.get("svg") or "").strip()
            safe_title = html_lib.escape(str(nc["term"])[:28])
            if not big_svg.startswith("<svg"):
                big_svg = (
                    "<svg viewBox='0 0 640 140' width='100%' height='auto' xmlns='http://www.w3.org/2000/svg'>"
                    "<rect x='16' y='24' width='608' height='92' rx='8' fill='#EFF6FF' stroke='#1D4ED8' stroke-width='2'/>"
                    f"<text x='320' y='76' text-anchor='middle' fill='#1D4ED8' font-size='14' font-weight='900'>{safe_title}</text>"
                    "</svg>"
                )
            raw_compare = nc.get("compare") if isinstance(nc.get("compare"), list) else []
            raw_before = nc.get("before") if isinstance(nc.get("before"), list) else [str(r[1]) for r in raw_compare[:2] if isinstance(r, list) and len(r) >= 2]
            raw_after = nc.get("after") if isinstance(nc.get("after"), list) else [str(r[2]) for r in raw_compare[:2] if isinstance(r, list) and len(r) >= 3]
            raw_pitfalls = nc.get("pitfalls") if isinstance(nc.get("pitfalls"), list) else []
            sc = nc.get("self_check") if isinstance(nc.get("self_check"), dict) else {}
            entry = {
                "id": cid,
                "stage": stage,
                "level": lvl,
                "term": str(nc["term"]),
                "hook": str(nc.get("hook") or nc.get("subtitle") or nc["analogy"])[:60],
                "question": str(nc.get("question") or f"{nc['term']}은 실제로 어떤 원리로 작동할까?"),
                "subtitle": str(nc.get("subtitle") or nc["analogy"]),
                "analogy": str(nc["analogy"]),
                "definition": str(nc.get("definition") or nc["analogy"]),
                "big_svg": big_svg,
                "before": [str(x) for x in raw_before[:2]],
                "after": [str(x) for x in raw_after[:2]],
                "compare": raw_compare[:3],
                "pitfalls": [str(p) for p in raw_pitfalls[:2]],
                "self_check": {
                    "q": str(sc.get("q") or f"{nc['term']}이 실무에서 중요한 핵심 이유는?"),
                    "a": str(sc.get("a") or nc["analogy"]),
                },
                "related": [r for r in (nc.get("related") or []) if r in by_id][:3],
                "seen_dates": [date_iso],
                "news_history": [{"date": date_iso, "text": str(nc.get("why_news") or nc.get("subtitle") or "")}] if nc.get("why_news") or nc.get("subtitle") else [],
            }
            concepts.append(entry)
            by_id[cid] = entry
            added_today += 1
        if cid not in final_ids:
            final_ids.append(cid)

    # Ensure strictly 3 linked concepts per briefing for uniform fixed UI geometry
    if len(final_ids) < 3:
        for c in concepts:
            if c["id"] not in final_ids:
                final_ids.append(c["id"])
            if len(final_ids) >= 3:
                break

    # Keep concepts canonically ordered by Lv.1 -> Lv.5
    level_rank = {lv: i for i, lv in enumerate(CONCEPT_LEVELS)}
    concepts.sort(key=lambda c: level_rank.get(c.get("level", ""), 99))

    db["updated_kst"] = datetime.now(timezone.utc).astimezone(KST).strftime("%Y-%m-%d %H:%M KST")
    db["levels"] = CONCEPT_LEVELS
    db["concepts"] = concepts
    CONCEPTS_PATH.parent.mkdir(parents=True, exist_ok=True)
    CONCEPTS_PATH.write_text(json.dumps(db, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[CONCEPTS] Total concepts in knowledge base: {len(concepts)} (added={added_today}, linked={final_ids[:3]})")
    return final_ids[:3]


def build_generation_prompt(
    today_kst: datetime,
    candidates: list[dict[str, str]],
    recent_titles: list[str],
    feedback: str = "",
) -> str:
    user_prompt = PROMPT_PATH.read_text(encoding="utf-8").strip()
    ref_html = REFERENCE_HTML_PATH.read_text(encoding="utf-8") if REFERENCE_HTML_PATH.exists() else ""
    concepts_db = load_concepts_db()
    existing_concepts_str = ", ".join(
        f"{c['id']}({c['term']})" for c in concepts_db.get("concepts", [])
    )

    weekday_ko = WEEKDAYS_KO[today_kst.weekday()]
    date_dot = today_kst.strftime(f"%Y. %m. %d ({weekday_ko})")
    date_ko = today_kst.strftime(f"%Y년 %m월 %d일({weekday_ko})")

    recent_block = "\n".join(f"- {t}" for t in recent_titles) if recent_titles else "- 없음"
    cand_lines = "\n".join(
        f"- [{c['source']} | {c['published_utc']}] {c['title']} :: {c['summary']} ({c['url']})"
        for c in candidates
    )

    feedback_block = (
        f"\n[이전 시안 렌더링 QA 오류 — 반드시 수정]\n{feedback}\n"
        "카드 패딩/높이·SVG 높이를 미세 조정해 720px×1280px 정확히 1페이지 안에 들어가고 하단 footer와 충분한 여백(>=24px)을 유지하세요.\n"
        if feedback
        else ""
    )

    return f"""당신은 '일일 AI 연구·기술 PNG 브리핑' 편집장입니다.
오늘 기준일: {date_ko} (표기: {date_dot})

[사용자 원본 예약 지시사항 — 최우선 준수]
{user_prompt}

[직전 브리핑 기출 목록 — 중복 제외 필수]
{recent_block}

[기존 AI 기본기 도감 개념 ID 목록]
{existing_concepts_str}

[최근 24~72시간 실시간 수집 후보 기사·논문 목록 — 반드시 실제 사실과 수치만 사용]
{cand_lines}

[HTML/CSS/SVG 디자인 절대 기준 템플릿 (720px × 1280px, scale=2 시 1080×1920)]
아래 참조 HTML의 스타일 구조(@page 720px 1280px, #F6F8FB 배경, Noto Sans CJK KR, 4개 컬러 보더 카드, 하단 고정 footer, 카드당 맞춤형 SVG/HTML 인포그래픽 + 2~3문장 정량 해설)를 정확히 계승하되, 각 카드의 SVG/HTML 그래픽은 오늘 선정된 4건의 데이터 성격에 맞게 매번 다르게 설계하세요.
주의: 외부 이미지/폰트 CDN 링크 없이 오직 인라인 CSS/SVG + `Noto Sans CJK KR`만 사용하세요.
```html
{ref_html}
```
{feedback_block}

[출력 형식 — 오직 순수 JSON 객체 1개만 반환]
- `tags`: 오늘 브리핑을 대표하는 짧은 한글 키워드 3개 (각 2~7자)
- `themes`: 오늘 선정된 4개 카드 각각에 해당하는 테마 4개 (반드시 다음 5개 중 선택: {", ".join(RADAR_THEMES)})
- `players`: 오늘 브리핑에 등장한 주요 플레이어 요약 2~4건 (`company`는 Google / Anthropic / OpenAI / 중국·오픈소스 중 선택)
- `concept_ids`: 오늘 뉴스 이해에 가장 도움 되는 기존 도감 개념 ID (없으면 빈 배열)
- `concept_links`: 오늘 브리핑의 몇 번 카드(1~4)가 어떤 기본기 개념과 연계되는지 정확히 3건 매핑 (`[{"concept_id": "...", "card_no": 1..4}]`)
- `articles`: 1~4번 카드 각각의 세부 근거·검증 조건과 수집 후보 목록에 있는 실제 원문 URL (`[{"card_no": 1..4, "source": "...", "url": "https://...", "evidence": "2~3문장 세부 근거"}]`)
- `new_concepts`: 기존 도감에 아직 없는 새 핵심 AI 개념 최대 1개 (`stage`는 반드시 `brain`(두뇌·모델)/`hands`(손발·에이전트)/`shield`(안전·보안)/`score`(비용·검증) 중 선택, `hook`(기존 ➔ 핵심 1줄 대비), `question`(호기심 질문 제목), `analogy`, `definition`, `big_svg`(640x155 개념 작동 구조도 — 막대그래프 금지), `before`(2개), `after`(2개), `pitfalls`(2개), `self_check`({q, a}), `related`, `why_news`)
{{
  "date_label": "{date_dot}",
  "headline": "{date_ko} AI 연구·기술 데일리 브리핑",
  "tags": ["태그1", "태그2", "태그3"],
  "themes": ["에이전트 보안", "초저가·경량화", "프론티어·평가", "자율 에이전트"],
  "players": [
    {{"company": "Google", "summary": "한 줄 핵심 요약"}}
  ],
  "concept_ids": ["sandbox", "moe"],
  "concept_links": [
    {{"concept_id": "sandbox", "card_no": 1}},
    {{"concept_id": "moe", "card_no": 2}}
  ],
  "articles": [
    {{"card_no": 1, "source": "출처명", "url": "https://실제_후보_원문_URL", "evidence": "핵심 수치·표본·검증 조건 등 세부 근거 2~3문장"}}
  ],
  "new_concepts": [
    {{
      "id": "snake_case_id",
      "level": "Lv.3 에이전트·도구",
      "term": "개념명 (영문)",
      "subtitle": "한 줄 핵심 부제",
      "analogy": "비개발자도 10초 만에 이해하는 직관 비유 1문장",
      "definition": "작동 원리를 쉽게 풀어쓴 2~3문장",
      "mini_svg": "<svg viewBox='0 0 300 44' width='100%' height='44' xmlns='http://www.w3.org/2000/svg'>...</svg>",
      "big_svg": "<svg viewBox='0 0 640 140' width='100%' height='140' xmlns='http://www.w3.org/2000/svg'>...</svg>",
      "compare": [["항목1", "기존 방식", "새 방식"], ["항목2", "기존", "신규"], ["항목3", "기존", "신규"]],
      "pitfalls": ["실무·뉴스 해석 시 주의할 함정 1", "실무·뉴스 해석 시 주의할 함정 2"],
      "self_check": {{"q": "스스로 확인 질문 1문장", "a": "핵심 정답 1~2문장"}},
      "related": ["moe", "sandbox"],
      "why_news": "오늘 브리핑 뉴스에서 이 개념이 등장한 맥락 1문장"
    }}
  ],
  "titles": ["1. ...", "2. ...", "3. ...", "4. ..."],
  "notes": [
    "핵심 출처 및 보충 검증 조건 1줄",
    "핵심 출처 및 보충 검증 조건 2줄"
  ],
  "sources": "출처1 · 출처2 · 출처3 · 출처4",
  "html": "<!DOCTYPE html>...완성된 단일 HTML 문자열..."
}}
"""


def generate_today_briefing(force: bool = False, test_preview: bool = False) -> None:
    now_kst = datetime.now(timezone.utc).astimezone(KST)
    base_date_iso = now_kst.strftime("%Y-%m-%d")
    date_iso = f"{base_date_iso}-api-test" if test_preview else base_date_iso
    date_compact = now_kst.strftime("%Y%m%d") + ("_api_test" if test_preview else "")
    day_dir = BRIEFINGS_DIR / date_iso
    png_path = day_dir / f"ai_daily_briefing_{date_compact}.png"
    html_path = day_dir / "briefing.html"
    meta_path = day_dir / "meta.json"

    if not force and not test_preview and html_path.exists() and png_path.exists():
        print(f"[SKIP] Briefing for {date_iso} already exists ({png_path.name}). Use --force to regenerate.")
        return

    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("[INFO] GEMINI_API_KEY is not set. Skipping new AI generation; rendering any missing PNGs only.")
        return

    model = os.getenv("GEMINI_MODEL", "gemini-4-hydrogen").strip() or "gemini-4-hydrogen"
    use_search = os.getenv("USE_GOOGLE_SEARCH", "false").lower() == "true"

    candidates = collect_fresh_candidates()
    recent_titles = get_recent_titles(days=5)

    feedback = ""
    last_err: Exception | None = None
    for attempt in range(1, 4):
        print(f"[GEN] Attempt {attempt}/3 using model={model} (google_search={use_search}, test_preview={test_preview})")
        prompt = build_generation_prompt(now_kst, candidates, recent_titles, feedback=feedback)
        raw = call_gemini_free(prompt, model=model, use_google_search=use_search)
        try:
            payload = extract_json_object(raw)
            html_str = payload["html"]
            if "<!DOCTYPE html>" not in html_str and "<html" not in html_str:
                raise ValueError("Returned html field is not a complete HTML document.")

            day_dir.mkdir(parents=True, exist_ok=True)
            html_path.write_text(html_str, encoding="utf-8")
            qa = render_html_to_png(html_path, png_path, strict_qa=True)
            print(f"[QA PASS] {png_path.name}: {qa}")

            weekday_ko = WEEKDAYS_KO[now_kst.weekday()]
            suffix = " · API 테스트" if test_preview else ""
            linked_ids = merge_concepts_into_db(
                date_iso,
                payload.get("concept_ids", []) if isinstance(payload.get("concept_ids"), list) else [],
                payload.get("new_concepts", []) if isinstance(payload.get("new_concepts"), list) else [],
            )
            raw_themes = payload.get("themes", []) if isinstance(payload.get("themes"), list) else []
            clean_themes = [t for t in raw_themes if t in RADAR_THEMES] or ["프론티어·평가", "자율 에이전트", "에이전트 보안", "초저가·경량화"]
            raw_links = payload.get("concept_links", []) if isinstance(payload.get("concept_links"), list) else []
            card_no_map = {
                str(x.get("concept_id")): int(x.get("card_no", 1))
                for x in raw_links
                if isinstance(x, dict) and x.get("concept_id")
            }
            concept_links = [
                {"concept_id": cid, "card_no": card_no_map.get(cid, (i % 4) + 1)}
                for i, cid in enumerate(linked_ids[:3])
            ]
            valid_candidate_urls = {c["url"].strip() for c in candidates if is_article_permalink(c.get("url", ""))}
            raw_titles = [html_lib.unescape(t) for t in payload.get("titles", [])]
            raw_articles = payload.get("articles", []) if isinstance(payload.get("articles"), list) else []
            clean_articles = []
            for i, a in enumerate(raw_articles[:4]):
                if not isinstance(a, dict):
                    continue
                cno = int(a.get("card_no", i + 1))
                u = str(a.get("url") or "").strip()
                is_direct = u in valid_candidate_urls and is_article_permalink(u)
                if not is_direct:
                    card_title = raw_titles[cno - 1] if 0 <= cno - 1 < len(raw_titles) else ""
                    matched = match_candidate_permalink(a, card_title, candidates)
                    if matched:
                        u = matched
                        is_direct = True
                clean_articles.append(
                    {
                        "card_no": cno,
                        "source": html_lib.unescape(str(a.get("source") or "")),
                        "url": u if is_direct else "",
                        "is_direct_url": is_direct,
                        "evidence": html_lib.unescape(str(a.get("evidence") or "")),
                    }
                )
            meta = {
                "date": date_iso,
                "date_label": (payload.get("date_label") or now_kst.strftime(f"%Y. %m. %d ({weekday_ko})")) + suffix,
                "headline": (payload.get("headline") or now_kst.strftime(f"%Y년 %m월 %d일({weekday_ko}) AI 연구·기술 데일리 브리핑")) + suffix,
                "origin": f"GitHub Actions 무료 API ({model})",
                "png": f"briefings/{date_iso}/{png_path.name}",
                "html": f"briefings/{date_iso}/briefing.html",
                "tags": (payload.get("tags") or [])[:3],
                "concept_ids": linked_ids,
                "concept_links": concept_links,
                "articles": clean_articles,
                "themes": clean_themes[:4],
                "players": payload.get("players", []) if isinstance(payload.get("players"), list) else [],
                "titles": raw_titles,
                "notes": [html_lib.unescape(n) for n in payload.get("notes", [])],
                "sources": html_lib.unescape(payload.get("sources", "")),
            }
            meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
            return
        except Exception as exc:
            last_err = exc
            feedback = str(exc)
            print(f"[QA RETRY] Attempt {attempt} failed: {exc}")

    raise RuntimeError(f"Failed to generate passing 1080x1920 briefing after 3 attempts: {last_err}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["auto", "render_only", "force_generate", "test_preview"], default="auto")
    args = parser.parse_args()

    # 1) Render any existing HTML briefings missing a PNG (e.g., imported Gemini briefings)
    render_missing_pngs()

    # 2) Generate today's new briefing if requested & GEMINI_API_KEY is available
    if args.mode == "auto":
        generate_today_briefing(force=False)
    elif args.mode == "force_generate":
        if not os.getenv("GEMINI_API_KEY", "").strip():
            sys.exit("ERROR: GEMINI_API_KEY secret is required for force_generate mode.")
        generate_today_briefing(force=True)
    elif args.mode == "test_preview":
        if not os.getenv("GEMINI_API_KEY", "").strip():
            sys.exit("ERROR: GEMINI_API_KEY secret is required for test_preview mode.")
        generate_today_briefing(force=True, test_preview=True)

    # 3) Always rebuild master archive index
    rebuild_index()


if __name__ == "__main__":
    main()
