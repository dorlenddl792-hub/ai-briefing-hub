#!/usr/bin/env python3
"""
Render 720x1280 HTML/SVG briefing to 1080x1920 (9:16) single-page PNG
using WeasyPrint + pypdfium2 (scale=2) + Noto Sans CJK KR, plus layout QA
and archive index builder.
"""

from __future__ import annotations

import json
import os
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent.parent
BRIEFINGS_DIR = ROOT_DIR / "briefings"
DATA_DIR = ROOT_DIR / "data"
KST = timezone(timedelta(hours=9))


def render_html_to_png(html_path: Path, out_png: Path, strict_qa: bool = True) -> dict[str, Any]:
    import numpy as np
    import pypdfium2 as pdfium
    import weasyprint

    html_content = html_path.read_text(encoding="utf-8")

    with tempfile.TemporaryDirectory(prefix="brief_qa_") as tmpdir:
        tmp_pdf = Path(tmpdir) / "draft.pdf"
        weasyprint.HTML(string=html_content, base_url=str(html_path.parent)).write_pdf(str(tmp_pdf))

        pdf = pdfium.PdfDocument(str(tmp_pdf))
        page_count = len(pdf)
        if strict_qa and page_count != 1:
            raise ValueError(f"Expected 1 PDF page, got {page_count}")

        page = pdf[0]
        # 720x1280 CSS px -> 540x960 PDF pt -> scale=2 renders exact 1080x1920 px
        bitmap = page.render(scale=2)
        img = bitmap.to_pil()
        width, height = img.size
        if strict_qa and (width, height) != (1080, 1920):
            raise ValueError(f"Unexpected PNG dimensions: {width}x{height} (expected 1080x1920)")

        arr = np.array(img.convert("RGB"))
        bg = np.array([246, 248, 251])  # #F6F8FB
        diff = np.abs(arr.astype(int) - bg).sum(axis=2) > 15
        non_bg_rows = np.where(diff.any(axis=1))[0]

        first_row = int(non_bg_rows[0]) if len(non_bg_rows) else 0
        last_row = int(non_bg_rows[-1]) if len(non_bg_rows) else 0
        left_clean = bool(not diff[:, :28].any())
        right_clean = bool(not diff[:, -28:].any())

        card4_to_footer = diff[1640:1860, 60:1020].any(axis=1)
        gap_rows = np.where(~card4_to_footer)[0] + 1640
        gap_count = int(len(gap_rows))

        qa = {
            "page_count": page_count,
            "size": [width, height],
            "first_content_row": first_row,
            "last_content_row": last_row,
            "left_margin_clean": left_clean,
            "right_margin_clean": right_clean,
            "footer_gap_rows": gap_count,
        }

        if strict_qa:
            if not left_clean or not right_clean:
                raise ValueError(f"Margin overflow detected: {qa}")
            if gap_count < 16:
                raise ValueError(f"Insufficient gap above footer ({gap_count} rows): {qa}")

        out_png.parent.mkdir(parents=True, exist_ok=True)
        img.save(str(out_png), format="PNG", optimize=True)
        qa["bytes"] = out_png.stat().st_size
        pdf.close()
        return qa


def render_missing_pngs() -> int:
    rendered = 0
    if not BRIEFINGS_DIR.exists():
        return 0
    for day_dir in sorted(BRIEFINGS_DIR.iterdir()):
        if not day_dir.is_dir():
            continue
        html_path = day_dir / "briefing.html"
        meta_path = day_dir / "meta.json"
        if not html_path.exists():
            continue
        date_compact = day_dir.name.replace("-", "")
        png_name = f"ai_daily_briefing_{date_compact}.png"
        if meta_path.exists():
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            if meta.get("png"):
                png_name = Path(meta["png"]).name
        out_png = day_dir / png_name
        if not out_png.exists():
            print(f"[RENDER] {day_dir.name} -> {out_png.name}")
            qa = render_html_to_png(html_path, out_png, strict_qa=False)
            print(f"[OK] Rendered {out_png.name}: {qa}")
            rendered += 1
    return rendered


def rebuild_index() -> dict[str, Any]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    entries: list[dict[str, Any]] = []

    if BRIEFINGS_DIR.exists():
        for day_dir in sorted(BRIEFINGS_DIR.iterdir(), reverse=True):
            if not day_dir.is_dir():
                continue
            meta_path = day_dir / "meta.json"
            if not meta_path.exists():
                continue
            meta = json.loads(meta_path.read_text(encoding="utf-8"))
            png_rel = meta.get("png", "")
            html_rel = meta.get("html", "")
            meta["has_png"] = bool(png_rel and (ROOT_DIR / png_rel).exists())
            meta["has_html"] = bool(html_rel and (ROOT_DIR / html_rel).exists())
            entries.append(meta)

    now_kst = datetime.now(timezone.utc).astimezone(KST)
    index_data = {
        "hub_title": "일일 AI 연구·기술 PNG 브리핑",
        "updated_kst": now_kst.strftime("%Y-%m-%d %H:%M KST"),
        "total_briefings": len(entries),
        "briefings": entries,
    }
    out_path = DATA_DIR / "briefings.json"
    out_path.write_text(json.dumps(index_data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[INDEX] Updated {out_path.relative_to(ROOT_DIR)} ({len(entries)} briefings)")
    return index_data


if __name__ == "__main__":
    render_missing_pngs()
    rebuild_index()
