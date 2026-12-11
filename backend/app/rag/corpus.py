"""Knowledge base loader combining compiled Economic Pulse datasets and live backend market store."""

from dataclasses import dataclass, field
from functools import lru_cache
import json
from pathlib import Path
from typing import List

from app.data.market_store import MARKET_DISCLAIMER, MARKET_INSTRUMENTS_CATALOG

KNOWLEDGE_BASE_PATH = Path(__file__).resolve().parents[1] / "data" / "rag_knowledge_base.json"


@dataclass(frozen=True)
class KnowledgeChunk:
    id: str
    title: str
    category: str
    section: str
    topic_tags: List[str] = field(default_factory=list)
    source: str = "Economic Pulse Research Desk"
    period: str = "Benchmark 2026"
    page_tab: str = "home"
    is_demo: bool = False
    plain_summary: str = ""
    key_facts: List[str] = field(default_factory=list)
    caveats: str = ""
    content: str = ""


def _build_market_store_chunks() -> List[KnowledgeChunk]:
    """Build knowledge chunks directly from backend MARKET_INSTRUMENTS_CATALOG."""
    chunks: List[KnowledgeChunk] = []
    for inst_id, inst in MARKET_INSTRUMENTS_CATALOG.items():
        layer2 = inst.get("layer2", {})
        layer3 = inst.get("layer3", {})
        sources = ", ".join(layer3.get("data_sources", [inst.get("data_source", "Market Store")]))
        limitations = "; ".join(layer3.get("statistical_limitations", []))
        what_happening = layer2.get("what_is_happening", "")
        what_measures = layer2.get("what_it_measures", "")
        why_matters = layer2.get("why_it_matters", "")
        current_price = inst.get("current_price")
        unit = inst.get("unit", "")
        change_points = inst.get("change_points")
        change_percent = inst.get("change_percent")

        if current_price is not None and change_points is not None and change_percent is not None:
            price_fact = (
                f"Current benchmark value: {current_price} {unit} "
                f"(Change: {change_points:+g}, {change_percent:+.2f}%)."
            )
            plain_summary = f"{inst['name']} is currently at {current_price} {unit}. {what_happening}".strip()
            price_content = f"{current_price} {unit}"
        else:
            rate_type = inst.get("rate_type", "")
            price_fact = f"{inst['name']} ({inst['ticker']}): {rate_type}." if rate_type else ""
            plain_summary = what_happening or what_measures
            price_content = rate_type

        key_facts = [
            price_fact,
            inst.get("macro_link", ""),
            why_matters,
            f"Source: {sources}.",
        ]
        chunks.append(
            KnowledgeChunk(
                id=f"mkt-{inst_id}",
                title=f"{inst['name']} ({inst['ticker']}) — Market Benchmark",
                category="Financial Markets",
                section=inst.get("category", "Markets"),
                topic_tags=[
                    inst_id,
                    inst["name"].lower(),
                    inst.get("category", "").lower(),
                    "financial markets",
                    "market benchmark",
                ],
                source=inst.get("data_source", sources),
                period=str(inst.get("last_updated") or inst.get("frequency") or "Market Reference")[:32],
                page_tab="markets",
                is_demo=False,
                plain_summary=plain_summary,
                key_facts=[f for f in key_facts if f],
                caveats=f"{MARKET_DISCLAIMER} {limitations}".strip(),
                content=" ".join(
                    part
                    for part in [
                        inst["name"],
                        inst["ticker"],
                        inst.get("category", ""),
                        price_content,
                        inst.get("macro_link", ""),
                        what_happening,
                        what_measures,
                        why_matters,
                        sources,
                    ]
                    if part
                ),
            )
        )
    return chunks


@lru_cache(maxsize=1)
def load_knowledge_chunks() -> List[KnowledgeChunk]:
    """Load all trusted Economic Pulse knowledge chunks into memory."""
    chunks: List[KnowledgeChunk] = []
    if KNOWLEDGE_BASE_PATH.exists():
        raw = json.loads(KNOWLEDGE_BASE_PATH.read_text(encoding="utf-8"))
        for item in raw.get("chunks", []):
            chunks.append(
                KnowledgeChunk(
                    id=item["id"],
                    title=item["title"],
                    category=item["category"],
                    section=item.get("section", item["category"]),
                    topic_tags=list(item.get("topic_tags", [])),
                    source=item.get("source", "Economic Pulse Research Desk"),
                    period=item.get("period", "Benchmark 2026"),
                    page_tab=item.get("page_tab", "home"),
                    is_demo=bool(item.get("is_demo", False)),
                    plain_summary=item.get("plain_summary", ""),
                    key_facts=list(item.get("key_facts", [])),
                    caveats=item.get("caveats", ""),
                    content=item.get("content", ""),
                )
            )
    chunks.extend(_build_market_store_chunks())
    return chunks
