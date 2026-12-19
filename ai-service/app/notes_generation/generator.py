from typing import List
from app.shared.llm_adapter import LlmAdapter
from app.shared.schemas import NotesResponse
from app.shared.text_utils import split_sentences
from app.topic_extraction.extractor import (
    extract_definitions,
    extract_examples,
    extract_keywords_and_topics,
)

_llm = LlmAdapter()


def generate_notes(title: str, transcript_text: str) -> NotesResponse:
    if _llm.is_external_enabled():
        llm_data = _llm.chat_json(
            "You generate structured heading-based study/meeting notes strictly from the transcript.",
            f"Title: {title}\nTranscript:\n{transcript_text[:18000]}\n"
            "Return JSON with keys: content_markdown (string), topics (list[str]), keywords (list[str]), definitions (list[str]).",
        )
        if llm_data and isinstance(llm_data.get("content_markdown"), str):
            return NotesResponse(
                title=f"Notes: {title}",
                content_markdown=llm_data["content_markdown"],
                topics=llm_data.get("topics", []),
                keywords=llm_data.get("keywords", []),
                definitions=llm_data.get("definitions", []),
            )

    sentences = split_sentences(transcript_text)
    keywords, topics = extract_keywords_and_topics(transcript_text, top_k=10)
    definitions = extract_definitions(transcript_text, limit=6)
    examples = extract_examples(transcript_text, limit=5)

    sections: List[str] = [f"# {title}\n"]
    if keywords:
        sections.append(f"**Keywords:** {', '.join(f'`{k}`' for k in keywords)}\n")

    if not sentences:
        sections.append("No transcript content available.")
    else:
        # Group transcript sentences into topic-aligned sections
        num_sections = min(max(1, len(topics)), max(1, len(sentences) // 2), 4)
        chunk_size = max(1, (len(sentences) + num_sections - 1) // num_sections)
        for idx in range(num_sections):
            heading = topics[idx] if idx < len(topics) else f"Section {idx + 1}"
            group = sentences[idx * chunk_size : (idx + 1) * chunk_size]
            if not group:
                continue
            sections.append(f"## {idx + 1}. {heading}")
            for s in group[:6]:
                sections.append(f"- {s}")
            sections.append("")

        if definitions:
            sections.append("## Key Definitions & Concepts")
            for d in definitions:
                sections.append(f"- {d}")
            sections.append("")

        if examples:
            sections.append("## Examples Discussed")
            for ex in examples:
                sections.append(f"- {ex}")
            sections.append("")

        sections.append("## Conclusion")
        for s in sentences[-2:]:
            sections.append(f"- {s}")

    return NotesResponse(
        title=f"Notes: {title}",
        content_markdown="\n".join(sections).strip(),
        topics=topics,
        keywords=keywords,
        definitions=definitions,
    )
