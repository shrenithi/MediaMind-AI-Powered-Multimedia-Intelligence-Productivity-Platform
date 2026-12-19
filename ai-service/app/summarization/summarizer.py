import re
from typing import List
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer

from app.shared.llm_adapter import LlmAdapter
from app.shared.schemas import SummarizeResponse
from app.shared.text_utils import split_sentences
from app.topic_extraction.extractor import (
    extract_definitions,
    extract_examples,
    extract_keywords_and_topics,
)

_llm = LlmAdapter()


def _rank_sentences(sentences: List[str], top_n: int) -> List[str]:
    if not sentences:
        return []
    if len(sentences) <= top_n:
        return sentences

    try:
        vec = TfidfVectorizer(stop_words="english")
        matrix = vec.fit_transform(sentences)
        scores = np.asarray(matrix.sum(axis=1)).ravel()
        # Slightly boost opening and closing sentences
        scores[0] *= 1.15
        scores[-1] *= 1.10
        top_indices = sorted(scores.argsort()[::-1][:top_n])
        return [sentences[i] for i in top_indices]
    except ValueError:
        return sentences[:top_n]


def generate_summary(title: str, transcript_text: str, summary_type: str = "DETAILED") -> SummarizeResponse:
    if _llm.is_external_enabled():
        llm_data = _llm.chat_json(
            "You are MediaMind's summarization engine. Summarize ONLY from the provided transcript. Never invent facts.",
            f"Summary type: {summary_type}\nTitle: {title}\nTranscript:\n{transcript_text[:18000]}\n"
            "Return JSON with keys: content_markdown (string), main_ideas (list[str]), key_decisions (list[str]), "
            "definitions (list[str]), examples (list[str]), conclusions (list[str]).",
        )
        if llm_data and isinstance(llm_data.get("content_markdown"), str):
            return SummarizeResponse(
                title=f"{title} — {summary_type.title()} Summary",
                summary_type=summary_type,
                content_markdown=llm_data["content_markdown"],
                main_ideas=llm_data.get("main_ideas", []),
                key_decisions=llm_data.get("key_decisions", []),
                definitions=llm_data.get("definitions", []),
                examples=llm_data.get("examples", []),
                conclusions=llm_data.get("conclusions", []),
            )

    sentences = split_sentences(transcript_text)
    if not sentences:
        return SummarizeResponse(
            title=f"{title} — {summary_type.title()} Summary",
            summary_type=summary_type,
            content_markdown="No transcript text was available to summarize.",
            main_ideas=[],
            key_decisions=[],
            definitions=[],
            examples=[],
            conclusions=[],
        )

    keywords, topics = extract_keywords_and_topics(transcript_text, top_k=8)
    definitions = extract_definitions(transcript_text, limit=5)
    examples = extract_examples(transcript_text, limit=4)

    decision_patterns = r"\b(decided|agreed|approved|confirmed|chose|resolved|concluded|will use|finalize)\b"
    key_decisions = [s for s in sentences if re.search(decision_patterns, s, re.IGNORECASE)][:5]

    conclusion_patterns = r"\b(in conclusion|therefore|overall|to summarize|finally|ultimately|takeaway|wrap up)\b"
    conclusions = [s for s in sentences if re.search(conclusion_patterns, s, re.IGNORECASE)][:4]
    if not conclusions and len(sentences) >= 2:
        conclusions = sentences[-2:]

    main_ideas = _rank_sentences(sentences, top_n=5)

    if summary_type == "SHORT":
        picked = _rank_sentences(sentences, top_n=3)
        md = f"## Overview\n\n{' '.join(picked)}"
    elif summary_type == "BULLET":
        picked = _rank_sentences(sentences, top_n=8)
        bullets = "\n".join(f"- {s}" for s in picked)
        md = f"## Key Takeaways\n\n{bullets}"
    elif summary_type == "EXECUTIVE":
        picked = _rank_sentences(sentences, top_n=5)
        md = (
            f"## Executive Brief: {title}\n\n"
            f"**Primary Focus:** {', '.join(topics[:4]) if topics else 'Recorded Discussion'}\n\n"
            f"### Core Summary\n{' '.join(picked[:3])}\n\n"
            + ("### Key Decisions\n" + "\n".join(f"- {d}" for d in key_decisions) + "\n\n" if key_decisions else "")
            + ("### Conclusions\n" + "\n".join(f"- {c}" for c in conclusions) if conclusions else "")
        )
    elif summary_type == "MEETING":
        picked = _rank_sentences(sentences, top_n=6)
        md = (
            f"## Meeting Summary: {title}\n\n"
            f"### Discussion Highlights\n" + "\n".join(f"- {s}" for s in picked) + "\n\n"
            + ("### Decisions Recorded\n" + "\n".join(f"- {d}" for d in key_decisions) + "\n\n" if key_decisions else "")
            + ("### Closing Remarks\n" + "\n".join(f"- {c}" for c in conclusions) if conclusions else "")
        )
    elif summary_type == "STUDY":
        picked = _rank_sentences(sentences, top_n=6)
        md = (
            f"## Study Guide: {title}\n\n"
            f"**Core Concepts:** {', '.join(keywords[:6])}\n\n"
            f"### Main Ideas\n" + "\n".join(f"- {s}" for s in picked) + "\n\n"
            + ("### Definitions\n" + "\n".join(f"- {d}" for d in definitions) + "\n\n" if definitions else "")
            + ("### Examples Mentioned\n" + "\n".join(f"- {e}" for e in examples) if examples else "")
        )
    else:  # DETAILED
        picked = _rank_sentences(sentences, top_n=min(10, max(4, len(sentences) // 3)))
        mid = max(1, len(picked) // 2)
        md = (
            f"## Detailed Summary: {title}\n\n"
            f"### Primary Themes\n{' '.join(picked[:mid])}\n\n"
            f"### Supporting Discussion\n{' '.join(picked[mid:])}\n\n"
            + ("### Key Definitions & Facts\n" + "\n".join(f"- {d}" for d in definitions) + "\n\n" if definitions else "")
            + ("### Conclusions\n" + "\n".join(f"- {c}" for c in conclusions) if conclusions else "")
        )

    return SummarizeResponse(
        title=f"{title} — {summary_type.title()} Summary",
        summary_type=summary_type,
        content_markdown=md.strip(),
        main_ideas=main_ideas,
        key_decisions=key_decisions,
        definitions=definitions,
        examples=examples,
        conclusions=conclusions,
    )
