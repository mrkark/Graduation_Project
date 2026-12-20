"""Kinematic movement / arm / footwork features and kime (contraction) analysis.

All features are computed in torso-normalized body coordinates and designed to
be predominantly mirror-invariant. Per-kata expert statistics are stored in the
reference bank; z-scores turn deviations into interpretable diagnostics and
0-100 movement/kime subscores.
"""
from __future__ import annotations

from typing import Dict, List

import numpy as np

CORE = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]
L_SHOULDER, R_SHOULDER = 11, 12
L_ELBOW, R_ELBOW = 13, 14
L_WRIST, R_WRIST = 15, 16
L_HIP, R_HIP = 23, 24
L_KNEE, R_KNEE = 25, 26
L_ANKLE, R_ANKLE = 27, 28

MOVEMENT_FEATURE_NAMES: List[str] = [
    "motion_speed",
    "foot_step_speed",
    "foot_travel",
    "foot_sway",
    "arm_speed",
    "arm_range",
    "arm_jerk",
    "guard_height",
]

KIME_FEATURE_NAMES: List[str] = [
    "kime_burst",
    "kime_decel",
    "kime_settle",
    "kime_extension",
    "kime_stance",
    "kime_lean",
    "kime_balance",
    "kime_guard",
]

MOVEMENT_FEATURE_LABELS_RU = {
    "motion_speed": "общая динамика перемещений",
    "foot_step_speed": "скорость шагов",
    "foot_travel": "амплитуда перемещений",
    "foot_sway": "боковое раскачивание",
    "arm_speed": "скорость рук",
    "arm_range": "амплитуда рук",
    "arm_jerk": "резкость/рваность рук",
    "guard_height": "высота кистей",
}

KIME_FEATURE_LABELS_RU = {
    "kime_burst": "резкость акцента",
    "kime_decel": "торможение в финале",
    "kime_settle": "удержание формы после акцента",
    "kime_extension": "фиксация рук в кимэ",
    "kime_stance": "фиксация стойки в кимэ",
    "kime_lean": "вертикаль корпуса в кимэ",
    "kime_balance": "устойчивость в кимэ",
    "kime_guard": "положение кистей в кимэ",
}


def _smooth(v: np.ndarray, k: int = 3) -> np.ndarray:
    if len(v) < k or k <= 1:
        return v
    if k % 2 == 0:
        k += 1
    pad = k // 2
    return np.convolve(np.pad(v, (pad, pad), mode="edge"), np.ones(k) / k, mode="valid")


def _frame_positions(seq: np.ndarray) -> np.ndarray:
    return np.asarray(seq, dtype=np.float32)


def _pose_metrics_at_frames(sub: np.ndarray) -> Dict[str, float]:
    """Static posture metrics averaged over a few peak frames (N, 33, 2)."""
    l_sh, r_sh = sub[:, L_SHOULDER], sub[:, R_SHOULDER]
    l_wr, r_wr = sub[:, L_WRIST], sub[:, R_WRIST]
    l_an, r_an = sub[:, L_ANKLE], sub[:, R_ANKLE]
    arm_l = np.linalg.norm(l_wr - l_sh, axis=-1)
    arm_r = np.linalg.norm(r_wr - r_sh, axis=-1)
    ext = 0.5 * (arm_l + arm_r)
    stance = np.abs(l_an[:, 0] - r_an[:, 0])
    balance = np.abs(0.5 * (l_an[:, 0] + r_an[:, 0]))
    guard = 0.5 * (l_wr[:, 1] + r_wr[:, 1])
    sh_mid = 0.5 * (l_sh + r_sh)
    hip_mid = 0.5 * (sub[:, L_HIP] + sub[:, R_HIP])
    torso = sh_mid - hip_mid
    lean = np.degrees(np.arctan2(np.abs(torso[:, 0]), np.maximum(np.abs(torso[:, 1]), 1e-6)))
    return {
        "extension": float(np.mean(ext)),
        "stance": float(np.mean(stance)),
        "lean": float(np.mean(lean)),
        "balance": float(np.mean(balance)),
        "guard": float(np.mean(guard)),
    }


def movement_features(seq: np.ndarray) -> np.ndarray:
    """8 movement / footwork / arm kinematics features for one window (64,33,2)."""
    pos = _frame_positions(seq)
    T = len(pos)
    if T < 4:
        return np.zeros(len(MOVEMENT_FEATURE_NAMES), dtype=np.float32)
    vel = np.linalg.norm(np.diff(pos, axis=0), axis=2)  # (T-1, 33)
    core_speed = float(np.mean(vel[:, CORE])) if vel.size else 0.0

    # Footwork: ankles relative to (hip-centered) body frame
    ankle_mid = 0.5 * (pos[:, L_ANKLE] + pos[:, R_ANKLE])
    d_ank = np.linalg.norm(np.diff(ankle_mid, axis=0), axis=1)
    foot_step_speed = float(np.mean(d_ank))
    foot_travel = float(np.sum(d_ank))  # total travel amplitude across steps/weight shifts
    foot_sway = float(np.std(ankle_mid[:, 0]))

    # Arms: wrists / shoulders
    wrists = pos[:, [L_WRIST, R_WRIST], :]
    d_wrist = np.linalg.norm(np.diff(wrists, axis=0), axis=2)
    arm_speed = float(np.mean(d_wrist))
    if T >= 3:
        acc = np.diff(wrists, n=2, axis=0)
        arm_jerk = float(np.mean(np.linalg.norm(acc, axis=2)))
    else:
        arm_jerk = 0.0
    arm_ext_l = np.linalg.norm(pos[:, L_WRIST] - pos[:, L_SHOULDER], axis=1)
    arm_ext_r = np.linalg.norm(pos[:, R_WRIST] - pos[:, R_SHOULDER], axis=1)
    arm_range = 0.5 * (float(np.max(arm_ext_l) - np.min(arm_ext_l)) + float(np.max(arm_ext_r) - np.min(arm_ext_r)))
    guard_height = float(np.mean(0.5 * (pos[:, L_WRIST, 1] + pos[:, R_WRIST, 1])))

    return np.array(
        [core_speed, foot_step_speed, foot_travel, foot_sway, arm_speed, arm_range, arm_jerk, guard_height],
        dtype=np.float32,
    )


def movement_summary_dict(vec: np.ndarray) -> Dict[str, float]:
    vec = np.asarray(vec, dtype=np.float32)
    return {name: round(float(vec[i]), 4) for i, name in enumerate(MOVEMENT_FEATURE_NAMES)}


def _local_peaks(v: np.ndarray, min_dist: int = 6, max_peaks: int = 4) -> List[int]:
    n = len(v)
    if n < 3:
        return [int(np.argmax(v))] if n else []
    med = float(np.median(v))
    thr = max(float(np.percentile(v, 72)), med * 1.35)
    candidates = [
        i for i in range(1, n - 1)
        if v[i] >= v[i - 1] and v[i] > v[i + 1] and v[i] >= thr
    ]
    candidates.sort(key=lambda i: -float(v[i]))
    chosen: List[int] = []
    for idx in candidates:
        if all(abs(idx - c) >= min_dist for c in chosen):
            chosen.append(idx)
        if len(chosen) >= max_peaks:
            break
    if not chosen:
        chosen = [int(np.argmax(v))]
    return sorted(chosen)


def kime_analysis(seq: np.ndarray) -> Dict:
    """Analyse contraction sharpness and post-technique fixation for one window.

    Returns dict with feature vector (8,), core signed metrics and peak times.
    """
    pos = _frame_positions(seq)
    T = len(pos)
    if T < 8:
        zeros = np.zeros(len(KIME_FEATURE_NAMES), dtype=np.float32)
        return {"features": zeros, "peaks_sec": [], "core": {"burst": 0.0, "decel": 0.0, "settle": 0.0}}
    vel = np.linalg.norm(np.diff(pos, axis=0), axis=2)
    v = np.mean(vel[:, CORE], axis=1)  # job: core motion speed between frames
    vs = _smooth(v, 3)
    med = float(np.median(vs))
    eps = 1e-4
    peaks = _local_peaks(vs)
    burst_list, decel_list, settle_list = [], [], []
    metrics = []
    for p in peaks:
        peak_v = max(float(vs[p]), eps)
        burst = float(np.log((peak_v + eps) / (med + eps)))
        next_v = float(np.mean(vs[p + 1:min(p + 4, len(vs))])) if p + 1 < len(vs) else 0.0
        hold_v = float(np.mean(vs[p + 4:min(p + 9, len(vs))])) if p + 4 < len(vs) else next_v
        decel = float(np.clip(1.0 - next_v / peak_v, 0.0, 1.0))
        settle = float(np.clip(1.0 - hold_v / peak_v, 0.0, 1.0))
        burst_list.append(burst)
        decel_list.append(decel)
        settle_list.append(settle)
        frame_start = min(T - 1, max(0, p))
        frame_end = min(T, frame_start + 3)
        metrics.append(_pose_metrics_at_frames(pos[frame_start:frame_end]))
    feats = np.array([
        float(np.mean(burst_list)),
        float(np.mean(decel_list)),
        float(np.mean(settle_list)),
        float(np.mean([m["extension"] for m in metrics])),
        float(np.mean([m["stance"] for m in metrics])),
        float(np.mean([m["lean"] for m in metrics])),
        float(np.mean([m["balance"] for m in metrics])),
        float(np.mean([m["guard"] for m in metrics])),
    ], dtype=np.float32)
    return {
        "features": feats,
        "peaks_sec": [round(float(p) / 10.0, 2) for p in peaks],
        "core": {
            "burst": float(np.mean(burst_list)),
            "decel": float(np.mean(decel_list)),
            "settle": float(np.mean(settle_list)),
        },
    }


def kime_features(seq: np.ndarray) -> np.ndarray:
    return kime_analysis(seq)["features"].astype(np.float32)


def kime_summary_dict(vec: np.ndarray) -> Dict[str, float]:
    vec = np.asarray(vec, dtype=np.float32)
    return {name: round(float(vec[i]), 4) for i, name in enumerate(KIME_FEATURE_NAMES)}


def zscore_score(z_signed: np.ndarray, coeff: float = 0.25) -> float:
    """Map signed feature z-scores to 0-100 (same curve used for biomechanics)."""
    z = np.clip(np.abs(np.asarray(z_signed, dtype=np.float32)), 0.0, 6.0)
    mean_z = float(np.mean(z))
    return float(np.clip(100.0 * np.exp(-coeff * mean_z), 0.0, 100.0))
