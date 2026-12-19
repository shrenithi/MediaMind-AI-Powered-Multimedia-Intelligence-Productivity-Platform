import re
from typing import List

from app.action_item_extraction.extractor import _find_timestamp, extract_action_items
from app.shared.llm_adapter import LlmAdapter
from app.shared.schemas import DecisionDto, MeetingAnalyzeRequest, MeetingAnalyzeResponse
from app.shared.text_utils import split_sentences
from app.topic_extraction.extractor import extract_keywords_and_topics

_llm = LlmAdapter()

DECISION_PATTERNS = [
    r"\bdecided\b",
    r"\bagreed\b",
    r"\bapproved\b",
    r"\bconfirmed\b",
    r"\bwe will go with\b",
    r"\bfinalized\b",
    r"\bresolved\b",
]

FOLLOWUP_PATTERNS = [
    r"\bfollow up\b",
    r"\bfollow-up\b",
    r"\bnext meeting\b",
    r"\bnext sync\b",
    r"\brevisit\b",
    r"\bpending\b",
    r"\bcircle back\b",
]


def analyze_meeting(req: MeetingAnalyzeRequest) -> MeetingAnalyzeResponse:
    action_items = extract_action_items(req.transcript_text, req.segments)

    if _llm.is_external_enabled():
        llm_data = _llm.chat_json(
            "Analyze this meeting transcript strictly from source text. "
            "Never invent participants, assignees, deadlines, or decisions.",
            f"Title: {req.title}\nTranscript:\n{req.transcript_text[:18000]}\n"
            "Return JSON with keys: participants (list[str]), agenda (list[str]), discussion_points (list[str]), "
            "decisions (list[{title, description, related_topic, timestamp_seconds}]), conclusions (list[str]), "
            "follow_ups (list[str]), unresolved_questions (list[str]).",
        )
        if llm_data and isinstance(llm_data.get("discussion_points"), list):
            decisions = [DecisionDto(**d) for d in llm_data.get("decisions", [])]
            return MeetingAnalyzeResponse(
                meeting_title=req.title,
                participants=llm_data.get("participants", []),
                agenda=llm_data.get("agenda", []),
                discussion_points=llm_data.get("discussion_points", []),
                decisions=decisions,
                conclusions=llm_data.get("conclusions", []),
                follow_ups=llm_data.get("follow_ups", []),
                unresolved_questions=llm_data.get("unresolved_questions", []),
                action_items=action_items,
            )

    sentences = split_sentences(req.transcript_text)
    _, topics = extract_keywords_and_topics(req.transcript_text, top_k=8)

    # Identify participants ONLY from explicit speaker labels or explicit intro phrases
    participants_set = set()
    for seg in req.segments:
        if seg.speaker_label and seg.speaker_label.strip():
            participants_set.add(seg.speaker_label.strip())
    for line in req.transcript_text.splitlines():
        m = re.match(r"^([A-Z][a-zA-Z0-9_ ]{1,30}):\s+", line.strip())
        if m:
            participants_set.add(m.group(1).strip())

    decisions: List[DecisionDto] = []
    for sent in sentences:
        if any(re.search(p, sent, re.IGNORECASE) for p in DECISION_PATTERNS):
            ts = _find_timestamp(sent, req.segments)
            title = sent[:75] + ("..." if len(sent) > 75 else "")
            decisions.append(
                DecisionDto(
                    title=title,
                    description=sent,
                    related_topic=topics[0] if topics else "Meeting Decision",
                    timestamp_seconds=ts,
                )
            )
            if len(decisions) >= 10:
                break

    follow_ups = [s for s in sentences if any(re.search(p, s, re.IGNORECASE) for p in FOLLOWUP_PATTERNS)][:8]
    unresolved_questions = [s for s in sentences if s.endswith("?")][:8]
    discussion_points = sentences[:min(8, len(sentences))]
    conclusions = sentences[-2:] if len(sentences) >= 2 else sentences

    return MeetingAnalyzeResponse(
        meeting_title=req.title,
        participants=sorted(participants_set),
        agenda=topics[:5] if topics else ["General Discussion"],
        discussion_points=discussion_points,
        decisions=decisions,
        conclusions=conclusions,
        follow_ups=follow_ups,
        unresolved_questions=unresolved_questions,
        action_items=action_items,
    )
