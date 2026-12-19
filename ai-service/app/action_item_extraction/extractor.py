import re
from typing import List, Optional

from app.shared.schemas import ActionItemDto, QaSegmentInput
from app.shared.text_utils import split_sentences

ACTION_PATTERNS = [
    r"\baction item\b",
    r"\bneed(?:s)? to\b",
    r"\bwill\s+(?:prepare|send|create|update|review|schedule|fix|implement|deploy|share|draft|check|follow up|finish|complete)\b",
    r"\bshould\s+(?:prepare|send|create|update|review|schedule|fix|implement|deploy|share|draft|check|follow up|finish|complete)\b",
    r"\bassigned to\b",
    r"\btake care of\b",
    r"\bplease\s+(?:send|share|update|prepare|review|schedule|finalize)\b",
    r"\bby\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week|end of week|eow|\d{4}-\d{2}-\d{2})\b",
]

DATE_PATTERN = re.compile(
    r"\b(\d{4}-\d{2}-\d{2}|tomorrow|next week|end of week|eow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b",
    re.IGNORECASE,
)

PRIORITY_HIGH_PATTERN = re.compile(r"\b(urgent|asap|critical|immediately|high priority|blocker)\b", re.IGNORECASE)
PRIORITY_LOW_PATTERN = re.compile(r"\b(low priority|whenever|nice to have|eventually)\b", re.IGNORECASE)


def _find_timestamp(sentence: str, segments: List[QaSegmentInput]) -> Optional[float]:
    if not segments:
        return None
    snippet = sentence[:35].lower()
    for seg in segments:
        if snippet in seg.text.lower() or any(w in seg.text.lower() for w in sentence.lower().split()[:4] if len(w) > 4):
            return seg.start_seconds
    return None


def _extract_assignee(sentence: str) -> str:
    # Look for explicit speaker prefix "Alice: ..." or "<Name> will ..." or "assigned to <Name>"
    m_assign = re.search(r"\bassigned to\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)", sentence)
    if m_assign:
        return m_assign.group(1)

    m_will = re.match(r"^(?:[A-Za-z0-9_ ]+:\s*)?([A-Z][a-z]{2,20})\s+(?:will|needs to|should|is going to)\b", sentence.strip())
    if m_will:
        candidate = m_will.group(1)
        if candidate.lower() not in {"we", "they", "this", "that", "there", "someone", "team", "everyone", "please", "the"}:
            return candidate
    return "Unassigned"


def extract_action_items(transcript_text: str, segments: List[QaSegmentInput] = None) -> List[ActionItemDto]:
    segments = segments or []
    sentences = split_sentences(transcript_text)
    items: List[ActionItemDto] = []
    seen = set()

    for sent in sentences:
        if not any(re.search(p, sent, re.IGNORECASE) for p in ACTION_PATTERNS):
            continue
        norm = sent.strip()
        if norm in seen or len(norm) < 12:
            continue
        seen.add(norm)

        assignee = _extract_assignee(norm)
        date_match = DATE_PATTERN.search(norm)
        due_text = date_match.group(1) if date_match else None

        priority = "MEDIUM"
        if PRIORITY_HIGH_PATTERN.search(norm):
            priority = "HIGH"
        elif PRIORITY_LOW_PATTERN.search(norm):
            priority = "LOW"

        ts = _find_timestamp(norm, segments)
        items.append(
            ActionItemDto(
                description=norm,
                assignee=assignee,
                due_date_text=due_text,
                priority=priority,
                related_discussion=norm,
                timestamp_seconds=ts,
            )
        )
        if len(items) >= 15:
            break

    return items
