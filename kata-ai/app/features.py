"""Biomechanical features and interpretable scoring helpers."""
from __future__ import annotations

from typing import Dict, List, Tuple

import numpy as np

from .config import (
    L_ANKLE,
    L_ELBOW,
    L_HIP,
    L_KNEE,
    L_SHOULDER,
    L_WRIST,
    R_ANKLE,
    R_ELBOW,
    R_HIP,
    R_KNEE,
    R_SHOULDER,
    R_WRIST,
)

FEATURE_NAMES = [
    "elbow_l",
    "elbow_r",
    "knee_l",
    "knee_r",
    "torso_lean",
    "stance_width",
    "hip_height",
    "wrist_l",
    "wrist_r",
    "arm_ext_l",
    "arm_ext_r",
    "ankle_diff",
    "balance_x",
    "shoulder_width",
]

FEATURE_LABELS_RU = {
    "elbow_l": "угол левого локтя",
    "elbow_r": "угол правого локтя",
    "knee_l": "глубина левого колена",
    "knee_r": "глубина правого колена",
    "torso_lean": "наклон корпуса",
    "stance_width": "ширина стойки",
    "hip_height": "высота таза",
    "wrist_l": "высота левой кисти",
    "wrist_r": "высота правой кисти",
    "arm_ext_l": "вынос левой руки",
    "arm_ext_r": "вынос правой руки",
    "ankle_diff": "перепад стоп (баланс)",
    "balance_x": "центр тяжести над опорой",
    "shoulder_width": "раскрытие плечевого пояса",
}

FEATURE_GROUPS = {
    "posture": ["torso_lean", "hip_height", "balance_x"],
    "stances": ["knee_l", "knee_r", "stance_width", "hip_height"],
    "arms": ["elbow_l", "elbow_r", "wrist_l", "wrist_r", "arm_ext_l", "arm_ext_r"],
    "balance": ["ankle_diff", "balance_x", "torso_lean"],
}


def _angle_deg(a: np.ndarray, b: np.ndarray, c: np.ndarray) -> np.ndarray:
    """Angle ABC at vertex B for arrays of shape (T, 2)."""
    ba = a - b
    bc = c - b
    denom = np.linalg.norm(ba, axis=-1) * np.linalg.norm(bc, axis=-1)
    denom = np.maximum(denom, 1e-6)
    cos = np.clip(np.sum(ba * bc, axis=-1) / denom, -1.0, 1.0)
    return np.degrees(np.arccos(cos))


def compute_biomech_series(seq: np.ndarray) -> np.ndarray:
    """Return (T, 14) biomechanical feature series for a normalized sequence (T,33,2)."""
    seq = np.asarray(seq, dtype=np.float32)
    T = len(seq)

    def p(idx: int) -> np.ndarray:
        return seq[:, idx, :]

    l_sh, r_sh = p(L_SHOULDER), p(R_SHOULDER)
    l_el, r_el = p(L_ELBOW), p(R_ELBOW)
    l_wr, r_wr = p(L_WRIST), p(R_WRIST)
    l_hip, r_hip = p(L_HIP), p(R_HIP)
    l_kn, r_kn = p(L_KNEE), p(R_KNEE)
    l_an, r_an = p(L_ANKLE), p(R_ANKLE)

    elbow_l = _angle_deg(l_sh, l_el, l_wr)
    elbow_r = _angle_deg(r_sh, r_el, r_wr)
    knee_l = _angle_deg(l_hip, l_kn, l_an)
    knee_r = _angle_deg(r_hip, r_kn, r_an)

    sh_mid = 0.5 * (l_sh + r_sh)
    hip_mid = 0.5 * (l_hip + r_hip)
    # Origin is mid-hip, +y is up; torso lean is absolute angle from vertical
    torso_vec = sh_mid - hip_mid
    torso_lean = np.degrees(np.arctan2(np.abs(torso_vec[:, 0]), np.maximum(np.abs(torso_vec[:, 1]), 1e-6)))

    stance_width = np.abs(l_an[:, 0] - r_an[:, 0])
    hip_height = 0.5 * (l_an[:, 1] + r_an[:, 1]) * -1.0  # ankle y is negative -> height in torso units
    wrist_l = l_wr[:, 1]
    wrist_r = r_wr[:, 1]
    arm_ext_l = np.linalg.norm(l_wr - l_sh, axis=-1)
    arm_ext_r = np.linalg.norm(r_wr - r_sh, axis=-1)
    ankle_diff = np.abs(l_an[:, 1] - r_an[:, 1])
    balance_x = np.abs(0.5 * (l_an[:, 0] + r_an[:, 0]))
    shoulder_width = np.abs(l_sh[:, 0] - r_sh[:, 0])

    feats = np.stack(
        [
            elbow_l,
            elbow_r,
            knee_l,
            knee_r,
            torso_lean,
            stance_width,
            hip_height,
            wrist_l,
            wrist_r,
            arm_ext_l,
            arm_ext_r,
            ankle_diff,
            balance_x,
            shoulder_width,
        ],
        axis=1,
    )
    feats = np.nan_to_num(feats, nan=0.0, posinf=0.0, neginf=0.0)
    return feats.astype(np.float32)


def biomech_summary(seq: np.ndarray) -> np.ndarray:
    """Mean biomechanical feature vector (14,) for a window."""
    series = compute_biomech_series(seq)
    return np.mean(series, axis=0).astype(np.float32)


def biomech_group_scores(summary: np.ndarray, ref_mean: np.ndarray, ref_std: np.ndarray) -> Dict:
    """Interpretable 0-100 scores from z-scores relative to expert reference stats."""
    eps = 1e-4
    z_signed = (summary - ref_mean) / np.maximum(ref_std, eps)
    z = np.clip(np.abs(z_signed), 0.0, 6.0)
    name_to_idx = {n: i for i, n in enumerate(FEATURE_NAMES)}
    groups = {}
    for group, names in FEATURE_GROUPS.items():
        idxs = [name_to_idx[n] for n in names]
        mean_z = float(np.mean(z[idxs]))
        # 0 std -> 100; 1 std -> ~78; 2 std -> ~61; 3 std -> ~47
        groups[group] = float(np.clip(100.0 * np.exp(-0.25 * mean_z), 0.0, 100.0))
    overall = float(np.mean(list(groups.values())))
    # worst features for human-readable feedback
    worst = sorted(
        [(float(z[i]), FEATURE_NAMES[i]) for i in range(len(FEATURE_NAMES))],
        reverse=True,
    )
    return {
        "groups": {k: round(v, 1) for k, v in groups.items()},
        "overall": round(overall, 1),
        "z_scores": {FEATURE_NAMES[i]: round(float(z[i]), 2) for i in range(len(FEATURE_NAMES))},
        "z_signed": {FEATURE_NAMES[i]: round(float(z_signed[i]), 2) for i in range(len(FEATURE_NAMES))},
        "worst": [(name, round(val, 2)) for val, name in worst[:5]],
    }


def feedback_from_biomech(score_info: Dict, threshold: float = 1.4) -> List[str]:
    """Generate concise Russian coaching hints based on excess z-scores."""
    tips: List[str] = []
    z = score_info.get("z_scores", {})
    mapping = {
        "torso_lean": "Следите за вертикалью корпуса: заметен лишний наклон вперёд/в сторону.",
        "hip_height": "Стойка недостаточно глубокая: таз завышен относительно эталонной биомеханики.",
        "knee_l": "Проверьте глубину и направление левого колена в стойке.",
        "knee_r": "Проверьте глубину и направление правого колена в стойке.",
        "stance_width": "Ширина стойки заметно отличается от эталонной.",
        "elbow_l": "Угол левого локтя отличается от эталона — проверьте форму руки.",
        "elbow_r": "Угол правого локтя отличается от эталона — проверьте форму руки.",
        "wrist_l": "Положение левой кисти по высоте отличается от эталонного.",
        "wrist_r": "Положение правой кисти по высоте отличается от эталонного.",
        "arm_ext_l": "Левая рука недостаточно вынесена/согнута относительно эталона.",
        "arm_ext_r": "Правая рука недостаточно вынесена/согнута относительно эталона.",
        "ankle_diff": "Есть перепад стоп — возможна потеря равновесия на одной ноге.",
        "balance_x": "Центр тяжести смещён относительно опоры — проверьте устойчивость.",
        "shoulder_width": "Плечевой пояс раскрыт иначе, чем в эталонном движении.",
    }
    z_items = sorted(z.items(), key=lambda kv: kv[1], reverse=True)
    for name, val in z_items:
        if len(tips) >= 4:
            break
        if val >= threshold and name in mapping:
            tips.append(mapping[name])
    if not tips:
        tips.append("Ключевые биомеханические показатели близки к экспертной выборке.")
    return tips
