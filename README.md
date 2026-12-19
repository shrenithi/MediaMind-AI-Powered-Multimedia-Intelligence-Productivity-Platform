# MediaMind

**Turn Every Recording Into Knowledge and Action.**

![Java](https://img.shields.io/badge/Java-17%2B-orange?style=flat-square)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.4.3-6DB33F?style=flat-square)
![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square)
![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=flat-square)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square)
![MySQL](https://img.shields.io/badge/MySQL-8%2B-4479A1?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-indigo?style=flat-square)

---

## 1. Project Overview

**MediaMind** is a full-stack AI-powered multimedia content intelligence and action management platform. It transforms audio recordings, video files, team meetings, and YouTube videos into timestamped transcripts, multi-format summaries, structured study notes, grounded Q&A chats, interactive quizzes, flashcards, meeting minutes, decision logs, action items, and tracked tasks with deadline reminders.

It is designed for college students, software engineers, project teams, researchers, educators, and business organizations who want a unified workspace bridging **knowledge extraction** and **execution**.

---

## 2. Problem Statement

Valuable insights, technical explanations, decisions, and commitments are routinely trapped inside long lecture recordings, video tutorials, and online meetings. Reviewing raw recordings manually is time-consuming, existing note tools rarely connect insights to trackable tasks and deadlines, and learning from long-form media lacks active recall tools like grounded Q&A, quizzes, and flashcards.

---

## 3. Proposed Solution

MediaMind solves this with a decoupled three-tier architecture:
1. **React + TypeScript Workspace** delivering a clean, responsive SaaS interface with light/dark mode, real-time processing status, synchronized media-transcript navigation, study tools, Kanban/Calendar task views, and `Ctrl+K` global search.
2. **Spring Boot Main Application Backend** owning authentication (JWT + rotating refresh tokens), strict per-user authorization, Flyway-managed relational persistence in MySQL 8+, asynchronous background job orchestration, scheduled deadline alerts, and OpenPDF/TXT report exports.
3. **Python FastAPI AI & Multimedia Service** handling FFmpeg media normalization, `faster-whisper` speech-to-text transcription, permitted YouTube caption retrieval, TF-IDF grounded RAG Q&A, summarization, structured note synthesis, quiz/flashcard generation, and meeting/action-item extraction — working completely locally with open-source components and an optional OpenAI-compatible LLM adapter.

---

## 4. Key Features

| Module | Capabilities |
|---|---|
| **Authentication & Security** | Registration, login, logout, BCrypt password hashing, JWT access + rotating DB-backed refresh tokens, forgot/reset password, profile & avatar upload, preferences, rate limiting |
| **Multimedia Ingestion** | Drag-and-drop upload (`MP3`, `WAV`, `M4A`, `OGG`, `MP4`, `MOV`, `WebM`), YouTube URL caption retrieval + manual SRT/VTT/plain-text fallback, async job tracking & retry |
| **AI Transcription Engine** | `faster-whisper` speech-to-text, language detection, chunked long-recording processing, timestamp jump synced to audio/video playback, segment highlighting, bookmarks, speaker renaming |
| **Summarization & Smart Notes** | 6 summary styles (`SHORT`, `DETAILED`, `BULLET`, `EXECUTIVE`, `MEETING`, `STUDY`), topic-wise markdown notes, keywords, definitions, personal notes, editing & bookmarking |
| **AI Study Assistant** | Grounded RAG Q&A with clickable timestamp citations, configurable Quiz Generator (`MCQ`, `TRUE_FALSE`, `SHORT_ANSWER`, `MIXED`), 3D flip Flashcards (`Easy`/`Hard` ratings), progress tracking |
| **Meeting Intelligence** | Minutes of Meeting (MoM), explicit speaker participant tracking, Decision Log with timestamps, follow-ups, unresolved questions, action item extraction |
| **Smart Task & Deadline Manager** | Auto or one-click task creation from action items, manual tasks, List / Kanban / Calendar views, priority & status filters, overdue & 24h upcoming deadline notifications |
| **Search, Analytics & Exports** | Global `Ctrl+K` search across titles, transcripts, summaries, notes, tasks, and decisions; Recharts analytics dashboard; PDF & TXT exports |

---

## 5. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS, TanStack React Query, Axios, React Router v7, Recharts, Lucide React, Vitest, Testing Library |
| **Backend** | Java 17+, Spring Boot 3.4.3, Spring Security, JJWT 0.12.6, Spring Data JPA, Hibernate 6, Flyway, Bean Validation, OpenPDF 2.0.3, SpringDoc OpenAPI 2.8.5 |
| **AI & Media Service** | Python 3.11+, FastAPI, Uvicorn, `faster-whisper`, FFmpeg (`imageio-ffmpeg` fallback), `youtube-transcript-api`, `scikit-learn`, `numpy`, `httpx`, `pytest` |
| **Database & DevOps** | MySQL 8+ (27 normalized tables via Flyway), Docker, Docker Compose, Nginx |

---

## 6. System Architecture

```mermaid
flowchart LR
    U["Web / Mobile Browser"] --> FE["React + Vite + TypeScript\n(Tailwind CSS, React Query)"]
    FE -->|REST JSON + JWT Bearer| BE["Java 17+ / Spring Boot 3.4\n(Spring Security, JPA, Flyway, OpenPDF)"]
    BE -->|SQL / JDBC| DB[("MySQL 8+ Database\n(27 Flyway Tables)")]
    BE -->|Media & Avatar I/O| ST[("Local / Replaceable Storage")]
    BE -->|Internal REST + X-Internal-API-Key| AI["Python FastAPI AI Service\n(faster-whisper, FFmpeg, scikit-learn)"]
    AI -->|Audio / Video Read| ST
```

Detailed architecture and ER diagrams are available in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## 7. Project Folder Structure

```text
MediaMind/
├── frontend/                   # React + Vite + TypeScript SaaS UI
│   ├── src/
│   │   ├── components/         # ProtectedRoute, UI primitives, Content detail tabs
│   │   ├── context/            # AuthContext, ThemeContext
│   │   ├── layouts/            # Collapsible sidebar, header, global search, notifications
│   │   ├── pages/              # Dashboard, Upload, Library, Detail, Study, Meetings, Tasks, Settings
│   │   ├── services/           # Axios client with JWT refresh + typed API modules
│   │   ├── types/              # TypeScript domain models
│   │   └── test/               # Vitest component & validation tests
│   ├── Dockerfile
│   └── package.json
├── backend/                    # Java 17+ / Spring Boot 3.4 Main API
│   ├── src/main/java/com/mediamind/
│   │   ├── config/             # Security, CORS, Async, OpenAPI, RestClient config
│   │   ├── controller/         # REST endpoints
│   │   ├── dto/                # Validated request/response DTOs
│   │   ├── entity/             # JPA entities & enums
│   │   ├── exception/          # Centralized GlobalExceptionHandler
│   │   ├── integration/        # StorageService abstraction & AiServiceClient
│   │   ├── repository/         # User-isolated Spring Data JPA repositories
│   │   ├── scheduler/          # Scheduled deadline & overdue notifications
│   │   ├── security/           # JWT service, auth filter, rate-limit filter
│   │   └── service/            # Business logic & PDF export engine
│   ├── src/main/resources/
│   │   ├── db/migration/       # Flyway V1__init_schema.sql
│   │   └── application.yml
│   ├── src/test/java/          # Unit & MockMvc integration tests
│   ├── Dockerfile
│   └── pom.xml
├── ai-service/                 # Python FastAPI Multimedia & AI Processing Service
│   ├── app/
│   │   ├── action_item_extraction/
│   │   ├── audio_processing/
│   │   ├── config/
│   │   ├── flashcard_generation/
│   │   ├── meeting_analysis/
│   │   ├── notes_generation/
│   │   ├── question_answering/
│   │   ├── quiz_generation/
│   │   ├── shared/
│   │   ├── summarization/
│   │   ├── topic_extraction/
│   │   ├── transcription/
│   │   └── video_processing/
│   ├── tests/
│   ├── Dockerfile
│   ├── main.py
│   └── requirements.txt
├── docs/                       # Architecture, API, Features, Troubleshooting & Screenshots
├── storage/                    # Local media & avatar storage root (.gitkeep)
├── docker-compose.yml
├── .env.example
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
└── README.md
```

---

## 8. Application Screenshots

### Workspace Dashboard
![MediaMind Workspace Dashboard](docs/screenshots/dashboard.png)

---

## 9. Installation Instructions

### Prerequisites
- **Java 17+** & **Maven 3.9+**
- **Node.js 20+** & **npm**
- **Python 3.11+**
- **MySQL 8+** (or Docker Desktop for containerized startup)
- **FFmpeg** (optional on host — `imageio-ffmpeg` is bundled as a fallback in `ai-service`)

### Clone the Repository
```bash
git clone https://github.com/shrenithi/MediaMind-AI-Powered-Multimedia-Intelligence-Productivity-Platform.git
cd MediaMind-AI-Powered-Multimedia-Intelligence-Productivity-Platform
```

---

## 10. Environment Configuration

Copy `.env.example` to `.env` and update values for your environment (never commit `.env`):

```bash
cp .env.example .env
```

Key variables in [.env.example](.env.example):
- `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`
- `JWT_SECRET`, `JWT_ACCESS_EXPIRATION_MS`, `JWT_REFRESH_EXPIRATION_MS`
- `AI_SERVICE_URL`, `AI_SERVICE_INTERNAL_KEY`
- `CORS_ALLOWED_ORIGINS` (defaults to `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000`)
- `WHISPER_MODEL` (`tiny` default for CPU), `WHISPER_DEVICE`, `WHISPER_COMPUTE_TYPE`
- Optional LLM adapter: `AI_LLM_PROVIDER` (`local` or `openai_compatible`), `AI_LLM_API_KEY`, `AI_LLM_BASE_URL`, `AI_LLM_MODEL`

---

## 11. Database Setup

Start MySQL 8+ on port `3306`. Flyway automatically executes [V1__init_schema.sql](backend/src/main/resources/db/migration/V1__init_schema.sql) on Spring Boot startup and creates the `mediamind` database if `createDatabaseIfNotExist=true` is enabled:

```bash
docker run -d --name mediamind-mysql \
  -e MYSQL_ROOT_PASSWORD=mediamind_root_pass \
  -e MYSQL_DATABASE=mediamind \
  -p 3306:3306 mysql:8.4
```

---

## 12. Startup Instructions

### Option A: Docker Compose (All Services)
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend Swagger UI: `http://localhost:8080/swagger-ui.html`
- AI Service Health: `http://localhost:8001/health`

### Option B: Local Development (Three Terminals)

**1. AI Processing Service (`port 8001`)**
```bash
cd ai-service
python -m venv venv
# Windows: .\venv\Scripts\activate  |  Linux/macOS: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 127.0.0.1 --port 8001
```

**2. Spring Boot Backend (`port 8080`)**
```bash
cd backend
mvn spring-boot:run
```

**3. React Frontend (`port 5173`)**
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (or `http://127.0.0.1:5173`).

---

## 13. API Documentation

- Full endpoint catalog: [docs/API.md](docs/API.md)
- Interactive Swagger UI (when backend is running): `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON specification: `http://localhost:8080/v3/api-docs`

---

## 14. Testing Instructions

Run each layer's test suite independently:

```bash
# 1. Frontend TypeScript build + Vitest tests
cd frontend
npm run build && npm test

# 2. Spring Boot unit & MockMvc integration tests (H2 MySQL mode)
cd ../backend
mvn test

# 3. Python AI & multimedia processing tests
cd ../ai-service
python -m pytest -v
```

---

## 15. Security Considerations

- Passwords are hashed with **BCrypt** and never stored or returned in plaintext.
- Stateless **JWT** access tokens paired with DB-persisted, rotating **refresh tokens** revoked on logout and password reset.
- Strict **user-level data isolation** across every JPA repository and service method (`findByIdAndUserId`).
- File uploads enforce **extension + MIME + size validation**, filename sanitization, SHA-256 checksums, and **path-traversal guards**.
- **Rate limiting** (`RateLimitFilter`) protects `/auth/login`, `/auth/register`, `/auth/forgot-password`, and `/auth/reset-password`.
- Internal Python AI endpoints require the `X-Internal-API-Key` header.
- Explicit **CORS** origin allowlist (`CORS_ALLOWED_ORIGINS`) with credentials enabled.

---

## 16. Known Limitations

- Local CPU transcription defaults to `faster-whisper` (`tiny`, `int8`) without pyannote speaker diarization; speaker names are populated only when present in source transcripts or diarization output and are never fabricated.
- YouTube caption retrieval uses permitted caption endpoints (`youtube-transcript-api`); videos with disabled captions require pasting a manual transcript (plain text, SRT, or WebVTT).
- Forgot-password generates and persists a 1-hour reset token server-side without dispatching external SMTP emails until an SMTP relay is integrated.

---

## 17. Future Enhancements

- Optional pyannote.audio speaker diarization pipeline for multi-speaker audio recordings.
- Object storage adapter (Amazon S3 / MinIO) implementing `StorageService`.
- SMTP / transactional email integration for password reset and deadline digests.
- Route-level `React.lazy` code-splitting to reduce initial frontend bundle size.

---

## 18. Documentation Index

- [Architecture & ER Diagram](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Feature Documentation](docs/FEATURES.md)
- [Troubleshooting Guide](docs/TROUBLESHOOTING.md)
- [Contributing Guide](CONTRIBUTING.md)

---

## 19. License

Licensed under the [MIT License](LICENSE).

---

## 20. Author

**shrenithi** — GitHub: [@shrenithi](https://github.com/shrenithi)
