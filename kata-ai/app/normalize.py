"""Pose normalization, resampling, windowing and feature preparation."""
from __future__ import annotations

from typing import Dict, List, Optional, Tuple

import numpy as np

from .config import (
    CLIP_LEN,
    CLIP_STRIDE,
    DTW_FEATURE_DIM,
    DTW_KEYPOINTS,
    DTW_TIME_POOL,
    L_HIP,
    L_SHOULDER,
    MIN_MOTION,
    MIN_VALID_RATIO,
    MODEL_FEATURE_DIM,
    MODEL_KEYPOINTS,
    MODEL_TIME_POOL,
    R_HIP,
    R_SHOULDER,
)

CORE_INDICES = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]


def _interp_missing(seq: np.ndarray, good: np.ndarray) -> np.ndarray:
    """Linearly interpolate (T, P, C) over time using frames marked in ``good``."""
    t = np.arange(len(seq), dtype=np.float64)
    good_idx = np.where(np.asarray(good, dtype=bool))[0]
    if len(good_idx) == 0:
        raise ValueError("No valid frames to interpolate")
    good_t = t[good_idx]
    out = seq.copy()
    for p in range(seq.shape[1]):
        for c in range(seq.shape[2]):
            vals = seq[good_idx, p, c]
            if not np.all(np.isfinite(vals)):
                finite = np.isfinite(vals)
                if not np.any(finite):
                    vals = np.zeros_like(vals)
                else:
                    vals = np.interp(good_t, good_t[finite], vals[finite])
            out[:, p, c] = np.interp(t, good_t, vals)
    return out


def _smooth_seq(seq: np.ndarray) -> np.ndarray:
    if len(seq) < 3:
        return seq
    padded = np.pad(seq, ((1, 1), (0, 0), (0, 0)), mode="edge")
    return 0.25 * padded[:-2] + 0.5 * padded[1:-1] + 0.25 * padded[2:]


def normalize_sequence(
    landmarks: np.ndarray,
    aspect: float = 1.0,
    min_visibility: float = 0.3,
    smooth: bool = True,
    yaw_deg: float = 0.0,
) -> Tuple[Optional[np.ndarray], np.ndarray, Dict]:
    """Normalize raw MediaPipe landmarks to body-centric isotropic coordinates.

    Coordinates: origin = mid-hip, +x right, +y up, scale = torso length
    (mid-shoulder -> mid-hip distance). Missing frames are interpolated along time.
    ``yaw_deg`` rotates the 3D pose (using MediaPipe x,y,z) around the vertical
    axis before orthographic projection, which is used for viewpoint
    augmentation / 45-degree camera compensation.
    Returns (seq[T,33,2] or None, valid_mask[T], info).
    """
    landmarks = np.asarray(landmarks, dtype=np.float64)
    if landmarks.ndim != 3 or landmarks.shape[1] != 33 or landmarks.shape[2] < 4:
        raise ValueError(f"Expected landmarks shape (T,33,4), got {landmarks.shape}")

    T = landmarks.shape[0]
    vis = landmarks[:, :, 3]
    x_img = landmarks[:, :, 0] * float(aspect)
    y_img = -landmarks[:, :, 1]
    if abs(float(yaw_deg)) > 1e-6 and landmarks.shape[2] >= 3:
        z_raw = landmarks[:, :, 2]
        z_img = -np.where(np.isfinite(z_raw), z_raw, 0.0) * float(aspect)
        th = np.deg2rad(float(yaw_deg))
        c, s = float(np.cos(th)), float(np.sin(th))
        x_img = x_img * c + z_img * s
    xy_raw = np.stack([x_img, y_img], axis=-1)

    vis_core = vis[:, CORE_INDICES]
    finite_vis = np.isfinite(vis_core)
    vis_counts = finite_vis.sum(axis=1)
    vis_sum = np.where(finite_vis, vis_core, 0.0).sum(axis=1)
    core_vis = np.where(vis_counts > 0, vis_sum / np.maximum(vis_counts, 1), np.nan)
    finite_xy = np.isfinite(xy_raw).all(axis=(1, 2))
    valid = np.isfinite(core_vis) & (core_vis >= min_visibility) & finite_xy

    if not np.any(valid):
        return None, valid, {"valid_ratio": 0.0, "valid_frames": 0}

    # Remove non-finite values before interpolation using only good frames
    safe_xy = xy_raw.copy()
    bad_frames = ~valid
    if np.any(bad_frames):
        # First fill non-finite values in good frames as well if any
        safe_xy[bad_frames] = np.nan
    frame_finite = np.isfinite(safe_xy).all(axis=(1, 2))
    good = valid & frame_finite
    if not np.any(good):
        return None, valid, {"valid_ratio": 0.0, "valid_frames": 0}
    filled = _interp_missing(safe_xy, good)

    hip = 0.5 * (filled[:, L_HIP] + filled[:, R_HIP])
    shoulder = 0.5 * (filled[:, L_SHOULDER] + filled[:, R_SHOULDER])
    torso = shoulder - hip
    torso_len = np.linalg.norm(torso, axis=1)
    torso_len = np.where(torso_len > 1e-4, torso_len, np.nan)
    if np.all(~np.isfinite(torso_len)):
        return None, valid, {"valid_ratio": 0.0, "valid_frames": 0}
    t_idx = np.arange(T)
    good_torso = np.isfinite(torso_len)
    torso_len = np.interp(t_idx, t_idx[good_torso], torso_len[good_torso])
    torso_len = np.maximum(torso_len, 0.05)  # in image-height units before scaling

    seq = (filled - hip[:, None, :]) / torso_len[:, None, None]
    seq = np.nan_to_num(seq, nan=0.0, posinf=0.0, neginf=0.0)
    seq = np.clip(seq, -8.0, 8.0)
    if smooth:
        seq = _smooth_seq(seq)

    info = {
        "valid_ratio": float(np.mean(valid)),
        "valid_frames": int(np.sum(valid)),
        "total_frames": int(T),
    }
    return seq.astype(np.float32), valid.astype(bool), info


def resample_to_fps(
    seq: np.ndarray,
    valid: np.ndarray,
    timestamps: np.ndarray,
    target_fps: float = 10.0,
) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Resample a variable-length pose sequence to a uniform ``target_fps`` timeline."""
    seq = np.asarray(seq, dtype=np.float32)
    timestamps = np.asarray(timestamps, dtype=np.float64)
    valid = np.asarray(valid, dtype=bool)
    if len(seq) == 0:
        return seq, valid, np.array([], dtype=np.float32)
    if len(seq) == 1:
        return seq, valid, np.array([0.0], dtype=np.float32)

    t0 = float(timestamps[0])
    t1 = float(timestamps[-1])
    duration = max(t1 - t0, 1.0 / target_fps)
    n = max(1, int(np.floor(duration * target_fps)) + 1)
    new_t = np.arange(n, dtype=np.float64) / target_fps + t0

    idx_f = np.interp(new_t, timestamps, np.arange(len(timestamps), dtype=np.float64))
    i0 = np.floor(idx_f).astype(int)
    i1 = np.minimum(i0 + 1, len(seq) - 1)
    alpha = (idx_f - i0).astype(np.float32)
    new_seq = seq[i0] * (1.0 - alpha)[:, None, None] + seq[i1] * alpha[:, None, None]
    new_valid = valid[np.rint(idx_f).astype(int)]
    return new_seq.astype(np.float32), new_valid.astype(bool), new_t.astype(np.float32)


def resample_sequence(seq: np.ndarray, target_len: int) -> np.ndarray:
    """Uniformly resample a sequence to a fixed number of frames."""
    seq = np.asarray(seq, dtype=np.float32)
    if len(seq) == target_len:
        return seq
    if len(seq) == 1:
        return np.repeat(seq, target_len, axis=0)
    x_old = np.linspace(0.0, 1.0, len(seq))
    x_new = np.linspace(0.0, 1.0, target_len)
    flat = seq.reshape(len(seq), -1)
    out = np.empty((target_len, flat.shape[1]), dtype=np.float32)
    for i in range(flat.shape[1]):
        out[:, i] = np.interp(x_new, x_old, flat[:, i])
    return out.reshape((target_len,) + seq.shape[1:])


def mirror_sequence(seq: np.ndarray) -> np.ndarray:
    out = np.array(seq, dtype=np.float32, copy=True)
    out[..., 0] *= -1.0
    return out


def pool_time(seq: np.ndarray, factor: int) -> np.ndarray:
    if factor <= 1:
        return seq
    T = (len(seq) // factor) * factor
    if T == 0:
        return seq
    trimmed = seq[:T]
    return trimmed.reshape((T // factor, factor) + seq.shape[1:]).mean(axis=1).astype(np.float32)


def model_input(seq_window: np.ndarray, mirror: bool = False) -> np.ndarray:
    """Flatten a CLIP_LEN pose window into the autoencoder input vector."""
    seq = mirror_sequence(seq_window) if mirror else np.asarray(seq_window, dtype=np.float32)
    x = pool_time(seq, MODEL_TIME_POOL)
    x = x[:, MODEL_KEYPOINTS, :]  # (T', 23, 2)
    vec = x.reshape(-1).astype(np.float32)
    if vec.shape[0] != MODEL_FEATURE_DIM * (CLIP_LEN // MODEL_TIME_POOL):
        # Defensive resample if a caller passed a non-standard window length
        x = resample_sequence(x, CLIP_LEN // MODEL_TIME_POOL)
        vec = x.reshape(-1).astype(np.float32)
    return vec


def dtw_features(seq_window: np.ndarray, mirror: bool = False) -> np.ndarray:
    """Reduced per-frame feature sequence for DTW template matching."""
    seq = mirror_sequence(seq_window) if mirror else np.asarray(seq_window, dtype=np.float32)
    x = pool_time(seq, DTW_TIME_POOL)
    x = x[:, DTW_KEYPOINTS, :]
    return x.reshape(len(x), DTW_FEATURE_DIM).astype(np.float32)


def motion_energy(seq_window: np.ndarray) -> float:
    core = np.asarray(seq_window, dtype=np.float32)[:, CORE_INDICES, :]
    if len(core) < 2:
        return 0.0
    diffs = np.linalg.norm(np.diff(core, axis=0), axis=2)
    return float(np.mean(diffs))


def make_windows(
    seq: np.ndarray,
    valid: np.ndarray,
    clip_len: int = CLIP_LEN,
    stride: int = CLIP_STRIDE,
    min_valid_ratio: float = MIN_VALID_RATIO,
    min_motion: float = MIN_MOTION,
) -> List[Dict]:
    """Slice a normalized pose sequence into overlapping fixed-length windows."""
    T = len(seq)
    windows: List[Dict] = []
    if T < clip_len:
        if T < max(8, clip_len // 4):
            return []
        # Pad short clips by edge repetition only if mostly valid
        vr = float(np.mean(valid)) if len(valid) else 0.0
        if vr < min_valid_ratio:
            return []
        padded = np.concatenate([seq, np.repeat(seq[-1:], clip_len - T, axis=0)], axis=0)
        valid_p = np.concatenate([valid, np.repeat(valid[-1:], clip_len - T)])
        me = motion_energy(padded)
        if me >= min_motion:
            windows.append({
                "start": 0,
                "seq": padded.astype(np.float32),
                "valid_ratio": vr,
                "motion": me,
            })
        return windows

    for start in range(0, T - clip_len + 1, stride):
        w_valid = valid[start:start + clip_len]
        vr = float(np.mean(w_valid))
        if vr < min_valid_ratio:
            continue
        w_seq = seq[start:start + clip_len]
        me = motion_energy(w_seq)
        if me < min_motion:
            continue
        windows.append({
            "start": int(start),
            "seq": w_seq.astype(np.float32),
            "valid_ratio": vr,
            "motion": me,
        })
    return windows
