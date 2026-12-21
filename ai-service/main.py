import logging
import os
import shutil
import tempfile
from typing import Optional
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse

from app.config.settings import get_settings
from app.flashcard_generation.generator import generate_flashcards
from app.meeting_analysis.analyzer import analyze_meeting
from app.notes_generation.generator import generate_notes
from app.question_answering.qa_engine import answer_question
from app.quiz_generation.generator import generate_quiz
from app.shared.schemas import (
    FlashcardRequest,
    FlashcardResponse,
    MeetingAnalyzeRequest,
    MeetingAnalyzeResponse,
    NotesRequest,
    NotesResponse,
    QaRequest,
    QaResponse,
    QuizRequest,
    QuizResponse,
    SummarizeRequest,
    SummarizeResponse,
    TranscribeFileRequest,
    TranscribeResponse,
    YouTubeTranscriptRequest,
)
from app.shared.security import verify_internal_key
from app.summarization.summarizer import generate_summary
from app.transcription.transcriber import process_youtube_source, transcribe_media_file

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
)
logger = logging.getLogger("mediamind-ai")

app = FastAPI(
    title="MediaMind AI Processing Service",
    description="Multimedia processing, Whisper transcription, NLP summarization, RAG Q&A, Quiz/Flashcard & Meeting Intelligence",
    version="1.0.0",
)


@app.get("/health")
def health():
    settings = get_settings()
    return {
        "status": "UP",
        "whisper_model": settings.whisper_model,
        "ai_provider": settings.ai_llm_provider,
    }


@app.post(
    "/api/internal/transcribe",
    response_model=TranscribeResponse,
    dependencies=[Depends(verify_internal_key)],
)
def transcribe_endpoint(req: TranscribeFileRequest):
    try:
        return transcribe_media_file(req.file_path, req.source_type, req.language)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        logger.exception("Transcription error")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}")


@app.post(
    "/api/internal/transcribe-upload",
    response_model=TranscribeResponse,
    dependencies=[Depends(verify_internal_key)],
)
def transcribe_upload_endpoint(
    file: UploadFile = File(...),
    source_type: str = Form("AUDIO"),
    language: Optional[str] = Form(None),
):
    suffix = os.path.splitext(file.filename or "upload.wav")[1] or ".wav"
    fd, temp_path = tempfile.mkstemp(suffix=suffix, prefix="mm_upload_")
    os.close(fd)
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        return transcribe_media_file(temp_path, source_type, language)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        logger.exception("Multipart transcription error")
        raise HTTPException(status_code=500, detail=f"Transcription failed: {exc}")
    finally:
        try:
            file.file.close()
        except Exception:
            pass
        if os.path.exists(temp_path):
            try:
                os.remove(temp_path)
            except OSError:
                pass


@app.post(
    "/api/internal/youtube-transcript",
    response_model=TranscribeResponse,
    dependencies=[Depends(verify_internal_key)],
)
def youtube_transcript_endpoint(req: YouTubeTranscriptRequest):
    try:
        return process_youtube_source(req.url, req.fallback_transcript_text)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        logger.exception("YouTube transcript processing error")
        raise HTTPException(status_code=500, detail=f"YouTube processing failed: {exc}")


@app.post(
    "/api/internal/summarize",
    response_model=SummarizeResponse,
    dependencies=[Depends(verify_internal_key)],
)
def summarize_endpoint(req: SummarizeRequest):
    return generate_summary(req.title, req.transcript_text, req.summary_type)


@app.post(
    "/api/internal/notes",
    response_model=NotesResponse,
    dependencies=[Depends(verify_internal_key)],
)
def notes_endpoint(req: NotesRequest):
    return generate_notes(req.title, req.transcript_text)


@app.post(
    "/api/internal/qa",
    response_model=QaResponse,
    dependencies=[Depends(verify_internal_key)],
)
def qa_endpoint(req: QaRequest):
    return answer_question(req)


@app.post(
    "/api/internal/quiz",
    response_model=QuizResponse,
    dependencies=[Depends(verify_internal_key)],
)
def quiz_endpoint(req: QuizRequest):
    return generate_quiz(req)


@app.post(
    "/api/internal/flashcards",
    response_model=FlashcardResponse,
    dependencies=[Depends(verify_internal_key)],
)
def flashcards_endpoint(req: FlashcardRequest):
    return generate_flashcards(req)


@app.post(
    "/api/internal/meeting-analyze",
    response_model=MeetingAnalyzeResponse,
    dependencies=[Depends(verify_internal_key)],
)
def meeting_analyze_endpoint(req: MeetingAnalyzeRequest):
    return analyze_meeting(req)
