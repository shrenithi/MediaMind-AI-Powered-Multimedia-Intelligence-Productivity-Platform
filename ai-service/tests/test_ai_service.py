import math
import os
import struct
import tempfile
import wave
from fastapi.testclient import TestClient

from main import app
from app.config.settings import get_settings
from app.audio_processing.processor import probe_duration_seconds, convert_to_16khz_mono_wav

client = TestClient(app)
HEADERS = {"X-Internal-API-Key": get_settings().internal_api_key}

SAMPLE_TRANSCRIPT = (
    "Alice: Welcome everyone to the Q3 architecture review. "
    "Microservices refers to an architectural style that structures an application as a collection of small autonomous services. "
    "For example, MediaMind separates the Java Spring Boot API from the Python AI service. "
    "We decided to adopt Flyway for database migrations and JWT for stateless authentication. "
    "Bob will prepare the deployment checklist by Friday. "
    "We need to follow up on load testing next week. "
    "What is our target latency for transcription? "
    "In conclusion, separating media processing into asynchronous background jobs keeps the API responsive."
)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "UP"


def test_internal_key_protection():
    res = client.post("/api/internal/summarize", json={
        "title": "Test",
        "transcript_text": SAMPLE_TRANSCRIPT,
        "summary_type": "SHORT",
    })
    assert res.status_code == 401


def test_audio_probe_and_ffmpeg_normalization():
    with tempfile.TemporaryDirectory() as tmp:
        raw_wav = os.path.join(tmp, "tone.wav")
        norm_wav = os.path.join(tmp, "norm.wav")
        sample_rate = 44100
        duration_sec = 1.0
        with wave.open(raw_wav, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            for i in range(int(sample_rate * duration_sec)):
                val = int(12000 * math.sin(2 * math.pi * 440.0 * i / sample_rate))
                wf.writeframes(struct.pack("<h", val))

        dur = probe_duration_seconds(raw_wav)
        assert 0.9 <= dur <= 1.1
        convert_to_16khz_mono_wav(raw_wav, norm_wav)
        assert os.path.exists(norm_wav)
        assert os.path.getsize(norm_wav) > 1000


def test_all_summary_types():
    for stype in ["SHORT", "DETAILED", "BULLET", "EXECUTIVE", "MEETING", "STUDY"]:
        res = client.post(
            "/api/internal/summarize",
            headers=HEADERS,
            json={
                "title": "Architecture Review",
                "transcript_text": SAMPLE_TRANSCRIPT,
                "summary_type": stype,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["summary_type"] == stype
        assert len(data["content_markdown"]) > 20
        assert isinstance(data["main_ideas"], list)


def test_notes_generation():
    res = client.post(
        "/api/internal/notes",
        headers=HEADERS,
        json={"title": "Architecture Review", "transcript_text": SAMPLE_TRANSCRIPT},
    )
    assert res.status_code == 200
    data = res.json()
    assert "## " in data["content_markdown"]
    assert len(data["keywords"]) > 0
    assert len(data["definitions"]) >= 1


def test_qa_grounded_and_missing():
    res = client.post(
        "/api/internal/qa",
        headers=HEADERS,
        json={
            "question": "What did we decide for database migrations?",
            "transcript_text": SAMPLE_TRANSCRIPT,
            "segments": [
                {"segment_index": 0, "start_seconds": 0.0, "end_seconds": 12.0, "text": "We decided to adopt Flyway for database migrations and JWT for stateless authentication."}
            ],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["grounded"] is True
    assert "Flyway" in data["answer"]
    assert len(data["citations"]) >= 1

    res_missing = client.post(
        "/api/internal/qa",
        headers=HEADERS,
        json={
            "question": "What is the recipe for chocolate cake?",
            "transcript_text": SAMPLE_TRANSCRIPT,
            "segments": [],
        },
    )
    assert res_missing.status_code == 200
    assert res_missing.json()["grounded"] is False


def test_quiz_and_flashcards():
    quiz_res = client.post(
        "/api/internal/quiz",
        headers=HEADERS,
        json={
            "title": "Architecture Review",
            "transcript_text": SAMPLE_TRANSCRIPT,
            "difficulty": "MEDIUM",
            "question_type": "MIXED",
            "question_count": 4,
        },
    )
    assert quiz_res.status_code == 200
    questions = quiz_res.json()["questions"]
    assert len(questions) == 4

    fc_res = client.post(
        "/api/internal/flashcards",
        headers=HEADERS,
        json={"title": "Architecture Review", "transcript_text": SAMPLE_TRANSCRIPT, "count": 4},
    )
    assert fc_res.status_code == 200
    assert len(fc_res.json()["flashcards"]) >= 1


def test_meeting_analysis_and_action_items():
    res = client.post(
        "/api/internal/meeting-analyze",
        headers=HEADERS,
        json={"title": "Q3 Architecture Review", "transcript_text": SAMPLE_TRANSCRIPT, "segments": []},
    )
    assert res.status_code == 200
    data = res.json()
    assert "Alice" in data["participants"]
    assert len(data["decisions"]) >= 1
    assert any("Bob" in a["assignee"] for a in data["action_items"])
    assert len(data["unresolved_questions"]) >= 1


def test_youtube_fallback_transcript():
    res = client.post(
        "/api/internal/youtube-transcript",
        headers=HEADERS,
        json={
            "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
            "fallback_transcript_text": "1\n00:00:00,000 --> 00:00:04,500\nHello world from SRT captions.\n\n2\n00:00:05,000 --> 00:00:09,000\nSecond caption segment.",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["video_id"] == "dQw4w9WgXcQ"
    assert len(data["segments"]) == 2
    assert data["segments"][0]["start_seconds"] == 0.0


def test_transcribe_upload_requires_internal_key_and_processes_multipart(monkeypatch):
    # Without key -> 401
    unauth = client.post(
        "/api/internal/transcribe-upload",
        files={"file": ("sample.wav", b"RIFF0000WAVEfmt ", "audio/wav")},
        data={"source_type": "AUDIO"},
    )
    assert unauth.status_code == 401

    observed = {}

    def fake_transcribe(path: str, source_type: str, language: str | None = None):
        observed["exists_during_call"] = os.path.exists(path)
        observed["size"] = os.path.getsize(path)
        observed["source_type"] = source_type
        observed["language"] = language
        return {
            "full_text": "Multipart transcription works.",
            "detected_language": "en",
            "duration_seconds": 1.2,
            "word_count": 3,
            "provider": "faster-whisper-tiny",
            "segments": [
                {
                    "segment_index": 0,
                    "start_seconds": 0.0,
                    "end_seconds": 1.2,
                    "text": "Multipart transcription works.",
                    "speaker_label": None,
                }
            ],
        }

    import main as main_module
    monkeypatch.setattr(main_module, "transcribe_media_file", fake_transcribe)

    res = client.post(
        "/api/internal/transcribe-upload",
        headers=HEADERS,
        files={"file": ("sample.wav", b"RIFF0000WAVEfmt ", "audio/wav")},
        data={"source_type": "AUDIO", "language": "en"},
    )
    assert res.status_code == 200
    assert observed["exists_during_call"] is True
    assert observed["size"] == 16
    assert observed["source_type"] == "AUDIO"
    assert observed["language"] == "en"
    assert res.json()["full_text"] == "Multipart transcription works."


def test_real_mp4_ffmpeg_and_whisper_transcription_and_silent_video_failure():
    import subprocess
    from app.audio_processing.processor import get_ffmpeg_executable

    ffmpeg = get_ffmpeg_executable()
    with tempfile.TemporaryDirectory() as tmp:
        raw_wav = os.path.join(tmp, "speech.wav")
        mp4_path = os.path.join(tmp, "clip.mp4")
        silent_mp4 = os.path.join(tmp, "silent.mp4")

        # Synthesize a 1.5s audible tone + verify full FFmpeg -> float32 -> faster-whisper pipeline without PyAV open()
        sample_rate = 16000
        with wave.open(raw_wav, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(sample_rate)
            for i in range(int(sample_rate * 1.5)):
                val = int(10000 * math.sin(2 * math.pi * 440.0 * i / sample_rate))
                wf.writeframes(struct.pack("<h", val))

        subprocess.run(
            [ffmpeg, "-y", "-f", "lavfi", "-i", "color=c=black:s=160x90:r=5", "-i", raw_wav,
             "-c:v", "libx264", "-c:a", "aac", "-shortest", mp4_path],
            check=True, capture_output=True,
        )
        subprocess.run(
            [ffmpeg, "-y", "-f", "lavfi", "-i", "color=c=black:s=160x90:r=5", "-t", "1",
             "-c:v", "libx264", silent_mp4],
            check=True, capture_output=True,
        )

        with open(mp4_path, "rb") as f:
            ok_res = client.post(
                "/api/internal/transcribe-upload",
                headers=HEADERS,
                files={"file": ("clip.mp4", f, "video/mp4")},
                data={"source_type": "VIDEO"},
            )
        assert ok_res.status_code == 200
        body = ok_res.json()
        assert body["duration_seconds"] >= 1.0
        assert body["provider"].startswith("faster-whisper")

        with open(silent_mp4, "rb") as f:
            fail_res = client.post(
                "/api/internal/transcribe-upload",
                headers=HEADERS,
                files={"file": ("silent.mp4", f, "video/mp4")},
                data={"source_type": "VIDEO"},
            )
        assert fail_res.status_code == 422
        assert "does not contain an audio track" in fail_res.json()["detail"]


def test_youtube_ip_blocked_returns_clean_422_message(monkeypatch):
    import app.transcription.transcriber as tr_mod

    class IpBlocked(Exception):
        pass

    class FakeApi:
        def fetch(self, video_id):
            raise IpBlocked("YouTube is blocking requests from your IP (cloud provider)")

    monkeypatch.setattr(tr_mod, "YouTubeTranscriptApi", lambda: FakeApi())

    res = client.post(
        "/api/internal/youtube-transcript",
        headers=HEADERS,
        json={"url": "https://www.youtube.com/watch?v=Ol1yCwCsFco"},
    )
    assert res.status_code == 422
    detail = res.json()["detail"]
    assert "cloud IP" in detail
    assert "Manual Transcript Fallback" in detail
