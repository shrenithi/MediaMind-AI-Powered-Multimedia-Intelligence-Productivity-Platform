# MediaMind Feature Documentation

## 1. Authentication & Security
- Registration & login with BCrypt password hashing (`PasswordEncoder`).
- Stateless JWT access tokens (`15m` default) + persisted, rotating refresh tokens (`7d` default) stored in `refresh_tokens`.
- Automatic access-token refresh via Axios interceptors with session expiration handling.
- Forgot password & token-based password reset workflow.
- Profile management, avatar upload (`storage/avatars/user_{id}/`), change password, and persisted preferences (`theme`, `defaultSummaryType`, `autoExtractTasks`, `deadlineReminderHours`).
- Sliding-window rate limiting on sensitive auth endpoints (`/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`).
- Strict user-level isolation across every repository and controller (`findByIdAndUserId`).

## 2. Multimedia Upload & Asynchronous Processing
- Audio uploads: `MP3`, `WAV`, `M4A`, `OGG` (up to 250 MB).
- Video uploads: `MP4`, `MOV`, `WebM` with FFmpeg audio track extraction & duration probing.
- YouTube links: URL validation, oEmbed metadata lookup, permitted caption retrieval (`youtube-transcript-api`), and user-provided manual transcript fallback (plain text, SRT, WebVTT).
- Async job pipeline (`QUEUED` → `PROCESSING` → `COMPLETED` / `FAILED`) with progress tracking and retry support.

## 3. AI Intelligence & Learning Workspace
- **Transcript Viewer**: Timestamp jump links synced with audio/video playback, transcript search, segment highlighting, timestamped bookmarks, speaker renaming, copy, TXT & PDF export.
- **Summarization Engine**: 6 summary styles (`SHORT`, `DETAILED`, `BULLET`, `EXECUTIVE`, `MEETING`, `STUDY`), editable markdown, extracted main ideas, key decisions, definitions, examples, conclusions, and PDF export.
- **Smart Notes**: Topic-wise structured markdown notes, extracted keywords & definitions, editable personal notes, bookmarking, and PDF export.
- **AI Study Assistant**: Grounded RAG Q&A over transcript segments with clickable timestamp citations and explicit notice when answers are absent from the source.
- **Quiz Generator & Learning Progress**: Configurable difficulty (`EASY`, `MEDIUM`, `HARD`), question types (`MCQ`, `TRUE_FALSE`, `SHORT_ANSWER`, `MIXED`), interactive grading, explanations, weak-area detection, and Quiz Performance PDF report.
- **Flashcards**: Auto-generated cards with 3D flip animation and Easy / Hard / Mastered revision tracking.

## 4. Meeting Intelligence & Task Management
- **Meeting Minutes (MoM)**: Participants (strictly from explicit speaker labels), agenda, discussion points, decision log with timestamps, follow-ups, unresolved questions, and MoM PDF export.
- **Action Item Extraction**: Assignee (`Unassigned` when unspecified), priority, related discussion, timestamp, and one-click or automatic conversion to Tasks.
- **Smart Task & Deadline Manager**: List, Kanban board, and Calendar views; status & priority filtering; search; source-recording links; scheduled overdue detection and upcoming deadline reminders.

## 5. Global Search, Dashboard & Notifications
- **Dashboard**: Real-time database statistics, weekly activity bar chart, content type distribution pie chart, recent content/summaries/activity, and upcoming deadlines.
- **Global Search (`Ctrl+K`)**: Unified search across recording titles, transcript segments (with timestamp jump), summaries, notes, tasks, and decisions.
- **Notification Center**: Real-time unread count, notifications for processing completion/failure, upcoming deadlines, overdue tasks, and task completion.
