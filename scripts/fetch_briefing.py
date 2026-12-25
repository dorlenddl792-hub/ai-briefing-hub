#!/usr/bin/env python3
"""
AI Briefing Hub — 100% Free ($0) Daily AI News & Research Aggregator.
Uses only Python 3 standard library (zero paid APIs, zero external pip packages).
"""

from __future__ import annotations

import email.utils
import html
import json
import re
import ssl
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
HISTORY_DIR = DATA_DIR / "history"

KST = timezone(timedelta(hours=9))
USER_AGENT = "AI-Briefing-Hub/1.0 (+https://github.com/ai-briefing-hub)"
TIMEOUT_SEC = 18

RSS_SOURCES: list[dict[str, str]] = [
    {
        "id": "openai",
        "name": "OpenAI News",
        "category": "official",
        "url": "https://openai.com/news/rss.xml",
    },
    {
        "id": "deepmind",
        "name": "Google DeepMind",
        "category": "official",
        "url": "https://deepmind.google/blog/rss.xml",
    },
    {
        "id": "google_ai",
        "name": "Google AI Blog",
        "category": "official",
        "url": "https://blog.google/technology/ai/rss/",
    },
    {
        "id": "huggingface",
        "name": "Hugging Face Blog",
        "category": "official",
        "url": "https://huggingface.co/blog/feed.xml",
    },
    {
        "id": "techcrunch_ai",
        "name": "TechCrunch AI",
        "category": "media",
        "url": "https://techcrunch.com/category/artificial-intelligence/feed/",
    },
    {
        "id": "mit_tr",
        "name": "MIT Tech Review AI",
        "category": "media",
        "url": "https://www.technologyreview.com/topic/artificial-intelligence/feed",
    },
    {
        "id": "theverge_ai",
        "name": "The Verge AI",
        "category": "media",
        "url": "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    },
    {
        "id": "arxiv_ai",
        "name": "arXiv cs.AI",
        "category": "papers",
        "url": "https://export.arxiv.org/api/query?search_query=cat:cs.AI&sortBy=submittedDate&sortOrder=descending&max_results=8",
    },
    {
        "id": "arxiv_cl",
        "name": "arXiv cs.CL",
        "category": "papers",
        "url": "https://export.arxiv.org/api/query?search_query=cat:cs.CL&sortBy=submittedDate&sortOrder=descending&max_results=8",
    },
]

HN_API_URL = (
    "https://hn.algolia.com/api/v1/search_by_date"
    "?query=AI&tags=story&numericFilters=points>20&hitsPerPage=15"
)

TOPIC_KEYWORDS = [
    "Gemini", "OpenAI", "Claude", "Anthropic", "GPT", "LLM", "Agent", "Agents",
    "Reasoning", "Multimodal", "Video", "Audio", "Robotics", "Open Source",
    "DeepSeek", "Llama", "Qwen", "NVIDIA", "GPU", "Benchmark", "Safety",
    "Coding", "MCP", "RAG", "Fine-tuning", "Diffusion", "Transformer",
]

MAX_PER_SOURCE = 8


def fetch_bytes(url: str) -> bytes:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/rss+xml, application/atom+xml, application/xml, application/json, text/xml;q=0.9, */*;q=0.8",
        },
    )
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=TIMEOUT_SEC, context=ctx) as resp:
        return resp.read()


def clean_text(raw: str | None, max_len: int = 240) -> str:
    if not raw:
        return ""
    text = html.unescape(raw)
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > max_len:
        text = text[: max_len - 1].rsplit(" ", 1)[0].rstrip(".,;:") + "…"
    return text


def parse_datetime(raw: str | None) -> datetime:
    now_utc = datetime.now(timezone.utc)
    if not raw:
        return now_utc
    raw = raw.strip()
    # RFC 2822 (RSS)
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        pass
    # ISO 8601 (Atom / HN)
    try:
        iso = raw.replace("Z", "+00:00")
        dt = datetime.fromisoformat(iso)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except Exception:
        return now_utc


def local_name(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1].lower()
    return tag.lower()


def find_child_text(elem: ET.Element, names: tuple[str, ...]) -> str:
    for child in elem:
        if local_name(child.tag) in names:
            if child.text and child.text.strip():
                return child.text.strip()
    return ""


def find_link(elem: ET.Element) -> str:
    for child in elem:
        if local_name(child.tag) == "link":
            href = child.attrib.get("href")
            rel = child.attrib.get("rel", "alternate")
            if href and rel in ("alternate", ""):
                return href.strip()
            if child.text and child.text.strip():
                return child.text.strip()
    for child in elem:
        if local_name(child.tag) == "link" and child.attrib.get("href"):
            return child.attrib["href"].strip()
    return ""


def parse_rss_or_atom(xml_bytes: bytes, source: dict[str, str]) -> list[dict[str, Any]]:
    root = ET.fromstring(xml_bytes)
    items: list[dict[str, Any]] = []

    nodes = [el for el in root.iter() if local_name(el.tag) in ("item", "entry")]
    for node in nodes[:MAX_PER_SOURCE]:
        title = clean_text(find_child_text(node, ("title",)), max_len=180)
        url = find_link(node)
        summary = clean_text(
            find_child_text(node, ("description", "summary", "content", "encoded")),
            max_len=240,
        )
        pub_raw = find_child_text(node, ("pubdate", "published", "updated", "date"))
        dt_utc = parse_datetime(pub_raw)
        if not title or not url:
            continue
        items.append(
            {
                "title": title,
                "url": url,
                "summary": summary or title,
                "source_id": source["id"],
                "source_name": source["name"],
                "category": source["category"],
                "published_utc": dt_utc.isoformat(),
                "published_kst": dt_utc.astimezone(KST).strftime("%Y-%m-%d %H:%M KST"),
                "points": None,
            }
        )
    return items


def fetch_hacker_news() -> tuple[list[dict[str, Any]], dict[str, Any]]:
    source_meta = {
        "id": "hackernews",
        "name": "Hacker News (AI)",
        "category": "community",
        "url": HN_API_URL,
        "ok": False,
        "count": 0,
        "error": None,
    }
    try:
        raw = fetch_bytes(HN_API_URL)
        payload = json.loads(raw.decode("utf-8", errors="replace"))
        hits = payload.get("hits", [])
        items: list[dict[str, Any]] = []
        for hit in hits[:MAX_PER_SOURCE]:
            title = clean_text(hit.get("title"), max_len=180)
            obj_id = hit.get("objectID", "")
            url = hit.get("url") or f"https://news.ycombinator.com/item?id={obj_id}"
            points = hit.get("points") or 0
            comments = hit.get("num_comments") or 0
            dt_utc = parse_datetime(hit.get("created_at"))
            if not title:
                continue
            items.append(
                {
                    "title": title,
                    "url": url,
                    "summary": f"Hacker News 커뮤니티 화제 글 — 추천 {points}점 · 댓글 {comments}개",
                    "source_id": "hackernews",
                    "source_name": "Hacker News (AI)",
                    "category": "community",
                    "published_utc": dt_utc.isoformat(),
                    "published_kst": dt_utc.astimezone(KST).strftime("%Y-%m-%d %H:%M KST"),
                    "points": points,
                }
            )
        source_meta["ok"] = True
        source_meta["count"] = len(items)
        return items, source_meta
    except Exception as exc:
        source_meta["error"] = str(exc)[:180]
        return [], source_meta


def extract_trending_topics(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counts: Counter[str] = Counter()
    for item in items:
        blob = f"{item['title']} {item['summary']}".lower()
        for kw in TOPIC_KEYWORDS:
            pattern = r"\b" + re.escape(kw.lower()) + r"\b"
            if re.search(pattern, blob):
                counts[kw] += 1
    return [{"topic": k, "count": v} for k, v in counts.most_common(12) if v > 0]


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    HISTORY_DIR.mkdir(parents=True, exist_ok=True)

    now_utc = datetime.now(timezone.utc)
    now_kst = now_utc.astimezone(KST)
    today_str = now_kst.strftime("%Y-%m-%d")

    all_items: list[dict[str, Any]] = []
    source_statuses: list[dict[str, Any]] = []

    for src in RSS_SOURCES:
        status: dict[str, Any] = {
            "id": src["id"],
            "name": src["name"],
            "category": src["category"],
            "url": src["url"],
            "ok": False,
            "count": 0,
            "error": None,
        }
        try:
            xml_bytes = fetch_bytes(src["url"])
            parsed = parse_rss_or_atom(xml_bytes, src)
            all_items.extend(parsed)
            status["ok"] = True
            status["count"] = len(parsed)
            print(f"[OK] {src['name']}: {len(parsed)} items")
        except Exception as exc:
            status["error"] = str(exc)[:180]
            print(f"[WARN] {src['name']} failed: {status['error']}")
        source_statuses.append(status)

    hn_items, hn_status = fetch_hacker_news()
    all_items.extend(hn_items)
    source_statuses.append(hn_status)
    print(f"[{'OK' if hn_status['ok'] else 'WARN'}] {hn_status['name']}: {hn_status['count']} items")

    # Deduplicate by URL & normalized title
    seen_urls: set[str] = set()
    seen_titles: set[str] = set()
    deduped: list[dict[str, Any]] = []
    for item in sorted(all_items, key=lambda x: x["published_utc"], reverse=True):
        norm_url = item["url"].rstrip("/").lower()
        norm_title = re.sub(r"\W+", "", item["title"].lower())
        if norm_url in seen_urls or norm_title in seen_titles:
            continue
        seen_urls.add(norm_url)
        seen_titles.add(norm_title)
        deduped.append(item)

    cat_counts = Counter(item["category"] for item in deduped)
    trending = extract_trending_topics(deduped)

    briefing = {
        "date_kst": today_str,
        "updated_utc": now_utc.isoformat(),
        "updated_kst": now_kst.strftime("%Y-%m-%d %H:%M KST"),
        "total_items": len(deduped),
        "sources_ok": sum(1 for s in source_statuses if s["ok"]),
        "sources_total": len(source_statuses),
        "category_counts": {
            "all": len(deduped),
            "official": cat_counts.get("official", 0),
            "media": cat_counts.get("media", 0),
            "community": cat_counts.get("community", 0),
            "papers": cat_counts.get("papers", 0),
        },
        "trending_topics": trending,
        "sources": source_statuses,
        "items": deduped,
    }

    latest_path = DATA_DIR / "briefing.json"
    history_path = HISTORY_DIR / f"{today_str}.json"

    latest_path.write_text(json.dumps(briefing, ensure_ascii=False, indent=2), encoding="utf-8")
    history_path.write_text(json.dumps(briefing, ensure_ascii=False, indent=2), encoding="utf-8")

    # Update archive index (newest first, keep last 60 days listed)
    archive_dates = sorted(
        [p.stem for p in HISTORY_DIR.glob("*.json")],
        reverse=True,
    )[:60]
    archive_index = {
        "updated_kst": briefing["updated_kst"],
        "dates": archive_dates,
    }
    (DATA_DIR / "archive_index.json").write_text(
        json.dumps(archive_index, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    print(
        f"DONE: {briefing['total_items']} items collected from "
        f"{briefing['sources_ok']}/{briefing['sources_total']} free sources."
    )
    if briefing["total_items"] == 0:
        raise SystemExit("ERROR: Zero items collected from all sources.")


if __name__ == "__main__":
    main()
