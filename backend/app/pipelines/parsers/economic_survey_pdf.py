"""Deterministic pure-Python coordinate-aware PDF parser for Economic Survey 2025-26 State Tables.

Extracts verified state-level statistical series from Ministry of Finance / GOI
Statistical Appendix PDFs (Tables 1.10A, 1.10B, 1.11A, 1.11B, 8.9A, 8.10, 8.11, 8.12)
using zlib stream decompression and PDF text-matrix (Tm/Td) geometry with zero
third-party PDF dependencies.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
import re
from typing import Dict, List, Optional, Tuple
import zlib


ECONOMIC_SURVEY_PUBLICATION_DATE = date(2026, 1, 29)
ECONOMIC_SURVEY_SERIES_AS_ON = date(2025, 8, 1)

# Canonical Economic Survey label -> ISO 3166-2:IN (or IND) mapping
_REGION_NAME_ALIASES: Dict[str, str] = {
    "andhra pradesh": "IN-AP",
    "arunachal pradesh": "IN-AR",
    "assam": "IN-AS",
    "bihar": "IN-BR",
    "chhattisgarh": "IN-CG",
    "goa": "IN-GA",
    "gujarat": "IN-GJ",
    "haryana": "IN-HR",
    "himachal pradesh": "IN-HP",
    "jammu & kashmir-ut": "IN-JK",
    "jammu & kashmir-ut*": "IN-JK",
    "jammu & kashmir": "IN-JK",
    "jharkhand": "IN-JH",
    "karnataka": "IN-KA",
    "kerala": "IN-KL",
    "ladakh-ut": "IN-LA",
    "ladakh": "IN-LA",
    "madhya pradesh": "IN-MP",
    "maharashtra": "IN-MH",
    "manipur": "IN-MN",
    "meghalaya": "IN-ML",
    "mizoram": "IN-MZ",
    "nagaland": "IN-NL",
    "odisha": "IN-OD",
    "punjab": "IN-PB",
    "rajasthan": "IN-RJ",
    "sikkim": "IN-SK",
    "tamil nadu": "IN-TN",
    "telangana": "IN-TG",
    "tripura": "IN-TR",
    "uttar pradesh": "IN-UP",
    "uttarakhand": "IN-UK",
    "west bengal": "IN-WB",
    "andaman & nicobar islands": "IN-AN",
    "andaman & nicobar": "IN-AN",
    "chandigarh": "IN-CH",
    "delhi": "IN-DL",
    "nct of delhi": "IN-DL",
    "puducherry": "IN-PY",
    "all-india": "IND",
    "all india": "IND",
}

# Pre-2019 Ladakh rows are genuinely unavailable prior to Oct 31, 2019 UT reorganization
_REGION_MIN_PERIOD_END: Dict[str, date] = {
    "IN-AP": date(2014, 6, 2),
    "IN-TG": date(2014, 6, 2),
    "IN-LA": date(2019, 10, 31),
}

_TABLE_8_9A_STATES: List[Tuple[int, str]] = [
    (2, "IN-AP"),
    (3, "IN-AS"),
    (4, "IN-BR"),
    (5, "IN-CG"),
    (6, "IN-GJ"),
    (7, "IN-HR"),
    (8, "IN-HP"),
    (9, "IN-JK"),
    (10, "IN-JH"),
    (11, "IN-KA"),
    (12, "IN-KL"),
    (13, "IN-MP"),
    (14, "IN-MH"),
    (15, "IN-OD"),
    (16, "IN-PB"),
    (17, "IN-RJ"),
    (18, "IN-TN"),
    (19, "IN-UP"),
    (20, "IN-UK"),
    (21, "IN-WB"),
]


@dataclass(frozen=True)
class PdfToken:
    stream_idx: int
    x: float
    y: float
    text: str
    rotated: bool = False


@dataclass(frozen=True)
class ParsedStateObservation:
    table_code: str
    indicator_code: str
    region_code: str
    freq_code: str
    methodology_code: str
    vintage_tag: str
    source_record_id: str
    period_start_date: date
    period_end_date: date
    reference_period_label: str
    raw_value_text: Optional[str]  # None represents explicit official NA / missing
    original_unit_code: str
    normalized_unit_code: str
    revision_status: str
    publication_date: date
    declared_base_year: Optional[str]


_TOKEN_OP_RE = re.compile(
    r"([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+([-0-9.]+)\s+Tm"
    r"|([-0-9.]+)\s+([-0-9.]+)\s+T[dD]"
    r"|\[(.*?)\]\s*TJ"
    r"|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj"
    r"|<([0-9A-Fa-f]+)>\s*Tj",
    re.S,
)
_TJ_PART_RE = re.compile(r"\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f]+)>")
_BFCHAR_RE = re.compile(r"beginbfchar(.*?)endbfchar", re.S)
_BFPAIR_RE = re.compile(r"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>")
_BFRANGE_RE = re.compile(r"beginbfrange(.*?)endbfrange", re.S)
_BFRANGE_LINE_RE = re.compile(r"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>")
_FY_RE = re.compile(r"^20(\d{2})-(\d{2})$")


def _extract_tounicode_map(pdf_bytes: bytes) -> Dict[str, str]:
    """Extract 2-byte/4-hex-digit ToUnicode CID -> UTF-16BE character mappings from embedded CMaps."""
    cid_map: Dict[str, str] = {}
    for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", pdf_bytes, re.S):
        try:
            raw = zlib.decompress(match.group(1)).decode("latin-1", errors="replace")
        except zlib.error:
            continue
        if "begincmap" not in raw:
            continue
        for blk in _BFCHAR_RE.findall(raw):
            for src_hex, dst_hex in _BFPAIR_RE.findall(blk):
                if len(src_hex) == 4:
                    cid_map[src_hex.upper()] = bytes.fromhex(dst_hex).decode("utf-16-be", errors="replace")
        for blk in _BFRANGE_RE.findall(raw):
            for s_hex, e_hex, d_hex in _BFRANGE_LINE_RE.findall(blk):
                if len(s_hex) == 4 and len(e_hex) == 4:
                    start_c, end_c = int(s_hex, 16), int(e_hex, 16)
                    dst_base = int(d_hex, 16)
                    for offset, code in enumerate(range(start_c, min(end_c, start_c + 256) + 1)):
                        cid_map[f"{code:04X}"] = chr(dst_base + offset)
    return cid_map


def _decode_cid_hex(hex_str: str, cid_map: Dict[str, str]) -> str:
    clean = hex_str.strip().upper()
    if len(clean) >= 4 and len(clean) % 4 == 0:
        return "".join(cid_map.get(clean[i : i + 4], "") for i in range(0, len(clean), 4))
    return bytes.fromhex(clean).decode("latin-1", errors="replace")


def _unescape_pdf_str(raw: str) -> str:
    return (
        raw.replace(r"\(", "(")
        .replace(r"\)", ")")
        .replace(r"\\", "\\")
        .replace("\\\r\n", "")
        .replace("\\\r", "")
        .replace("\\\n", "")
    )


def _is_pdf_content_stream(raw_stream: bytes) -> bool:
    """Distinguish ASCII PDF drawing/text content streams from binary font/image streams."""
    head = raw_stream[:128]
    if not head:
        return False
    # Content streams never contain raw NUL/binary control bytes (< 0x09 or 0x0E..0x1F)
    for byte_val in head:
        if byte_val < 9 or (13 < byte_val < 32):
            return False
    return (
        b"BT" in raw_stream
        or b"ET" in raw_stream
        or b"Tj" in raw_stream
        or b"TJ" in raw_stream
        or b"Tm" in raw_stream
    )


def extract_positioned_tokens(pdf_bytes: bytes) -> List[PdfToken]:
    """Decompress FlateDecode PDF content streams and extract positioned text tokens.

    Concatenates sequential ASCII content streams before matching BT..ET blocks so
    Adobe PDF Library chunked streams that split a single BT/ET across two streams
    are reconstructed seamlessly without losing any table cells.
    """
    if not pdf_bytes.lstrip().startswith(b"%PDF"):
        raise ValueError("Payload does not start with valid %PDF magic bytes.")

    cid_map = _extract_tounicode_map(pdf_bytes)
    stream_chunks: List[str] = []
    for s_idx, match in enumerate(re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", pdf_bytes, re.S)):
        try:
            raw_stream = zlib.decompress(match.group(1))
        except zlib.error:
            continue
        if not _is_pdf_content_stream(raw_stream):
            continue
        text_stream = raw_stream.decode("latin-1", errors="replace")
        stream_chunks.append(f"\n%%STREAM:{s_idx}%%\n{text_stream}")

    combined = "\n".join(stream_chunks)
    tokens: List[PdfToken] = []
    stream_marker_re = re.compile(r"%%STREAM:(\d+)%%")
    last_pos = 0
    current_stream = 0

    for blk_match in re.finditer(r"\bBT\b(.*?)\bET\b", combined, re.S):
        for m_mark in stream_marker_re.finditer(combined, last_pos, blk_match.start()):
            current_stream = int(m_mark.group(1))
        last_pos = blk_match.start()

        blk = stream_marker_re.sub("", blk_match.group(1))
        cx, cy = 0.0, 0.0
        rotated = False
        for op in _TOKEN_OP_RE.finditer(blk):
            if op.group(5) is not None:
                a = float(op.group(1))
                b = float(op.group(2))
                cx = float(op.group(5))
                cy = float(op.group(6))
                rotated = abs(b) > abs(a)
            elif op.group(7) is not None:
                cx += float(op.group(7))
                cy += float(op.group(8))
            elif op.group(10) is not None:
                txt = _unescape_pdf_str(op.group(10)).strip()
                if txt:
                    tokens.append(PdfToken(current_stream, cx, cy, txt, rotated))
            elif op.group(11) is not None:
                txt = _decode_cid_hex(op.group(11), cid_map).strip()
                if txt:
                    tokens.append(PdfToken(current_stream, cx, cy, txt, rotated))
            elif op.group(9) is not None:
                parts: List[str] = []
                for lit_part, hex_part in _TJ_PART_RE.findall(op.group(9)):
                    if lit_part:
                        parts.append(_unescape_pdf_str(lit_part))
                    elif hex_part:
                        parts.append(_decode_cid_hex(hex_part, cid_map))
                txt = "".join(parts).strip()
                if txt:
                    tokens.append(PdfToken(current_stream, cx, cy, txt, rotated))
    return tokens


def parse_indian_fy_bounds(fy_label: str) -> Tuple[date, date]:
    """Convert Indian FY label like '2016-17' into exact [Apr 1, Mar 31] bounds."""
    m = _FY_RE.match(fy_label.strip())
    if not m:
        raise ValueError(f"Invalid Indian fiscal year label '{fy_label}'.")
    start_year = 2000 + int(m.group(1))
    end_suffix = int(m.group(2))
    end_year = (start_year // 100) * 100 + end_suffix
    if end_year < start_year:
        end_year += 100
    return date(start_year, 4, 1), date(end_year, 3, 31)


def _normalize_region_code(raw_name: str) -> Optional[str]:
    clean = re.sub(r"\s+", " ", raw_name.replace("\r", " ").replace("\n", " ")).strip().lower()
    return _REGION_NAME_ALIASES.get(clean)


def _clean_numeric_or_na(raw_text: str) -> Tuple[Optional[str], bool]:
    txt = raw_text.strip().replace(",", "")
    if not txt or txt.upper() in {"NA", "N.A.", "N.A", "-", "--"}:
        return None, True
    if re.fullmatch(r"-?\d+(?:\.\d+)?", txt):
        return txt, True
    return None, False


def _detect_table_code(tokens: List[PdfToken]) -> str:
    joined = " ".join(t.text for t in tokens[:80])
    if "Table 1.10A" in joined:
        return "TAB_1_10A"
    if "Table 1.10B" in joined:
        return "TAB_1_10B"
    if "Table 1.11A" in joined:
        return "TAB_1_11A"
    if "Table 1.11B" in joined:
        return "TAB_1_11B"
    if "Table 8.9 (A" in joined or "Inter-State Comparison of Selected Major States" in joined:
        return "TAB_8_9A"
    if "Table 8.10" in joined:
        return "TAB_8_10"
    if "Table 8.11" in joined:
        return "TAB_8_11"
    if "Table 8.12" in joined:
        return "TAB_8_12"
    raise ValueError("Unable to identify a supported Economic Survey state statistical table in PDF.")


def _parse_standard_state_fy_table(
    tokens: List[PdfToken],
    *,
    table_code: str,
    indicator_code: str,
    methodology_code: str,
    unit_code: str,
    url_suffix: str,
) -> List[ParsedStateObservation]:
    """Parse Economic Survey multi-year State x FY tables (Tables 1.10A, 1.10B, 1.11A, 1.11B)."""
    fy_headers: Dict[str, float] = {}
    for tok in tokens:
        if _FY_RE.match(tok.text) and tok.y > 680:
            fy_headers[tok.text] = tok.x + 14.0  # approximate horizontal center of column
    ordered_cols = sorted(fy_headers.items(), key=lambda kv: kv[1])
    if len(ordered_cols) < 5:
        raise ValueError(f"{table_code}: could not locate FY column headers.")

    min_fy_x = ordered_cols[0][1] - 28.0

    # Group non-header table body rows by rounded y coordinate
    body_tokens = [
        t
        for t in tokens
        if 140.0 <= t.y <= 676.0
        and not t.text.startswith("(")
        and not t.text.startswith("Source:")
        and not t.text.startswith("Note:")
        and not t.text.startswith("*")
        and not t.text.startswith("For the years")
        and not t.text.startswith("Directorate")
        and "Economic Survey" not in t.text
    ]

    # Collect state name lines (left column x < 160) & numeric/NA cell tokens (x >= min_fy_x)
    left_labels = sorted([t for t in body_tokens if t.x < 155.0], key=lambda t: -t.y)
    # Merge two-line wrapped state names like "Andaman & Nicobar" + "Islands" (same x~60, dy~10, no values on top line)
    row_y_values = sorted({round(t.y, 1) for t in body_tokens if t.x >= min_fy_x}, reverse=True)

    rows: List[Tuple[str, float]] = []
    used_y: set[float] = set()
    for lbl in left_labels:
        clean_lbl = lbl.text.strip()
        # Find nearest y band having data cells within 3.5pt
        matched_y = None
        for ry in row_y_values:
            if abs(lbl.y - ry) <= 3.5:
                matched_y = ry
                break
        if matched_y is not None:
            reg_code = _normalize_region_code(clean_lbl)
            if reg_code is None and clean_lbl.lower().startswith("islands"):
                # Wrapped second line of Andaman & Nicobar Islands -> already matched or check prev label
                reg_code = "IN-AN"
            if reg_code and matched_y not in used_y:
                rows.append((reg_code, matched_y))
                used_y.add(matched_y)
        else:
            # Handle wrapped label line slightly above row (e.g. "Andaman & Nicobar" 10pt above "Islands")
            reg_code = _normalize_region_code(clean_lbl)
            if reg_code == "IN-AN":
                for ry in row_y_values:
                    if 4.0 < lbl.y - ry <= 16.0 and ry not in used_y:
                        rows.append((reg_code, ry))
                        used_y.add(ry)
                        break

    parsed: List[ParsedStateObservation] = []
    for reg_code, ry in rows:
        row_cells = [t for t in body_tokens if t.x >= min_fy_x and abs(t.y - ry) <= 3.5]
        cell_by_fy: Dict[str, Optional[str]] = {}
        for cell in row_cells:
            parsed_val, ok = _clean_numeric_or_na(cell.text)
            if not ok:
                continue
            # Match nearest column center within tolerance 26pt
            best_col = min(ordered_cols, key=lambda kv: abs((cell.x + 8.0) - kv[1]))
            if abs((cell.x + 8.0) - best_col[1]) <= 26.0:
                cell_by_fy[best_col[0]] = parsed_val

        min_valid_end = _REGION_MIN_PERIOD_END.get(reg_code)
        for fy_lbl, _cx in ordered_cols:
            p_start, p_end = parse_indian_fy_bounds(fy_lbl)
            raw_val = cell_by_fy.get(fy_lbl)
            if min_valid_end and p_end < min_valid_end and raw_val is None:
                # Territory did not statistically exist yet (e.g., pre-2019 Ladakh)
                continue
            if fy_lbl not in cell_by_fy:
                continue
            parsed.append(
                ParsedStateObservation(
                    table_code=table_code,
                    indicator_code=indicator_code,
                    region_code=reg_code,
                    freq_code="A",
                    methodology_code=methodology_code,
                    vintage_tag="ES_2025_26_AS_ON_2025_08_01",
                    source_record_id=f"ES26:{table_code}:{reg_code}:{fy_lbl}",
                    period_start_date=p_start,
                    period_end_date=p_end,
                    reference_period_label=fy_lbl,
                    raw_value_text=raw_val,
                    original_unit_code=unit_code,
                    normalized_unit_code=unit_code,
                    revision_status="Revised" if fy_lbl >= "2023-24" else "Final",
                    publication_date=ECONOMIC_SURVEY_PUBLICATION_DATE,
                    declared_base_year="2011-12",
                )
            )
    return parsed


def _parse_table_8_9a_gsdp(tokens: List[PdfToken]) -> List[ParsedStateObservation]:
    """Parse Real GSDP Growth 2023-24 (%) and 2024-25 (%) rows from Table 8.9(A)."""
    # Column headers (2)..(21) on Stream 5
    col_x: Dict[int, float] = {}
    for tok in tokens:
        if tok.stream_idx == 5 and abs(tok.y - 685.8) < 2.0:
            m = re.fullmatch(r"\((\d+)\)", tok.text.strip())
            if m:
                col_x[int(m.group(1))] = tok.x

    # Fallback: use known header positions across all streams if stream numbering differs
    if len(col_x) < 20:
        for tok in tokens:
            if tok.x > 0 and 680.0 < tok.y < 692.0:
                m = re.fullmatch(r"\((\d+)\)", tok.text.strip())
                if m:
                    col_x[int(m.group(1))] = tok.x

    if len(col_x) < 20:
        raise ValueError("TAB_8_9A: unable to detect all 20 major state column headers.")

    parsed: List[ParsedStateObservation] = []
    # Match rows 'GSDP 2023-24 (%)' and 'GSDP 2024-25 (%)' on positive-x facing spread
    target_rows: Dict[str, Optional[float]] = {"2023-24": None, "2024-25": None}
    for tok in tokens:
        if tok.x > 0 and "GSDP 2023-24 (%)" in tok.text:
            target_rows["2023-24"] = tok.y
        elif tok.x > 0 and "GSDP 2024-25 (%)" in tok.text:
            target_rows["2024-25"] = tok.y

    for fy_lbl, row_y in target_rows.items():
        if row_y is None:
            continue
        p_start, p_end = parse_indian_fy_bounds(fy_lbl)
        row_cells = [t for t in tokens if t.x > 220.0 and abs(t.y - row_y) <= 2.5]
        for col_num, reg_code in _TABLE_8_9A_STATES:
            target_x = col_x[col_num]
            matched = min(row_cells, key=lambda c: abs(c.x - target_x), default=None)
            raw_val: Optional[str] = None
            if matched is not None and abs(matched.x - target_x) <= 20.0:
                val, ok = _clean_numeric_or_na(matched.text)
                if ok:
                    raw_val = val
                else:
                    continue
            else:
                continue
            parsed.append(
                ParsedStateObservation(
                    table_code="TAB_8_9A",
                    indicator_code="IN_STATE_GSDP_CONST_GROWTH_PCT",
                    region_code=reg_code,
                    freq_code="A",
                    methodology_code="MOSPI_ES_GSDP_CONST_GROWTH_2011_12",
                    vintage_tag="ES_2025_26_AS_ON_2025_08_01",
                    source_record_id=f"ES26:TAB_8_9A:{reg_code}:{fy_lbl}",
                    period_start_date=p_start,
                    period_end_date=p_end,
                    reference_period_label=fy_lbl,
                    raw_value_text=raw_val,
                    original_unit_code="PCT_YOY",
                    normalized_unit_code="PCT_YOY",
                    revision_status="Revised",
                    publication_date=ECONOMIC_SURVEY_PUBLICATION_DATE,
                    declared_base_year="2011-12",
                )
            )
    return parsed


def _parse_plfs_quarterly_table(
    tokens: List[PdfToken],
    *,
    table_code: str,
    indicator_code: str,
    methodology_code: str,
) -> List[ParsedStateObservation]:
    """Parse PLFS 2025-26 Q1 (Apr-Jun) and Q2 (July-Sept) tables (portrait 8.10 and rotated 8.11/8.12)."""
    is_landscape = any(
        t.rotated
        for t in tokens
        if any(k in t.text for k in ("Andhra", "States/UTs", "Apr-Jun", "July-Sept"))
    )

    # Normalize into (row_coord_asc, col_coord, text)
    norm_tokens: List[Tuple[float, float, str]] = []
    if is_landscape:
        # Rotated landscape: row progresses down along increasing x; value columns are high y (~667, ~717)
        for t in tokens:
            norm_tokens.append((t.x, t.y, t.text))
    else:
        # Standard portrait: row progresses down along decreasing y -> invert y so increasing = down
        for t in tokens:
            norm_tokens.append((-t.y, t.x, t.text))

    q1_col: Optional[float] = None
    q2_col: Optional[float] = None
    for _r, c, txt in norm_tokens:
        low = txt.lower()
        if "apr" in low and ("jun" in low or "june" in low):
            q1_col = c
        elif "july" in low and "sept" in low:
            q2_col = c
    if q1_col is None or q2_col is None:
        raise ValueError(f"{table_code}: could not detect Q1 (Apr-Jun) / Q2 (July-Sept) columns.")

    # Identify rows containing recognized State/UT names or All-India
    state_rows: List[Tuple[str, float]] = []
    seen_regions: set[str] = set()
    for r, c, txt in norm_tokens:
        if c < 200.0:
            reg_code = _normalize_region_code(txt)
            if reg_code and reg_code not in seen_regions:
                state_rows.append((reg_code, r))
                seen_regions.add(reg_code)

    quarters = [
        ("2025-26 Q1", date(2025, 4, 1), date(2025, 6, 30), q1_col),
        ("2025-26 Q2", date(2025, 7, 1), date(2025, 9, 30), q2_col),
    ]

    parsed: List[ParsedStateObservation] = []
    for reg_code, row_coord in state_rows:
        row_cells = [
            (c, txt)
            for r, c, txt in norm_tokens
            if abs(r - row_coord) <= 3.5 and c >= min(q1_col, q2_col) - 25.0
        ]
        for q_label, p_start, p_end, target_col in quarters:
            best = min(row_cells, key=lambda cell: abs(cell[0] - target_col), default=None)
            raw_val: Optional[str] = None
            if best is not None and abs(best[0] - target_col) <= 25.0:
                val, ok = _clean_numeric_or_na(best[1])
                if ok:
                    raw_val = val
            # Preserve genuine blank/missing PLFS cell as explicit NULL missing observation
            parsed.append(
                ParsedStateObservation(
                    table_code=table_code,
                    indicator_code=indicator_code,
                    region_code=reg_code,
                    freq_code="Q",
                    methodology_code=methodology_code,
                    vintage_tag="ES_2025_26_PLFS_2025_26_H1",
                    source_record_id=f"ES26:{table_code}:{reg_code}:{q_label.replace(' ', '_')}",
                    period_start_date=p_start,
                    period_end_date=p_end,
                    reference_period_label=q_label,
                    raw_value_text=raw_val,
                    original_unit_code="PCT",
                    normalized_unit_code="PCT",
                    revision_status="Provisional",
                    publication_date=ECONOMIC_SURVEY_PUBLICATION_DATE,
                    declared_base_year=None,
                )
            )
    return parsed


def parse_economic_survey_state_pdf(pdf_bytes: bytes) -> List[ParsedStateObservation]:
    """Auto-detect and parse any supported Economic Survey 2025-26 state statistical table PDF."""
    tokens = extract_positioned_tokens(pdf_bytes)
    table_code = _detect_table_code(tokens)

    if table_code == "TAB_1_10A":
        return _parse_standard_state_fy_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_NSDP_CURRENT_INR",
            methodology_code="MOSPI_ES_NSDP_CURR_2011_12",
            unit_code="INR_CRORE",
            url_suffix="tab1.10a.pdf",
        )
    if table_code == "TAB_1_10B":
        return _parse_standard_state_fy_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_NSDP_GROWTH_PCT",
            methodology_code="MOSPI_ES_NSDP_GROWTH_2011_12",
            unit_code="PCT_YOY",
            url_suffix="tab1.10b.pdf",
        )
    if table_code == "TAB_1_11A":
        return _parse_standard_state_fy_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_PC_NSDP_CURRENT_INR",
            methodology_code="MOSPI_ES_PC_NSDP_CURR_2011_12",
            unit_code="INR_PCAP",
            url_suffix="tab1.11a.pdf",
        )
    if table_code == "TAB_1_11B":
        return _parse_standard_state_fy_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_PC_NSDP_GROWTH_PCT",
            methodology_code="MOSPI_ES_PC_NSDP_GROWTH_2011_12",
            unit_code="PCT_YOY",
            url_suffix="tab1.11b.pdf",
        )
    if table_code == "TAB_8_9A":
        return _parse_table_8_9a_gsdp(tokens)
    if table_code == "TAB_8_10":
        return _parse_plfs_quarterly_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_PLFS_LFPR_CWS_PCT",
            methodology_code="MOSPI_PLFS_CWS_LFPR",
        )
    if table_code == "TAB_8_11":
        return _parse_plfs_quarterly_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_PLFS_WPR_CWS_PCT",
            methodology_code="MOSPI_PLFS_CWS_WPR",
        )
    if table_code == "TAB_8_12":
        return _parse_plfs_quarterly_table(
            tokens,
            table_code=table_code,
            indicator_code="IN_STATE_PLFS_UR_CWS_PCT",
            methodology_code="MOSPI_PLFS_CWS_UR",
        )
    raise ValueError(f"Unsupported table '{table_code}'.")
