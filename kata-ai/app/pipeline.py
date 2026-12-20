"""End-to-end video -> pose -> viewpoint compensation -> kata recognition + quality report."""
from __future__ import annotations

from pathlib import Path
from typing import Dict, Optional

from .config import BANK_V2_PATH, MODEL_PATH, SAMPLE_FPS
from .model import NumpyAutoencoder, load_model
from .pose import extract_pose_from_video
from .scoring import (
    ReferenceBankV2,
    analyze_pose_sequence,
    make_view_variants,
    select_view_variant,
)


class KataAnalyzer:
    def __init__(
        self,
        model_path: str | Path = MODEL_PATH,
        bank_path: str | Path = BANK_V2_PATH,
    ):
        self.model: NumpyAutoencoder = load_model(model_path)
        self.bank: ReferenceBankV2 = ReferenceBankV2(bank_path)

    def analyze_video(
        self,
        video_path: str | Path,
        sample_fps: float = SAMPLE_FPS,
        start_sec: float = 0.0,
        end_sec: Optional[float] = None,
        max_width: int = 640,
        kata: Optional[str] = None,
    ) -> Dict:
        landmarks, timestamps, meta = extract_pose_from_video(
            video_path,
            sample_fps=sample_fps,
            start_sec=start_sec,
            end_sec=end_sec,
            max_width=max_width,
        )
        aspect = float(meta.get("aspect") or 1.0)
        variants = make_view_variants(landmarks, timestamps, aspect=aspect)
        if not variants:
            raise ValueError(
                f"Pose not detected in video (detection rate {meta.get('detection_rate', 0):.2f})"
            )
        # Compensate awkward camera angles (e.g. 45° side view) using 3D landmarks
        chosen = select_view_variant(variants, self.bank, fps=sample_fps, kata=kata)
        if chosen is None:
            chosen = variants[0]
        result = analyze_pose_sequence(
            chosen["seq"],
            chosen["valid"],
            chosen["timestamps"],
            self.model,
            self.bank,
            fps=sample_fps,
            kata=kata,
            view_meta=chosen,
        )
        norm_info = chosen.get("info", {})
        result["video"] = {
            "path": str(video_path),
            "duration_s": round(float(meta.get("duration_s", 0.0)), 2),
            "frames_processed": int(meta.get("frames_processed", 0)),
            "frames_detected": int(meta.get("frames_detected", 0)),
            "detection_rate": round(float(meta.get("detection_rate", 0.0)), 3),
            "normalization_valid_ratio": round(float(norm_info.get("valid_ratio", 0.0)), 3),
            "width": int(meta.get("width", 0)),
            "height": int(meta.get("height", 0)),
            "sample_fps": float(sample_fps),
            "view_correction_deg": round(float(chosen.get("view_correction_deg", 0.0)), 1),
            "view_coarse_distance": chosen.get("coarse_view_distance"),
            "view_candidates": chosen.get("view_candidates", []),
        }
        return result
