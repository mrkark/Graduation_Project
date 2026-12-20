"""MediaPipe Pose extraction from video files.

Uses the pretrained MediaPipe Pose solution (mp.solutions.pose, model_complexity=1).
No training of the pose estimator is required; it runs on CPU and is included in
the runtime Docker image.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, Optional, Tuple

import numpy as np

CORE_INDICES = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]


def extract_pose_from_video(
    video_path: str | Path,
    sample_fps: float = 10.0,
    start_sec: float = 0.0,
    end_sec: Optional[float] = None,
    max_width: int = 640,
    model_complexity: int = 1,
    min_detection_confidence: float = 0.4,
    min_tracking_confidence: float = 0.4,
) -> Tuple[np.ndarray, np.ndarray, Dict]:
    """Extract per-frame MediaPipe Pose landmarks sampled at ``sample_fps``.

    Returns
    -------
    landmarks : np.ndarray, shape (T, 33, 4)
        x, y (normalized image coords), z, visibility. Missing detection = NaN.
    timestamps : np.ndarray, shape (T,)
        Seconds from video start.
    meta : dict
        Video metadata (fps, width, height, aspect, frames processed, detection rate).
    """
    import cv2
    import mediapipe as mp

    video_path = str(video_path)
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open video: {video_path}")

    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    if fps <= 1e-3 or fps > 240:
        fps = 25.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    if width <= 0 or height <= 0:
        cap.release()
        raise RuntimeError(f"Invalid video dimensions: {width}x{height}")

    aspect = width / float(height)
    total_frames_est = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    start_frame = max(0, int(round(start_sec * fps)))
    end_frame = total_frames_est if end_sec is None or total_frames_est <= 0 else min(total_frames_est, int(round(end_sec * fps)))
    step = max(1, int(round(fps / max(sample_fps, 1.0))))

    if start_frame > 0:
        cap.set(cv2.CAP_PROP_POS_FRAMES, start_frame)

    mp_pose = mp.solutions.pose
    landmarks_list = []
    timestamps = []
    processed = 0
    detected = 0

    pose = mp_pose.Pose(
        static_image_mode=False,
        model_complexity=model_complexity,
        smooth_landmarks=True,
        enable_segmentation=False,
        min_detection_confidence=min_detection_confidence,
        min_tracking_confidence=min_tracking_confidence,
    )

    try:
        frame_idx = start_frame
        while True:
            if end_frame > 0 and frame_idx >= end_frame:
                break
            ok = cap.grab()
            if not ok:
                break
            is_target = ((frame_idx - start_frame) % step) == 0
            if is_target:
                ok2, frame = cap.retrieve()
                if not ok2 or frame is None:
                    break
                h0, w0 = frame.shape[:2]
                if w0 > max_width:
                    scale = max_width / float(w0)
                    frame = cv2.resize(frame, (max_width, max(1, int(round(h0 * scale)))), interpolation=cv2.INTER_AREA)
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                rgb.flags.writeable = False
                result = pose.process(rgb)
                processed += 1
                timestamps.append((frame_idx / fps))
                if result.pose_landmarks is not None:
                    lm = result.pose_landmarks.landmark
                    arr = np.array([[p.x, p.y, p.z, p.visibility] for p in lm], dtype=np.float32)
                    detected += 1
                else:
                    arr = np.full((33, 4), np.nan, dtype=np.float32)
                landmarks_list.append(arr)
            frame_idx += 1
    finally:
        pose.close()
        cap.release()

    if processed == 0:
        raise RuntimeError(f"No frames processed from {video_path}")

    landmarks = np.stack(landmarks_list, axis=0).astype(np.float32)
    timestamps_arr = np.array(timestamps, dtype=np.float32)

    duration_s = float(timestamps_arr[-1] - timestamps_arr[0]) if len(timestamps_arr) > 1 else 0.0
    meta = {
        "video": str(video_path),
        "fps": fps,
        "sample_fps": float(sample_fps),
        "width": width,
        "height": height,
        "aspect": float(aspect),
        "start_sec": float(start_sec),
        "end_sec": float(end_sec) if end_sec is not None else None,
        "frames_processed": int(processed),
        "frames_detected": int(detected),
        "detection_rate": float(detected / max(1, processed)),
        "duration_s": duration_s,
    }
    return landmarks, timestamps_arr, meta


def save_pose_npz(path: str | Path, landmarks: np.ndarray, timestamps: np.ndarray, meta: Dict) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    meta_json = json.dumps(meta, ensure_ascii=False)
    np.savez_compressed(
        path,
        landmarks=landmarks.astype(np.float32),
        timestamps=timestamps.astype(np.float32),
        meta_json=np.array(meta_json),
    )


def load_pose_npz(path: str | Path) -> Tuple[np.ndarray, np.ndarray, Dict]:
    data = np.load(str(path), allow_pickle=False)
    landmarks = data["landmarks"].astype(np.float32)
    timestamps = data["timestamps"].astype(np.float32)
    meta = json.loads(str(data["meta_json"].item())) if "meta_json" in data.files else {}
    return landmarks, timestamps, meta
