import os
from app.audio_processing.processor import convert_to_16khz_mono_wav, probe_duration_seconds


def extract_audio_from_video(video_path: str, output_wav_path: str) -> tuple[str, float]:
    """Extracts 16kHz mono WAV audio from a video file and returns (wav_path, duration_seconds)."""
    if not os.path.exists(video_path):
        raise FileNotFoundError(f"Video file not found: {video_path}")
    duration = probe_duration_seconds(video_path)
    wav_path = convert_to_16khz_mono_wav(video_path, output_wav_path)
    if duration <= 0:
        duration = probe_duration_seconds(wav_path)
    return wav_path, duration
