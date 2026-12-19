# MediaMind Troubleshooting & Deployment Guide

## 1. Whisper & Resource Requirements
- Default local configuration uses `faster-whisper` (`WHISPER_MODEL=tiny`, `WHISPER_DEVICE=cpu`, `WHISPER_COMPUTE_TYPE=int8`), which runs comfortably on standard laptops (2–4 GB RAM).
- For higher transcription accuracy on servers with >=8 GB RAM or GPU, set `WHISPER_MODEL=base` or `small` (or `WHISPER_DEVICE=cuda`).
- If deploying to a constrained host without local Whisper capacity, set `WHISPER_ENABLED=false` or configure an optional OpenAI-compatible adapter via `AI_LLM_PROVIDER=openai_compatible` and `AI_LLM_API_KEY=...`.

## 2. FFmpeg Audio & Video Extraction
- The Python AI service automatically detects `ffmpeg` on `PATH` and falls back to the bundled `imageio-ffmpeg` binary if system FFmpeg is not installed.

## 3. YouTube Caption Retrieval
- MediaMind uses permitted caption retrieval via `youtube-transcript-api` and never bypasses DRM, age gates, or copyright restrictions.
- If a video has captions disabled by the uploader, paste a transcript (plain text, SRT, or WebVTT) into the **Optional Manual Transcript** box on the Upload page or when retrying the failed item.

## 4. Database & Flyway Migrations
- Production/Docker targets **MySQL 8.4** (`V1__init_schema.sql`).
- Local Windows verification also succeeded against XAMPP MariaDB `10.4.32` on port `3306` with `createDatabaseIfNotExist=true`.

## 5. CORS Origins in Local Development
- `app.cors.allowed-origins` defaults to `http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000`.
- If you host the frontend on a custom origin, set `CORS_ALLOWED_ORIGINS` in `.env` so Spring Security's `CorsFilter` permits browser requests from that origin.
