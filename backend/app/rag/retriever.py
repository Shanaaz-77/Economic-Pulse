"""Hybrid Lexical (BM25) + Vector (TF-IDF Word/Char Cosine) Retriever with Abstention Guardrails."""

from collections import Counter
from dataclasses import dataclass
from functools import lru_cache
import math
import re
from typing import Dict, List, Optional, Sequence, Tuple

from app.rag.corpus import KnowledgeChunk, load_knowledge_chunks

_STOPWORDS = frozenset({
    "a", "an", "and", "are", "as", "at", "be", "been", "between", "but", "by",
    "can", "could", "current", "currently", "describe", "did", "do", "does",
    "explain", "for", "from", "get", "give", "have", "hello", "help", "hey",
    "hi", "how", "i", "in", "into", "is", "it", "its", "know", "like", "me",
    "mean", "meaning", "more", "my", "need", "of", "on", "or", "our", "please",
    "present", "provide", "right", "show", "so", "some", "tell", "than", "that",
    "the", "their", "them", "then", "there", "these", "they", "this", "to",
    "today", "understand", "us", "use", "using", "want", "was", "we", "were",
    "what", "when", "where", "which", "who", "why", "will", "with", "work",
    "works", "would", "you", "your",
})

_CONCEPT_PREFIXES = (
    "what is ", "what's ", "define ", "definition of ", "meaning of ",
    "explain what ", "difference between ", "how does ", "why does ",
)

_OFF_TOPIC_TERMS = frozenset({
    "weather", "temperature", "rain", "forecasting weather", "cricket", "football",
    "soccer", "ipl", "movie", "movies", "song", "songs", "music", "recipe",
    "cook", "cooking", "biryani", "pizza", "python", "javascript", "java", "html",
    "css", "react code", "sort array", "algorithm", "joke", "poem", "horoscope",
    "zodiac", "bitcoin", "btc", "ethereum", "dogecoin", "crypto", "cryptocurrency",
    "nft", "solana", "tesla", "nvidia", "apple stock", "microsoft", "amazon stock",
    "mars", "moon", "alien", "cricket score", "celebrity",
})

_FOREIGN_COUNTRIES = frozenset({
    "china", "chinese", "usa", "us", "america", "american", "united states",
    "uk", "britain", "british", "england", "germany", "german", "france",
    "french", "japan", "japanese", "russia", "russian", "brazil", "canada",
    "australia", "pakistan", "bangladesh", "sri lanka", "europe", "eurozone",
    "tokyo", "london", "paris", "beijing", "new york",
})

_INDIA_CONTEXT_TERMS = frozenset({
    "india", "indian", "rupee", "inr", "rbi", "mospi", "nifty", "sensex",
    "economic pulse", "bharat", "sebi", "state", "states", "fed", "affect",
    "impact", "spillover", "import", "export", "crude",
})

_DOMAIN_SYNONYMS: Dict[str, Tuple[str, ...]] = {
    "gdp": ("gross domestic product", "real gdp", "nominal gdp", "economic growth", "output"),
    "inflation": ("cpi", "wpi", "prices", "cost of living", "disinflation"),
    "cpi": ("inflation", "consumer price index", "retail prices"),
    "wpi": ("inflation", "wholesale price index", "producer prices"),
    "unemployment": ("jobs", "jobless", "employment", "labour", "labor", "plfs", "lfpr"),
    "jobs": ("unemployment", "employment", "labour", "plfs", "lfpr"),
    "trade": ("exports", "imports", "current account", "cad", "balance of payments"),
    "exports": ("trade", "services exports", "merchandise exports"),
    "imports": ("trade", "crude oil", "merchandise imports"),
    "repo": ("policy repo rate", "interest rate", "rbi", "monetary policy"),
    "interest": ("policy repo rate", "lending rate", "monetary policy", "gsec"),
    "rupee": ("usd inr", "exchange rate", "fx", "currency"),
    "dollar": ("usd inr", "exchange rate", "forex reserves"),
    "regional": ("state", "states", "gsdp", "per capita", "atlas"),
    "state": ("regional", "gsdp", "per capita", "atlas"),
    "states": ("regional", "gsdp", "per capita", "atlas"),
    "forecast": ("forecasts", "forecasting", "prediction", "outlook", "horizon", "fan chart"),
    "forecasts": ("forecast", "forecasting", "prediction", "outlook", "horizon"),
    "scenario": ("scenarios", "what if", "stress test", "simulator", "shock"),
    "scenarios": ("scenario", "what if", "stress test", "simulator"),
    "dashboard": ("platform", "features", "navigation", "modules", "use economic pulse"),
    "features": ("dashboard", "platform", "modules", "navigation", "guide"),
    "shap": ("explainable ai", "lime", "xai", "feature attribution"),
    "lime": ("explainable ai", "shap", "xai"),
    "claim": ("evidence room", "fact check", "misleading"),
    "fiscal": ("fiscal deficit", "government debt", "capex", "budget"),
    "deficit": ("fiscal deficit", "current account deficit", "twin deficits"),
}

_MULTILINGUAL_TERM_MAP: Dict[str, str] = {
    # Hindi (Devanagari) & Hinglish
    "भारत": "india",
    "भारतीय": "india indian",
    "bharat": "india",
    "hindustan": "india",
    "जीडीपी": "gdp",
    "सकल घरेलू उत्पाद": "gdp gross domestic product",
    "मुद्रास्फीति": "inflation cpi",
    "महंगाई": "inflation cpi prices",
    "mehangai": "inflation cpi prices",
    "mahangai": "inflation cpi prices",
    "mudrasfiti": "inflation cpi",
    "सीपीआई": "cpi inflation",
    "डब्ल्यूपीआई": "wpi inflation",
    "बेरोजगारी": "unemployment jobs plfs",
    "रोजगार": "employment jobs plfs",
    "berozgari": "unemployment jobs plfs",
    "rozgar": "employment jobs plfs",
    "नौकरी": "jobs employment",
    "naukri": "jobs employment",
    "रेपो": "repo rate rbi",
    "ब्याज": "interest rate repo",
    "byaj": "interest rate repo",
    "व्यापार": "trade exports imports",
    "निर्यात": "exports trade",
    "आयात": "imports trade",
    "vyapar": "trade exports imports",
    "niryat": "exports trade",
    "aayat": "imports trade",
    "रुपया": "rupee usd inr exchange rate",
    "रुपये": "rupee usd inr exchange rate",
    "rupaya": "rupee usd inr exchange rate",
    "डॉलर": "dollar usd inr",
    "अर्थव्यवस्था": "economy india gdp",
    "arthvyavastha": "economy india gdp",
    "अर्थशास्त्र": "economy",
    "राज्य": "state regional gsdp",
    "राज्यों": "states regional gsdp",
    "rajya": "state regional gsdp",
    "महाराष्ट्र": "maharashtra",
    "तमिलनाडु": "tamil nadu",
    "कर्नाटक": "karnataka",
    "तेलंगाना": "telangana",
    "आंध्र प्रदेश": "andhra pradesh",
    "उत्तर प्रदेश": "uttar pradesh",
    "गुजरात": "gujarat",
    "पूर्वानुमान": "forecast forecasts",
    "परिदृश्य": "scenario scenarios",
    "कच्चे तेल": "crude oil",
    "कच्चा तेल": "crude oil",
    "tel": "crude oil",
    "डैशबोर्ड": "dashboard features",
    "उपयोग": "use dashboard features",
    "तुलना": "compare comparison",
    "अंतर": "difference between",
    "क्या है": "what is",
    "कैसे": "how",
    "क्यों": "why",
    "kya hai": "what is",
    "kaise": "how",
    "kyon": "why",
    "kyu": "why",
    "batao": "explain",
    "samjhao": "explain",
    "kitni": "current",
    "kitna": "current",
    "aur": "and",
    # Telugu & Tenglish
    "భారతదేశం": "india",
    "భారత్": "india",
    "భారత": "india",
    "bharatadesam": "india",
    "జీడీపీ": "gdp",
    "ద్రవ్యోల్బణం": "inflation cpi",
    "ధరలు": "inflation cpi prices",
    "dravyolbanam": "inflation cpi",
    "dharalu": "inflation cpi prices",
    "నిరుద్యోగం": "unemployment jobs plfs",
    "ఉద్యోగాలు": "employment jobs plfs",
    "nirudyogam": "unemployment jobs plfs",
    "udyogalu": "employment jobs plfs",
    "రెపో": "repo rate rbi",
    "వడ్డీ": "interest rate repo",
    "vaddi": "interest rate repo",
    "వాణిజ్యం": "trade exports imports",
    "వ్యాపారం": "trade exports imports",
    "ఎగుమతులు": "exports trade",
    "దిగుమతులు": "imports trade",
    "egumathulu": "exports trade",
    "digumathulu": "imports trade",
    "ఎగుమతి": "exports trade",
    "దిగుమతి": "imports trade",
    "egumathi": "exports trade",
    "digumathi": "imports trade",
    "రూపాయి": "rupee usd inr exchange rate",
    "డాలర్": "dollar usd inr",
    "ఆర్థిక వ్యవస్థ": "economy india gdp",
    "ఆర్థిక": "economy",
    "arthika": "economy",
    "రాష్ట్రం": "state regional gsdp",
    "రాష్ట్రాలు": "states regional gsdp",
    "rashtram": "state regional gsdp",
    "మహారాష్ట్ర": "maharashtra",
    "తమిళనాడు": "tamil nadu",
    "కర్ణాటక": "karnataka",
    "తెలంగాణ": "telangana",
    "ఆంధ్రప్రదేశ్": "andhra pradesh",
    "అంచనాలు": "forecast forecasts",
    "అంచనా": "forecast",
    "anchana": "forecast",
    "దృశ్యాలు": "scenario scenarios",
    "ముడి చమురు": "crude oil",
    "చమురు": "crude oil",
    "డ్యాష్‌బోర్డ్": "dashboard features",
    "డ్యాష్బోర్డ్": "dashboard features",
    "వినియోగం": "use dashboard",
    "పోలిక": "compare comparison",
    "పోల్చండి": "compare",
    "తేడా": "difference between",
    "ఏమిటి": "what is",
    "అంటే ఏమిటి": "what is",
    "ante enti": "what is",
    "enti": "what is",
    "ఎలా": "how",
    "ela": "how",
    "ఎందుకు": "why",
    "enduku": "why",
    "ఎంత": "current",
    "entha": "current",
    "వివరించండి": "explain",
    "cheppandi": "explain",
    "మరియు": "and",
}


def normalize_multilingual_query(query: str) -> str:
    """Append English retrieval equivalents for Hindi, Hinglish, Telugu, and Tenglish terms."""
    q_lower = query.strip().lower()
    extra_terms: List[str] = []
    for src, target in _MULTILINGUAL_TERM_MAP.items():
        if src in q_lower:
            extra_terms.append(target)
    if not extra_terms:
        return query
    return f"{query} {' '.join(extra_terms)}"


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def _content_tokens(text: str) -> List[str]:
    return [t for t in _tokenize(text) if t not in _STOPWORDS and len(t) > 1]


def _bigrams(tokens: Sequence[str]) -> List[str]:
    return [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]


def _char_ngrams(text: str, n: int = 4) -> List[str]:
    cleaned = re.sub(r"[^a-z0-9 ]+", " ", text.lower())
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    grams: List[str] = []
    for word in cleaned.split():
        if len(word) < n:
            grams.append(word)
        else:
            for i in range(len(word) - n + 1):
                grams.append(word[i : i + n])
    return grams


@dataclass(frozen=True)
class RetrievedChunk:
    chunk: KnowledgeChunk
    score: float
    bm25_score: float
    vector_score: float
    overlap_ratio: float


@dataclass(frozen=True)
class RetrievalResult:
    chunks: List[RetrievedChunk]
    intent: str
    abstained: bool
    abstain_reason: str = ""


class HybridRagIndex:
    """In-memory BM25 + TF-IDF Cosine Hybrid Vector Index over trusted Economic Pulse chunks."""

    def __init__(self, chunks: List[KnowledgeChunk]) -> None:
        self.chunks = chunks
        self.n_docs = len(chunks)

        # Lexical BM25 structures
        self.doc_tokens: List[List[str]] = []
        self.title_tokens: List[List[str]] = []
        self.tag_tokens: List[List[str]] = []
        self.doc_freqs: Counter[str] = Counter()
        self.doc_lengths: List[int] = []

        # Vector TF-IDF structures (word unigrams + bigrams + char 4-grams)
        self.vec_df: Counter[str] = Counter()
        self.doc_raw_vecs: List[Counter[str]] = []

        for ch in chunks:
            full_text = f"{ch.title} {ch.section} {ch.category} {' '.join(ch.topic_tags)} {ch.plain_summary} {ch.content}"
            toks = _content_tokens(full_text)
            t_toks = _content_tokens(ch.title)
            tag_toks = _content_tokens(" ".join(ch.topic_tags))

            self.doc_tokens.append(toks)
            self.title_tokens.append(t_toks)
            self.tag_tokens.append(tag_toks)
            self.doc_lengths.append(max(len(toks), 1))
            for tok in set(toks):
                self.doc_freqs[tok] += 1

            vec_terms = toks + _bigrams(toks) + _char_ngrams(f"{ch.title} {' '.join(ch.topic_tags)} {ch.plain_summary}")
            vc = Counter(vec_terms)
            self.doc_raw_vecs.append(vc)
            for term in vc:
                self.vec_df[term] += 1

        self.avg_dl = sum(self.doc_lengths) / max(self.n_docs, 1)

        # Precompute L2-normalized TF-IDF document vectors
        self.doc_vectors: List[Dict[str, float]] = []
        self.doc_idf: Dict[str, float] = {}
        for term, df in self.vec_df.items():
            self.doc_idf[term] = math.log((self.n_docs + 1.0) / (df + 1.0)) + 1.0

        for vc in self.doc_raw_vecs:
            weighted: Dict[str, float] = {}
            sq_sum = 0.0
            for term, tf in vc.items():
                w = (1.0 + math.log(tf)) * self.doc_idf[term]
                weighted[term] = w
                sq_sum += w * w
            norm = math.sqrt(sq_sum) or 1.0
            self.doc_vectors.append({k: v / norm for k, v in weighted.items()})

    def _bm25_idf(self, term: str) -> float:
        df = self.doc_freqs.get(term, 0)
        return math.log((self.n_docs - df + 0.5) / (df + 0.5) + 1.0)

    def _classify_intent(self, query_lower: str) -> str:
        if any(w in query_lower for w in ("how to use", "how do i", "features", "dashboard", "navigation", "guide", "tabs", "modules")):
            return "platform_guide"
        if any(w in query_lower for w in ("scenario", "what if", "stress test", "shock")):
            return "scenario"
        if any(w in query_lower for w in ("forecast", "predict", "projection", "outlook", "2027", "2028")):
            return "forecast"
        if any(w in query_lower for w in ("state", "states", "regional", "gsdp", "atlas", "maharashtra", "tamil nadu", "karnataka", "gujarat", "kerala", "bihar", "uttar pradesh")):
            return "regional"
        if any(w in query_lower for w in ("nifty", "sensex", "bank nifty", "g-sec", "bond yield", "gold", "brent")):
            return "market"
        asks_current_india = any(
            w in query_lower for w in ("india's", "india ", " in india", "current ", "currently", "right now", "today")
        )
        if not asks_current_india and any(
            query_lower.startswith(p) or f" {p}" in query_lower for p in _CONCEPT_PREFIXES
        ):
            return "conceptual"
        if any(w in query_lower for w in ("define ", "definition of ", "meaning of ", "difference between ")):
            return "conceptual"
        return "indicator"

    def _is_explicitly_out_of_scope(self, query_lower: str, base_tokens: List[str]) -> Optional[str]:
        tok_set = set(base_tokens)
        # Check off-topic domain terms (weather, sports, crypto, unrelated code, etc.)
        for term in _OFF_TOPIC_TERMS:
            if " " in term:
                if term in query_lower:
                    return f"Question asks about '{term}', which is outside Economic Pulse's macroeconomic and financial scope."
            elif term in tok_set:
                return f"Question asks about '{term}', which is outside Economic Pulse's macroeconomic and financial scope."

        # Check foreign country focus without Indian macro context
        foreign_hits = []
        for country in _FOREIGN_COUNTRIES:
            if " " in country:
                if country in query_lower:
                    foreign_hits.append(country)
            elif country in tok_set:
                foreign_hits.append(country)

        if foreign_hits:
            has_india_bridge = any(
                (t in query_lower if " " in t else t in tok_set) for t in _INDIA_CONTEXT_TERMS
            )
            # Even with words like 'fed' or 'dollar', check if query literally asks for foreign GDP/inflation/weather
            foreign_domestic_asks = (
                f"{foreign_hits[0]} gdp",
                f"{foreign_hits[0]}'s gdp",
                f"gdp of {foreign_hits[0]}",
                f"{foreign_hits[0]} inflation",
                f"{foreign_hits[0]}'s inflation",
                f"inflation in {foreign_hits[0]}",
                f"{foreign_hits[0]} unemployment",
                f"{foreign_hits[0]} economy",
                f"{foreign_hits[0]}'s economy",
            )
            if any(pat in query_lower for pat in foreign_domestic_asks) or not has_india_bridge:
                return "Economic Pulse focuses specifically on India's economy, Indian states, and Indian market benchmarks rather than foreign domestic statistics."

        # Check far-future dates beyond 2028
        for yr in re.findall(r"\b(20[3-9]\d|2[1-9]\d\d)\b", query_lower):
            return f"Economic Pulse forecasts currently extend through 2028 Q2 and do not cover {yr}."

        return None

    def _expand_query_tokens(self, base_tokens: List[str]) -> Tuple[List[str], List[str]]:
        expanded: List[str] = []
        for tok in base_tokens:
            if tok in _DOMAIN_SYNONYMS:
                for syn in _DOMAIN_SYNONYMS[tok]:
                    expanded.extend(_content_tokens(syn))
        return base_tokens, [t for t in expanded if t not in base_tokens]

    def retrieve(self, query: str, top_k: int = 5) -> RetrievalResult:
        normalized_query = normalize_multilingual_query(query)
        query_lower = normalized_query.strip().lower()
        base_tokens = _content_tokens(query_lower)
        intent = self._classify_intent(query_lower)

        if not base_tokens:
            return RetrievalResult(
                chunks=[],
                intent=intent,
                abstained=True,
                abstain_reason="Please enter a specific question about India's economy, indicators, trade, forecasts, scenarios, or Economic Pulse features.",
            )

        oos_reason = self._is_explicitly_out_of_scope(query_lower, base_tokens)
        if oos_reason:
            return RetrievalResult(
                chunks=[],
                intent=intent,
                abstained=True,
                abstain_reason=oos_reason,
            )

        primary_tokens, synonym_tokens = self._expand_query_tokens(base_tokens)
        all_query_tokens = primary_tokens + synonym_tokens

        # Build query TF-IDF vector
        q_terms = primary_tokens + _bigrams(primary_tokens) + _char_ngrams(query_lower) + synonym_tokens
        q_counts = Counter(q_terms)
        q_vec: Dict[str, float] = {}
        q_sq = 0.0
        for term, tf in q_counts.items():
            idf = self.doc_idf.get(term)
            if idf is None:
                continue
            weight_mult = 1.0 if term in primary_tokens or "_" in term else 0.45
            w = (1.0 + math.log(tf)) * idf * weight_mult
            q_vec[term] = w
            q_sq += w * w
        q_norm = math.sqrt(q_sq) or 1.0
        q_vec = {k: v / q_norm for k, v in q_vec.items()}

        scored: List[RetrievedChunk] = []
        k1 = 1.5
        b = 0.75

        for idx, chunk in enumerate(self.chunks):
            d_toks = self.doc_tokens[idx]
            dl = self.doc_lengths[idx]
            d_tf = Counter(d_toks)
            t_set = set(self.title_tokens[idx])
            tag_set = set(self.tag_tokens[idx])

            # 1. Field-weighted BM25
            bm25 = 0.0
            for q_tok in primary_tokens:
                tf = d_tf.get(q_tok, 0)
                if tf > 0:
                    idf = self._bm25_idf(q_tok)
                    denom = tf + k1 * (1.0 - b + b * (dl / self.avg_dl))
                    bm25 += idf * ((tf * (k1 + 1.0)) / denom)
                if q_tok in t_set:
                    bm25 += 2.2
                if q_tok in tag_set:
                    bm25 += 1.4

            for s_tok in synonym_tokens:
                tf = d_tf.get(s_tok, 0)
                if tf > 0:
                    idf = self._bm25_idf(s_tok)
                    denom = tf + k1 * (1.0 - b + b * (dl / self.avg_dl))
                    bm25 += 0.35 * idf * ((tf * (k1 + 1.0)) / denom)

            # 2. Vector Cosine Similarity (Word + Bigram + Char 4-gram TF-IDF)
            d_vec = self.doc_vectors[idx]
            vec_sim = 0.0
            for term, q_val in q_vec.items():
                if term in d_vec:
                    vec_sim += q_val * d_vec[term]

            # 3. Intent & Metadata Alignment Boost
            intent_boost = 0.0
            if intent == "conceptual" and chunk.category.startswith("Economic Concepts"):
                intent_boost += 0.24
            elif intent == "platform_guide" and chunk.category == "Platform Guide":
                intent_boost += 0.34
            elif intent == "scenario" and chunk.category == "Scenario Laboratory":
                intent_boost += 0.22
            elif intent == "forecast" and chunk.category == "Forecasting Observatory":
                intent_boost += 0.22
            elif intent == "regional" and chunk.category == "Regional Comparisons":
                intent_boost += 0.20
            elif intent == "market" and chunk.category == "Financial Markets":
                intent_boost += 0.20

            # Boost driver/reason chunks for "why" / "growing" / "drivers" questions
            asks_why = any(w in query_lower for w in ("why ", "reason", "reasons", "driver", "drivers", "growing", "cause", "causes", "factor"))
            if asks_why and ("drivers" in chunk.id or "Deep Analysis" in chunk.section):
                intent_boost += 0.30

            # Boost exact title phrase/multi-word title match (e.g., "real gdp and nominal gdp", "cpi vs wpi")
            title_hits = sum(1 for qt in set(primary_tokens) if qt in t_set)
            if len(set(primary_tokens)) >= 2 and title_hits >= 2:
                intent_boost += 0.14 * (title_hits / len(set(primary_tokens)))
            if "difference between" in query_lower and ("vs" in t_set or "difference" in t_set):
                intent_boost += 0.18

            # Measure strict primary token overlap (with simple stem/prefix fallback)
            doc_vocab = set(d_toks) | t_set | tag_set
            matched_primary = 0
            for q_tok in set(primary_tokens):
                if q_tok in doc_vocab or any(dv.startswith(q_tok[:5]) for dv in doc_vocab if len(q_tok) >= 5):
                    matched_primary += 1
            overlap_ratio = matched_primary / max(len(set(primary_tokens)), 1)

            # Normalize BM25 smoothly and blend with cosine + intent
            bm25_norm = bm25 / (bm25 + 6.0) if bm25 > 0 else 0.0
            combined = 0.55 * bm25_norm + 0.45 * vec_sim + intent_boost

            if combined > 0.15 and overlap_ratio > 0:
                scored.append(
                    RetrievedChunk(
                        chunk=chunk,
                        score=round(combined, 4),
                        bm25_score=round(bm25_norm, 4),
                        vector_score=round(vec_sim, 4),
                        overlap_ratio=round(overlap_ratio, 4),
                    )
                )

        scored.sort(key=lambda item: item.score, reverse=True)

        if not scored:
            return RetrievalResult(
                chunks=[],
                intent=intent,
                abstained=True,
                abstain_reason="No matching evidence was found in Economic Pulse's trusted datasets and guides.",
            )

        best = scored[0]
        # Abstention confidence gate: must achieve meaningful relevance and substantive overlap
        if best.score < 0.24 or (best.overlap_ratio < 0.34 and best.bm25_score < 0.22):
            return RetrievalResult(
                chunks=[],
                intent=intent,
                abstained=True,
                abstain_reason="The available Economic Pulse documents do not contain reliable evidence to answer this specific question.",
            )

        # Deduplicate and prune weak/off-topic secondary chunks
        selected: List[RetrievedChunk] = []
        seen_ids = set()
        for item in scored:
            if item.chunk.id in seen_ids:
                continue
            if len(selected) >= 1:
                if item.score < max(0.24, best.score * 0.68):
                    continue
                if item.overlap_ratio < 0.35 and item.bm25_score < 0.25:
                    continue
            selected.append(item)
            seen_ids.add(item.chunk.id)
            if len(selected) >= min(top_k, 3):
                break

        return RetrievalResult(chunks=selected, intent=intent, abstained=False)


@lru_cache(maxsize=1)
def get_rag_index() -> HybridRagIndex:
    chunks = load_knowledge_chunks()
    return HybridRagIndex(chunks)
