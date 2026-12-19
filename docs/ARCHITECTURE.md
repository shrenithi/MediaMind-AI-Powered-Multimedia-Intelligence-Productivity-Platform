# MediaMind Architecture & Database Design

## 1. High-Level System Architecture

MediaMind is structured as three independent, decoupled application layers backed by MySQL 8+ and local/replaceable media storage:

```mermaid
flowchart LR
    U["Web / Mobile Browser"] --> FE["React + Vite + TypeScript\n(Tailwind CSS, React Query)"]
    FE -->|REST JSON + JWT Bearer| BE["Java 17+ / Spring Boot 3.4\n(Spring Security, JPA, Flyway, OpenPDF)"]
    BE -->|SQL / JDBC| DB[("MySQL 8+ Database")]
    BE -->|File I/O| ST[("Local / Replaceable Storage")]
    BE -->|Internal REST + X-Internal-API-Key| AI["Python 3.13 / FastAPI\n(faster-whisper, FFmpeg, scikit-learn)"]
    AI -->|Audio/Video Read| ST
```

## 2. Asynchronous Media Processing Pipeline

1. User uploads an audio/video/meeting file (or submits a YouTube URL) to Spring Boot (`POST /api/v1/contents/upload` or `/youtube`).
2. Spring Boot validates extension, MIME type, and file size, saves the file in `storage/uploads/user_{id}/`, persists `ContentSource` + `UploadedFile` + `ProcessingJob` (`QUEUED`), and returns `201 Created` immediately.
3. After transaction commit, `ContentProcessingService` executes asynchronously on `mediaProcessingExecutor`:
   - Calls Python `/api/internal/transcribe` (or `/api/internal/youtube-transcript`).
   - Python extracts/normalizes audio via FFmpeg to 16kHz mono WAV, splits long recordings into chunks, and runs `faster-whisper` with language detection & timestamps.
   - Persists `Transcript`, `Speaker`, and `TranscriptSegment` rows.
   - Generates default `Summary`, structured `Note`, `Meeting` minutes & `MeetingDecision` & `ActionItem` (auto-creating `TaskItem`s when enabled), and initial `Flashcard`s.
   - Marks job `COMPLETED` (100%) and creates a `PROCESSING_COMPLETED` notification.

## 3. Database Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users ||--|| user_profiles : has
    users ||--|| user_preferences : has
    users ||--o{ folders : owns
    users ||--o{ tags : owns
    users ||--o{ content_sources : owns
    users ||--o{ tasks : owns
    users ||--o{ notifications : receives

    folders ||--o{ content_sources : organizes
    content_sources ||--o| uploaded_files : stores
    content_sources ||--o{ processing_jobs : tracks
    content_sources ||--o| transcripts : produces
    content_sources ||--o{ summaries : has
    content_sources ||--o{ notes : has
    content_sources ||--o{ quizzes : generates
    content_sources ||--o{ flashcards : generates
    content_sources ||--o| meetings : analyzes
    content_sources ||--o{ ai_conversations : grounds

    transcripts ||--o{ transcript_segments : contains
    speakers ||--o{ transcript_segments : speaks
    quizzes ||--o{ questions : contains
    quizzes ||--o{ quiz_attempts : records
    meetings ||--o{ meeting_decisions : logs
    meetings ||--o{ action_items : extracts
    action_items ||--o| tasks : converts_to
    ai_conversations ||--o{ ai_messages : contains
```
