import re
from typing import List
from app.shared.llm_adapter import LlmAdapter
from app.shared.schemas import FlashcardDto, FlashcardRequest, FlashcardResponse
from app.shared.text_utils import split_sentences
from app.topic_extraction.extractor import extract_definitions, extract_keywords_and_topics

_llm = LlmAdapter()


def generate_flashcards(req: FlashcardRequest) -> FlashcardResponse:
    if _llm.is_external_enabled():
        llm_data = _llm.chat_json(
            "Generate study flashcards strictly from the transcript.",
            f"Title: {req.title}\nCount: {req.count}\nTranscript:\n{req.transcript_text[:16000]}\n"
            "Return JSON with key 'flashcards': list of {question, answer, topic}.",
        )
        if llm_data and isinstance(llm_data.get("flashcards"), list) and llm_data["flashcards"]:
            cards = [FlashcardDto(**c) for c in llm_data["flashcards"][: req.count]]
            return FlashcardResponse(flashcards=cards)

    keywords, topics = extract_keywords_and_topics(req.transcript_text, top_k=12)
    definitions = extract_definitions(req.transcript_text, limit=req.count)
    sentences = split_sentences(req.transcript_text)

    cards: List[FlashcardDto] = []
    used_answers = set()

    for idx, d in enumerate(definitions):
        m = re.match(r"^(.{3,60}?)\s+(?:is defined as|refers to|means|is a|are a|known as|stands for)\s+(.+)$", d, re.IGNORECASE)
        topic = topics[idx % len(topics)] if topics else "Key Definition"
        if m:
            term = m.group(1).strip(" ,:-")
            cards.append(FlashcardDto(question=f"What is {term}?", answer=d, topic=topic))
        else:
            cards.append(FlashcardDto(question=f"Explain the concept described in: {topic}", answer=d, topic=topic))
        used_answers.add(d)

    for idx, kw in enumerate(keywords):
        if len(cards) >= req.count:
            break
        match_sent = next((s for s in sentences if re.search(rf"\b{re.escape(kw)}\b", s, re.IGNORECASE) and s not in used_answers), None)
        if match_sent:
            used_answers.add(match_sent)
            topic = topics[idx % len(topics)] if topics else kw.title()
            cards.append(
                FlashcardDto(
                    question=f"How is '{kw}' explained or used in {req.title}?",
                    answer=match_sent,
                    topic=topic,
                )
            )

    return FlashcardResponse(flashcards=cards[: req.count])
