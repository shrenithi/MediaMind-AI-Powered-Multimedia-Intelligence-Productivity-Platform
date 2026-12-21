import gc
import logging
import os
import re
import tempfile
import threading
from typing import List, Optional, Tuple
from urllib.parse import parse_qs, urlparse

import httpx
from faster_whisper import WhisperModel
from youtube_transcript_api import YouTubeTranscriptApi

from app.audio_processing.processor import (
    convert_to_16khz_mono_wav,
    load_16khz_mono_wav_as_float32,
    probe_duration_seconds,
    split_wav_into_chunks,
)
from app.config.settings import get_settings
from app.shared.schemas import TranscribeResponse, TranscriptSegmentDto
from app.video_processing.processor import extract_audio_from_video

logger = logging.getLogger(__name__)

_model_lock = threading.Lock()
_whisper_model: Optional[WhisperModel] = None


def get_whisper_model() -> WhisperModel:
    global _whisper_model
    if _whisper_model is None:
        with _model_lock:
            if _whisper_model is None:
                settings = get_settings()
                logger.info(
                    "Loading Whisper model '%s' on %s (%s)",
                    settings.whisper_model,
                    settings.whisper_device,
                    settings.whisper_compute_type,
                )
                _whisper_model = WhisperModel(
                    settings.whisper_model,
                    device=settings.whisper_device,
                    compute_type=settings.whisper_compute_type,
                    cpu_threads=2,
                    num_workers=1,
                )
    return _whisper_model


def transcribe_media_file(
    file_path: str,
    source_type: str = "AUDIO",
    language: Optional[str] = None,
) -> TranscribeResponse:
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Media file does not exist: {file_path}")

    settings = get_settings()
    if not settings.whisper_enabled:
        raise RuntimeError("Whisper transcription is disabled in configuration")

    temp_files: List[str] = []
    try:
        fd, wav_path = tempfile.mkstemp(suffix=".wav", prefix="mm_norm_")
        os.close(fd)
        temp_files.append(wav_path)

        if source_type == "VIDEO":
            _, duration = extract_audio_from_video(file_path, wav_path)
        else:
            duration = probe_duration_seconds(file_path)
            convert_to_16khz_mono_wav(file_path, wav_path)
            if duration <= 0:
                duration = probe_duration_seconds(wav_path)

        chunks = split_wav_into_chunks(wav_path, chunk_seconds=600)
        for chunk_path, _ in chunks:
            if chunk_path != wav_path:
                temp_files.append(chunk_path)

        model = get_whisper_model()
        all_segments: List[TranscriptSegmentDto] = []
        detected_language = language or "en"
        seg_idx = 0

        for chunk_path, offset in chunks:
            audio_samples = load_16khz_mono_wav_as_float32(chunk_path)
            if audio_samples.size == 0:
                continue
            raw_segments, info = model.transcribe(
                audio_samples,
                language=language,
                beam_size=1,
                vad_filter=False,
            )
            if info and getattr(info, "language", None):
                detected_language = info.language
            for seg in raw_segments:
                text = (seg.text or "").strip()
                if not text:
                    continue
                all_segments.append(
                    TranscriptSegmentDto(
                        segment_index=seg_idx,
                        start_seconds=round(float(seg.start) + offset, 2),
                        end_seconds=round(float(seg.end) + offset, 2),
                        text=text,
                        speaker_label=None,
                    )
                )
                seg_idx += 1

        full_text = " ".join(s.text for s in all_segments).strip()
        word_count = len(full_text.split()) if full_text else 0

        return TranscribeResponse(
            full_text=full_text,
            detected_language=detected_language,
            duration_seconds=round(duration, 2),
            word_count=word_count,
            provider=f"faster-whisper-{settings.whisper_model}",
            segments=all_segments,
        )
    finally:
        for p in temp_files:
            try:
                if os.path.exists(p):
                    os.remove(p)
            except OSError:
                pass
        gc.collect()


def extract_youtube_video_id(url: str) -> str:
    parsed = urlparse(url.strip())
    host = (parsed.hostname or "").lower()
    if host not in {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtu.be"}:
        raise ValueError("URL must be a valid youtube.com or youtu.be link")

    if "youtu.be" in host:
        vid = parsed.path.lstrip("/").split("/")[0]
    elif parsed.path.startswith("/shorts/"):
        vid = parsed.path.split("/shorts/")[1].split("/")[0]
    elif parsed.path.startswith("/embed/"):
        vid = parsed.path.split("/embed/")[1].split("/")[0]
    else:
        qs = parse_qs(parsed.query)
        vid = (qs.get("v") or [""])[0]

    if not re.match(r"^[A-Za-z0-9_-]{6,20}$", vid):
        raise ValueError("Could not extract a valid YouTube video ID from the URL")
    return vid


def fetch_youtube_oembed_metadata(url: str) -> Tuple[Optional[str], Optional[str]]:
    try:
        with httpx.Client(timeout=8.0) as client:
            resp = client.get(
                "https://www.youtube.com/oembed",
                params={"url": url, "format": "json"},
            )
            if resp.status_code == 200:
                data = resp.json()
                return data.get("title"), data.get("thumbnail_url")
    except Exception as exc:
        logger.debug("YouTube oEmbed metadata lookup failed: %s", exc)
    return None, None


def parse_user_provided_transcript(raw_text: str) -> List[TranscriptSegmentDto]:
    """Parses plain text, SRT, or WebVTT transcripts provided by the user."""
    lines = [ln.rstrip() for ln in raw_text.splitlines()]
    segments: List[TranscriptSegmentDto] = []

    # Check for SRT/VTT timestamps like 00:01:12,000 --> 00:01:16,500
    ts_pattern = re.compile(r"(?:(\d+):)?(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(?:(\d+):)?(\d{2}):(\d{2})[,.](\d{3})")
    idx = 0
    i = 0
    has_timestamps = any(ts_pattern.search(ln) for ln in lines)

    if has_timestamps:
        while i < len(lines):
            m = ts_pattern.search(lines[i])
            if m:
                start = int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3)) + int(m.group(4)) / 1000.0
                end = int(m.group(5) or 0) * 3600 + int(m.group(6)) * 60 + int(m.group(7)) + int(m.group(8)) / 1000.0
                i += 1
                buf: List[str] = []
                while i < len(lines) and lines[i].strip() and not ts_pattern.search(lines[i]):
                    if not lines[i].strip().isdigit():
                        buf.append(lines[i].strip())
                    i += 1
                text = " ".join(buf).strip()
                if text:
                    segments.append(
                        TranscriptSegmentDto(
                            segment_index=idx,
                            start_seconds=round(start, 2),
                            end_seconds=round(end, 2),
                            text=text,
                        )
                    )
                    idx += 1
            else:
                i += 1
    else:
        # Plain text: split by paragraphs or sentences with estimated timestamps
        chunks = [c.strip() for c in re.split(r"\n+|(?<=[.!?])\s+", raw_text.strip()) if c.strip()]
        cursor = 0.0
        for c in chunks:
            est_dur = max(2.0, round(len(c.split()) * 0.45, 2))
            segments.append(
                TranscriptSegmentDto(
                    segment_index=idx,
                    start_seconds=round(cursor, 2),
                    end_seconds=round(cursor + est_dur, 2),
                    text=c,
                )
            )
            cursor += est_dur
            idx += 1

    return segments


def process_youtube_source(url: str, fallback_transcript_text: Optional[str] = None) -> TranscribeResponse:
    video_id = extract_youtube_video_id(url)
    title_hint, thumb_url = fetch_youtube_oembed_metadata(url)
    if not thumb_url:
        thumb_url = f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg"

    if fallback_transcript_text and fallback_transcript_text.strip():
        segments = parse_user_provided_transcript(fallback_transcript_text)
        full_text = " ".join(s.text for s in segments)
        duration = segments[-1].end_seconds if segments else 0.0
        return TranscribeResponse(
            full_text=full_text,
            detected_language="en",
            duration_seconds=duration,
            word_count=len(full_text.split()),
            provider="user-provided-transcript",
            title_hint=title_hint,
            thumbnail_url=thumb_url,
            video_id=video_id,
            segments=segments,
        )

    # Permitted caption retrieval via YouTubeTranscriptApi (never bypasses DRM or restricted videos)
    try:
        api = YouTubeTranscriptApi()
        fetched = api.fetch(video_id)
        segments: List[TranscriptSegmentDto] = []
        for idx, snippet in enumerate(fetched):
            start = float(getattr(snippet, "start", 0.0) if not isinstance(snippet, dict) else snippet.get("start", 0.0))
            dur = float(getattr(snippet, "duration", 0.0) if not isinstance(snippet, dict) else snippet.get("duration", 0.0))
            text = (getattr(snippet, "text", "") if not isinstance(snippet, dict) else snippet.get("text", "")).strip()
            text = re.sub(r"\s+", " ", text)
            if not text:
                continue
            segments.append(
                TranscriptSegmentDto(
                    segment_index=idx,
                    start_seconds=round(start, 2),
                    end_seconds=round(start + dur, 2),
                    text=text,
                )
            )
        full_text = " ".join(s.text for s in segments)
        duration = segments[-1].end_seconds if segments else 0.0
        lang = getattr(fetched, "language_code", "en") or "en"
        return TranscribeResponse(
            full_text=full_text,
            detected_language=lang,
            duration_seconds=round(duration, 2),
            word_count=len(full_text.split()),
            provider="youtube-captions-api",
            title_hint=title_hint,
            thumbnail_url=thumb_url,
            video_id=video_id,
            segments=segments,
        )
    except Exception as exc:
        err_str = str(exc)
        err_type = type(exc).__name__
        if (
            "IpBlocked" in err_type
            or "RequestBlocked" in err_type
            or "blocking requests from your IP" in err_str
            or "cloud provider" in err_str.lower()
        ):
            raise ValueError(
                "YouTube blocked automated caption retrieval from this server's cloud IP. "
                "Please paste the video's transcript manually in the Manual Transcript Fallback field and retry."
            )
        raise ValueError(
            f"Captions are unavailable for this YouTube video ({exc}). "
            "Please provide a transcript manually in the upload form."
        )
