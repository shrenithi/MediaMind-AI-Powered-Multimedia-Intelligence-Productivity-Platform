from typing import List, Optional, Literal
from pydantic import BaseModel, Field


class TranscriptSegmentDto(BaseModel):
    segment_index: int
    start_seconds: float
    end_seconds: float
    text: str
    speaker_label: Optional[str] = None


class TranscribeFileRequest(BaseModel):
    file_path: str
    source_type: Literal["AUDIO", "VIDEO", "MEETING"] = "AUDIO"
    language: Optional[str] = None


class YouTubeTranscriptRequest(BaseModel):
    url: str
    fallback_transcript_text: Optional[str] = None


class TranscribeResponse(BaseModel):
    full_text: str
    detected_language: str
    duration_seconds: float
    word_count: int
    provider: str
    title_hint: Optional[str] = None
    thumbnail_url: Optional[str] = None
    video_id: Optional[str] = None
    segments: List[TranscriptSegmentDto]


class SummarizeRequest(BaseModel):
    title: str
    transcript_text: str
    summary_type: Literal["SHORT", "DETAILED", "BULLET", "EXECUTIVE", "MEETING", "STUDY"] = "DETAILED"


class SummarizeResponse(BaseModel):
    title: str
    summary_type: str
    content_markdown: str
    main_ideas: List[str]
    key_decisions: List[str]
    definitions: List[str]
    examples: List[str]
    conclusions: List[str]


class NotesRequest(BaseModel):
    title: str
    transcript_text: str


class NotesResponse(BaseModel):
    title: str
    content_markdown: str
    topics: List[str]
    keywords: List[str]
    definitions: List[str]


class QaSegmentInput(BaseModel):
    segment_index: int
    start_seconds: float
    end_seconds: float
    text: str
    speaker_label: Optional[str] = None


class QaRequest(BaseModel):
    question: str
    transcript_text: str
    segments: List[QaSegmentInput] = Field(default_factory=list)


class CitationDto(BaseModel):
    segment_index: int
    start_seconds: float
    end_seconds: float
    excerpt: str


class QaResponse(BaseModel):
    answer: str
    grounded: bool
    citations: List[CitationDto]


class QuizRequest(BaseModel):
    title: str
    transcript_text: str
    difficulty: Literal["EASY", "MEDIUM", "HARD"] = "MEDIUM"
    question_type: Literal["MCQ", "TRUE_FALSE", "SHORT_ANSWER", "MIXED"] = "MIXED"
    question_count: int = Field(default=5, ge=1, le=20)


class QuizQuestionDto(BaseModel):
    question_index: int
    question_type: Literal["MCQ", "TRUE_FALSE", "SHORT_ANSWER"]
    question_text: str
    options: List[str] = Field(default_factory=list)
    correct_answer: str
    explanation: str
    topic: str


class QuizResponse(BaseModel):
    title: str
    questions: List[QuizQuestionDto]


class FlashcardRequest(BaseModel):
    title: str
    transcript_text: str
    count: int = Field(default=8, ge=1, le=25)


class FlashcardDto(BaseModel):
    question: str
    answer: str
    topic: str


class FlashcardResponse(BaseModel):
    flashcards: List[FlashcardDto]


class MeetingAnalyzeRequest(BaseModel):
    title: str
    transcript_text: str
    segments: List[QaSegmentInput] = Field(default_factory=list)


class DecisionDto(BaseModel):
    title: str
    description: str
    related_topic: str
    timestamp_seconds: Optional[float] = None


class ActionItemDto(BaseModel):
    description: str
    assignee: str = "Unassigned"
    due_date_text: Optional[str] = None
    priority: Literal["LOW", "MEDIUM", "HIGH", "URGENT"] = "MEDIUM"
    related_discussion: Optional[str] = None
    timestamp_seconds: Optional[float] = None


class MeetingAnalyzeResponse(BaseModel):
    meeting_title: str
    participants: List[str]
    agenda: List[str]
    discussion_points: List[str]
    decisions: List[DecisionDto]
    conclusions: List[str]
    follow_ups: List[str]
    unresolved_questions: List[str]
    action_items: List[ActionItemDto]
