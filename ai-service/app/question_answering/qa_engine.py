from typing import List
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.shared.llm_adapter import LlmAdapter
from app.shared.schemas import CitationDto, QaRequest, QaResponse
from app.shared.text_utils import format_timestamp, split_sentences

_llm = LlmAdapter()


def answer_question(req: QaRequest) -> QaResponse:
    question = (req.question or "").strip()
    if not question:
        return QaResponse(answer="Please enter a question.", grounded=False, citations=[])

    # Build retrieval units from timestamped segments if available, else sentences
    units = []
    if req.segments:
        for seg in req.segments:
            if seg.text.strip():
                units.append({
                    "segment_index": seg.segment_index,
                    "start_seconds": seg.start_seconds,
                    "end_seconds": seg.end_seconds,
                    "text": seg.text.strip(),
                })
    else:
        for idx, s in enumerate(split_sentences(req.transcript_text)):
            units.append({
                "segment_index": idx,
                "start_seconds": float(idx * 5),
                "end_seconds": float((idx + 1) * 5),
                "text": s,
            })

    if not units:
        return QaResponse(
            answer="This recording has no transcript content available to answer your question.",
            grounded=False,
            citations=[],
        )

    corpus = [u["text"] for u in units]
    try:
        vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        matrix = vec.fit_transform(corpus + [question])
        sims = cosine_similarity(matrix[-1], matrix[:-1]).ravel()
    except ValueError:
        q_words = set(question.lower().split())
        sims = np.array([
            len(q_words & set(u["text"].lower().split())) / max(1, len(q_words))
            for u in units
        ])

    ranked_indices = sims.argsort()[::-1]
    best_score = float(sims[ranked_indices[0]]) if len(ranked_indices) > 0 else 0.0

    # Broad summary/main-point questions should still retrieve top representative segments
    broad_intent = any(
        kw in question.lower()
        for kw in ["main concept", "important point", "summarize", "summary", "about", "overview", "topics", "simple language", "examples"]
    )

    if best_score < 0.06 and not broad_intent:
        return QaResponse(
            answer="I could not find information addressing that question in the selected recording's transcript.",
            grounded=False,
            citations=[],
        )

    if best_score < 0.06 and broad_intent:
        top_units = units[:min(4, len(units))]
    else:
        top_units = [units[i] for i in ranked_indices[:4] if sims[i] > 0.02]
        if not top_units:
            top_units = [units[ranked_indices[0]]]

    citations: List[CitationDto] = [
        CitationDto(
            segment_index=u["segment_index"],
            start_seconds=u["start_seconds"],
            end_seconds=u["end_seconds"],
            excerpt=u["text"],
        )
        for u in top_units
    ]

    if _llm.is_external_enabled():
        context_block = "\n".join(
            f"[{format_timestamp(c.start_seconds)}] {c.excerpt}" for c in citations
        )
        llm_data = _llm.chat_json(
            "Answer the user question strictly from the provided transcript excerpts. "
            "If the excerpts do not contain the answer, clearly say it is not in the source.",
            f"Question: {question}\n\nExcerpts:\n{context_block}\n\nReturn JSON: {{\"answer\": str, \"grounded\": bool}}",
        )
        if llm_data and isinstance(llm_data.get("answer"), str):
            return QaResponse(
                answer=llm_data["answer"],
                grounded=bool(llm_data.get("grounded", True)),
                citations=citations,
            )

    lines = [
        f"Based on the recording transcript, here is what was discussed regarding your question:\n"
    ]
    for c in citations:
        lines.append(f"- **[{format_timestamp(c.start_seconds)}]** {c.excerpt}")

    return QaResponse(
        answer="\n".join(lines),
        grounded=True,
        citations=citations,
    )
