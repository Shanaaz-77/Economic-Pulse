"""Pure-Python ISO PDF-1.4 Research Brief Exporter (Zero External Package Dependencies)."""

from __future__ import annotations

import textwrap
from typing import List

from app.schemas.scenarios import ResearchBriefResponse


def _pdf_escape(text: str) -> str:
    # Normalize non-Latin1 punctuation cleanly into ASCII/WinAnsi safe characters
    replacements = {
        "—": "-",
        "–": "-",
        "→": "->",
        "↑": "(up)",
        "↓": "(down)",
        "₹": "INR ",
        "β": "beta",
        "Δ": "Delta",
        "²": "^2",
        "±": "+/-",
        "≥": ">=",
        "≤": "<=",
        "“": '"',
        "”": '"',
        "’": "'",
        "•": "*",
    }
    for k, v in replacements.items():
        text = text.replace(k, v)
    cleaned = "".join(ch if 32 <= ord(ch) <= 126 else " " for ch in text)
    return cleaned.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def render_research_brief_pdf(brief: ResearchBriefResponse) -> bytes:
    """Renders a multi-page valid PDF-1.4 binary document from a ResearchBriefResponse."""
    pages_lines: List[List[tuple[str, int, str]]] = [[]]
    y_cursor = 760
    bottom_margin = 55

    def add_line(text: str, *, size: int = 10, font: str = "F1", wrap_width: int = 92, spacing: int = 14) -> None:
        nonlocal y_cursor
        wrapped = textwrap.wrap(text, width=wrap_width) if text.strip() else [""]
        for wline in wrapped:
            if y_cursor < bottom_margin:
                pages_lines.append([])
                y_cursor = 760
            pages_lines[-1].append((font, size, wline))
            y_cursor -= spacing

    add_line("ECONOMIC PULSE - MACROECONOMIC SCENARIO LABORATORY", size=11, font="F2", spacing=16)
    add_line(brief.brief_title, size=14, font="F2", wrap_width=72, spacing=18)
    add_line(
        f"Generated: {brief.generated_at} | Methodology: {brief.methodology_version}",
        size=9,
        font="F1",
        spacing=16,
    )
    add_line(brief.disclaimer, size=8, font="F1", wrap_width=102, spacing=12)
    add_line("-" * 92, size=9, font="F1", wrap_width=95, spacing=14)

    for sec in brief.sections:
        add_line(f"{sec.section_number}. {sec.section_title}", size=11, font="F2", wrap_width=82, spacing=15)
        add_line(sec.content, size=9, font="F1", wrap_width=98, spacing=12)
        for bp in sec.bullet_points:
            add_line(f"  * {bp}", size=9, font="F1", wrap_width=96, spacing=12)
        add_line("", size=8, font="F1", spacing=8)

    if brief.traceable_numbers:
        add_line("TRACEABLE NUMERICAL AUDIT TABLE", size=11, font="F2", wrap_width=80, spacing=15)
        for tn in brief.traceable_numbers:
            add_line(
                f"* {tn.metric_label}: {tn.value_display} | [{tn.classification}] | {tn.source_or_method} ({tn.period_and_unit})",
                size=8,
                font="F1",
                wrap_width=102,
                spacing=11,
            )

    # Build PDF objects cleanly
    objects: List[bytes] = []
    # 1: Catalog, 2: Pages, 3: F1 Helvetica, 4: F2 Helvetica-Bold
    font1_id = 3
    font2_id = 4
    page_ids: List[int] = []
    content_ids: List[int] = []

    next_id = 5
    for _ in pages_lines:
        page_ids.append(next_id)
        content_ids.append(next_id + 1)
        next_id += 2

    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    kids_str = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects.append(f"<< /Type /Pages /Kids [{kids_str}] /Count {len(page_ids)} >>".encode("latin-1"))
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

    total_pages = len(pages_lines)
    for idx, p_lines in enumerate(pages_lines):
        pid = page_ids[idx]
        cid = content_ids[idx]
        objects.append(
            f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            f"/Resources << /Font << /F1 {font1_id} 0 R /F2 {font2_id} 0 R >> >> "
            f"/Contents {cid} 0 R >>".encode("latin-1")
        )
        stream_cmds: List[str] = ["BT"]
        y = 760
        for font, size, txt in p_lines:
            stream_cmds.append(f"/{font} {size} Tf")
            stream_cmds.append(f"1 0 0 1 44 {y} Tm")
            stream_cmds.append(f"({_pdf_escape(txt)}) Tj")
            y -= max(10, size + 3)
            if txt == "":
                y += 4
        # Footer
        stream_cmds.append("/F1 8 Tf")
        stream_cmds.append("1 0 0 1 44 28 Tm")
        stream_cmds.append(f"(Economic Pulse Research Brief | Page {idx + 1} of {total_pages}) Tj")
        stream_cmds.append("ET")
        stream_bytes = "\n".join(stream_cmds).encode("latin-1")
        objects.append(
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("latin-1")
            + stream_bytes
            + b"\nendstream"
        )

    out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets: List[int] = [0]
    for obj_num, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{obj_num} 0 obj\n".encode("latin-1"))
        out.extend(body)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))

    out.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("latin-1")
    )
    return bytes(out)
