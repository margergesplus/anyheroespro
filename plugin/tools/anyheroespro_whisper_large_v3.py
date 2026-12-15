#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
anyheroespro — Local Whisper (large-v3) High-Precision Arabic + Bilingual ASR Runner
Outputs word-level timestamps in UTF-8 JSON for anyheroespro Intelligence Golden-Rules verification.
"""

import argparse
import json
import os
import sys
import tempfile
import time


def resolve_model_cache_dir():
    root = os.path.join(os.path.expanduser("~"), ".anyheroespro", "models", "faster-whisper")
    os.makedirs(root, exist_ok=True)
    return root


MODEL_CACHE_DIR = resolve_model_cache_dir()
os.environ.setdefault("HF_HOME", MODEL_CACHE_DIR)
os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")


def emit_progress(percent, label):
    try:
        sys.stdout.write(json.dumps({
            "type": "progress",
            "percent": int(percent),
            "label": str(label)
        }, ensure_ascii=False) + "\n")
        sys.stdout.flush()
    except Exception:
        pass


def detect_device():
    try:
        import torch
        if torch.cuda.is_available():
            return "cuda", "float16"
    except Exception:
        pass
    return "cpu", "int8"


def run_faster_whisper(audio_path, model_name, language):
    from faster_whisper import WhisperModel

    device, compute_type = detect_device()
    emit_progress(12, f"جاري تحميل نموذج Local Whisper ({model_name}) على {device.upper()}...")

    cpu_threads = max(4, (os.cpu_count() or 8))
    model = WhisperModel(
        model_name,
        device=device,
        compute_type=compute_type,
        cpu_threads=cpu_threads,
        download_root=MODEL_CACHE_DIR
    )

    initial_prompt = (
        "السلام عليكم ورحمة الله وبركاته، حوار بالعامية المصرية الأصيلة مثل: "
        "إزاي، عايز، كده، اللي، دلوقتي، إيه، إحنا، عشان كده، على فكرة، إن شاء الله، الحمد لله، "
        "مع كتابة المصطلحات الإنجليزية والطبية بحروف لاتينية مثل: "
        "Instagram, Facebook, WhatsApp, YouTube, TikTok, Reels, Laser, Botox, Filler, Collagen, "
        "Orthomedics, Prosthesis, Socket, CAT-CAM, Basilar Blood Flow, High Heels, Best Solution, "
        "Back Support, Ivan Clinic, Al Ahly Medical Company."
    )

    emit_progress(25, f"جاري التفريغ المحلي عبر Whisper {model_name} (دقة قصوى)...")

    beam_sz = 5 if device == "cuda" else 2
    segments_gen, info = model.transcribe(
        audio_path,
        language=language if language and language != "auto" else "ar",
        task="transcribe",
        beam_size=beam_sz,
        best_of=beam_sz,
        temperature=0.0,
        word_timestamps=True,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=350, speech_pad_ms=160),
        condition_on_previous_text=False,
        initial_prompt=initial_prompt
    )

    total_dur = float(getattr(info, "duration", 0.0) or 0.0)
    words = []
    segments_out = []
    full_text_parts = []

    for seg in segments_gen:
        seg_text = (seg.text or "").strip()
        if seg_text:
            full_text_parts.append(seg_text)

        seg_start = round(float(seg.start or 0.0), 3)
        seg_end = round(max(seg_start + 0.06, float(seg.end or (seg_start + 0.3))), 3)
        seg_words_out = []

        raw_seg_words = list(getattr(seg, "words", None) or [])
        if raw_seg_words:
            for w in raw_seg_words:
                w_txt = (getattr(w, "word", "") or "").strip()
                if not w_txt:
                    continue
                ws = round(max(0.0, float(getattr(w, "start", seg_start) or seg_start)), 3)
                we = round(max(ws + 0.04, float(getattr(w, "end", ws + 0.2) or (ws + 0.2))), 3)
                conf = round(float(getattr(w, "probability", 0.94) or 0.94), 4)
                item = {
                    "word": w_txt,
                    "text": w_txt,
                    "start": ws,
                    "end": we,
                    "confidence": conf,
                    "speaker": "speaker_0"
                }
                words.append(item)
                seg_words_out.append(item)
        elif seg_text:
            tokens = [t.strip() for t in seg_text.split() if t.strip()]
            if tokens:
                step = max(0.05, (seg_end - seg_start) / len(tokens))
                for idx, tok in enumerate(tokens):
                    ws = round(seg_start + idx * step, 3)
                    we = round(min(seg_end, ws + step), 3)
                    if we <= ws:
                        we = round(ws + 0.05, 3)
                    item = {
                        "word": tok,
                        "text": tok,
                        "start": ws,
                        "end": we,
                        "confidence": 0.90,
                        "speaker": "speaker_0"
                    }
                    words.append(item)
                    seg_words_out.append(item)

        if seg_words_out:
            segments_out.append({
                "start": seg_start,
                "end": seg_end,
                "duration": round(max(0.05, seg_end - seg_start), 3),
                "speaker": "speaker_0",
                "text": seg_text,
                "words": seg_words_out
            })

        if total_dur > 0:
            pct = 25 + min(70, int((seg_end / total_dur) * 70))
            emit_progress(pct, f"Local Whisper ({model_name}): {seg_end:.1f}s / {total_dur:.1f}s")

    return {
        "success": True,
        "engine": "local_whisper_large_v3",
        "backend": "faster-whisper",
        "model": model_name,
        "device": device,
        "computeType": compute_type,
        "language": getattr(info, "language", language or "ar") or "ar",
        "durationSec": round(total_dur, 3),
        "wordsCount": len(words),
        "text": " ".join(full_text_parts).strip(),
        "words": words,
        "segments": segments_out
    }


def run_openai_whisper_fallback(audio_path, model_name, language):
    import whisper

    device, _ = detect_device()
    emit_progress(15, f"جاري تحميل OpenAI Whisper ({model_name}) على {device.upper()}...")
    model = whisper.load_model(model_name, device=device, download_root=MODEL_CACHE_DIR)
    emit_progress(30, f"جاري التفريغ المحلي عبر OpenAI Whisper ({model_name})...")

    res = model.transcribe(
        audio_path,
        language=language if language and language != "auto" else "ar",
        task="transcribe",
        word_timestamps=True,
        verbose=False
    )

    words = []
    segments_out = []
    max_end = 0.0
    for seg in (res.get("segments") or []):
        seg_start = round(float(seg.get("start") or 0.0), 3)
        seg_end = round(max(seg_start + 0.06, float(seg.get("end") or (seg_start + 0.3))), 3)
        max_end = max(max_end, seg_end)
        seg_text = (seg.get("text") or "").strip()
        seg_words_out = []
        for w in (seg.get("words") or []):
            w_txt = (w.get("word") or "").strip()
            if not w_txt:
                continue
            ws = round(max(0.0, float(w.get("start") or seg_start)), 3)
            we = round(max(ws + 0.04, float(w.get("end") or (ws + 0.2))), 3)
            conf = round(float(w.get("probability") or 0.92), 4)
            item = {
                "word": w_txt,
                "text": w_txt,
                "start": ws,
                "end": we,
                "confidence": conf,
                "speaker": "speaker_0"
            }
            words.append(item)
            seg_words_out.append(item)
        if seg_words_out:
            segments_out.append({
                "start": seg_start,
                "end": seg_end,
                "duration": round(max(0.05, seg_end - seg_start), 3),
                "speaker": "speaker_0",
                "text": seg_text,
                "words": seg_words_out
            })

    return {
        "success": True,
        "engine": "local_whisper_large_v3",
        "backend": "openai-whisper",
        "model": model_name,
        "device": device,
        "language": res.get("language") or language or "ar",
        "durationSec": round(max_end, 3),
        "wordsCount": len(words),
        "text": (res.get("text") or "").strip(),
        "words": words,
        "segments": segments_out
    }


def main():
    parser = argparse.ArgumentParser(description="anyheroespro Local Whisper large-v3 Runner")
    parser.add_argument("--audio", required=True, help="Input WAV/MP3 audio file path")
    parser.add_argument("--model", default="large-v3", help="Whisper model size (default: large-v3)")
    parser.add_argument("--language", default="ar", help="ISO language code (default: ar)")
    parser.add_argument("--output-json", required=True, help="Output UTF-8 JSON file path")
    args = parser.parse_args()

    t0 = time.time()
    if not os.path.exists(args.audio):
        err_payload = {"success": False, "error": f"Audio file not found: {args.audio}"}
        with open(args.output_json, "w", encoding="utf-8") as f:
            json.dump(err_payload, f, ensure_ascii=False, indent=2)
        sys.exit(2)

    try:
        try:
            result = run_faster_whisper(args.audio, args.model, args.language)
        except ImportError:
            result = run_openai_whisper_fallback(args.audio, args.model, args.language)

        result["elapsedSec"] = round(time.time() - t0, 2)
        emit_progress(98, f"اكتمل تفريغ Local Whisper ({result.get('wordsCount', 0)} كلمة)")

        out_dir = os.path.dirname(os.path.abspath(args.output_json))
        if out_dir and not os.path.exists(out_dir):
            os.makedirs(out_dir, exist_ok=True)

        with open(args.output_json, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)

        sys.exit(0)
    except Exception as exc:
        err_payload = {
            "success": False,
            "error": str(exc),
            "elapsedSec": round(time.time() - t0, 2)
        }
        try:
            with open(args.output_json, "w", encoding="utf-8") as f:
                json.dump(err_payload, f, ensure_ascii=False, indent=2)
        except Exception:
            pass
        sys.stderr.write(f"[AnyheroesproLocalWhisper Error] {exc}\n")
        sys.exit(1)


if __name__ == "__main__":
    main()
