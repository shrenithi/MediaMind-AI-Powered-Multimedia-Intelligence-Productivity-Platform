import logging
import os
import re
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import List, Tuple

import imageio_ffmpeg
import numpy as np

logger = logging.getLogger(__name__)


def get_ffmpeg_executable() -> str:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def probe_duration_seconds(file_path: str) -> float:
    path = Path(file_path)
    if path.suffix.lower() == ".wav":
        try:
            with wave.open(str(path), "rb") as wf:
                frames = wf.getnframes()
                rate = wf.getframerate()
                if rate > 0:
                    return round(frames / float(rate), 2)
        except Exception:
            pass

    ffmpeg_exe = get_ffmpeg_executable()
    try:
        proc = subprocess.run(
            [ffmpeg_exe, "-i", str(path)],
            capture_output=True,
            text=True,
            timeout=20,
        )
        match = re.search(r"Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)", proc.stderr or "")
        if match:
            h, m, s = float(match.group(1)), float(match.group(2)), float(match.group(3))
            return round(h * 3600 + m * 60 + s, 2)
    except Exception as exc:
        logger.warning("Failed to probe media duration for %s: %s", file_path, exc)
    return 0.0


def convert_to_16khz_mono_wav(input_path: str, output_wav_path: str) -> str:
    ffmpeg_exe = get_ffmpeg_executable()
    cmd = [
        ffmpeg_exe,
        "-y",
        "-i",
        input_path,
        "-vn",
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        output_wav_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    if proc.returncode != 0 or not os.path.exists(output_wav_path):
        stderr = proc.stderr or ""
        if "does not contain any stream" in stderr.lower():
            raise ValueError("This media file does not contain an audio track to transcribe.")
        raise RuntimeError(f"FFmpeg audio normalization failed: {stderr[-500:] if stderr else 'unknown error'}")
    return output_wav_path


def load_16khz_mono_wav_as_float32(wav_path: str) -> np.ndarray:
    """Loads a 16kHz 16-bit mono PCM WAV directly into float32 samples in [-1.0, 1.0].

    Passing normalized PCM samples directly avoids faster-whisper's PyAV file-decoding path
    and prevents av.open(metadata_errors=...) compatibility errors across PyAV versions.
    """
    with wave.open(wav_path, "rb") as wf:
        if wf.getnchannels() != 1 or wf.getsampwidth() != 2 or wf.getframerate() != 16000:
            raise ValueError(
                f"Expected 16kHz 16-bit mono WAV, got {wf.getframerate()}Hz/{wf.getsampwidth() * 8}-bit/{wf.getnchannels()}ch"
            )
        raw_frames = wf.readframes(wf.getnframes())
    if not raw_frames:
        return np.zeros(0, dtype=np.float32)
    return np.frombuffer(raw_frames, dtype=np.int16).astype(np.float32) / 32768.0


def split_wav_into_chunks(wav_path: str, chunk_seconds: int = 600) -> List[Tuple[str, float]]:
    """Splits long 16kHz mono WAV recordings into fixed-duration chunks, returning (path, offset_seconds)."""
    duration = probe_duration_seconds(wav_path)
    if duration <= chunk_seconds or duration <= 0:
        return [(wav_path, 0.0)]

    ffmpeg_exe = get_ffmpeg_executable()
    chunks: List[Tuple[str, float]] = []
    temp_dir = tempfile.mkdtemp(prefix="mediamind_chunks_")
    offset = 0.0
    idx = 0
    while offset < duration:
        out_path = os.path.join(temp_dir, f"chunk_{idx:04d}.wav")
        cmd = [
            ffmpeg_exe,
            "-y",
            "-ss",
            str(offset),
            "-t",
            str(chunk_seconds),
            "-i",
            wav_path,
            "-acodec",
            "copy",
            out_path,
        ]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=120)
        if proc.returncode == 0 and os.path.exists(out_path) and os.path.getsize(out_path) > 44:
            chunks.append((out_path, offset))
        offset += chunk_seconds
        idx += 1
    return chunks or [(wav_path, 0.0)]
