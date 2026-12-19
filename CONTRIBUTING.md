# Contributing to MediaMind

Thank you for your interest in contributing to **MediaMind**!

## Development Workflow

1. Fork the repository and create a descriptive feature or fix branch (`feat/...` or `fix/...`).
2. Copy `.env.example` to `.env` locally (never commit `.env` or any credentials).
3. Follow the layered architecture across the three services:
   - `frontend/`: React + TypeScript + Tailwind CSS (`src/components`, `src/pages`, `src/services`, `src/context`, `src/types`).
   - `backend/`: Java 17+ / Spring Boot 3.4 (`controller`, `service`, `repository`, `entity`, `dto`, `security`, `integration`, `scheduler`). Keep business logic out of controllers and enforce user-level isolation on all queries.
   - `ai-service/`: Python 3.11+ / FastAPI modular processors (`transcription`, `audio_processing`, `video_processing`, `summarization`, `notes_generation`, `question_answering`, `quiz_generation`, `flashcard_generation`, `meeting_analysis`, `action_item_extraction`).

## Running Checks Before Opening a Pull Request

- **Frontend**: `cd frontend && npm run build && npm test`
- **Backend**: `cd backend && mvn test`
- **AI Service**: `cd ai-service && python -m pytest -v`

## Commit Conventions

Use conventional commit prefixes:
- `feat:` new feature or module
- `fix:` bug fix
- `docs:` documentation updates
- `test:` test additions or improvements
- `refactor:` code structure improvements without behavior change
- `chore:` tooling, build, or configuration maintenance
