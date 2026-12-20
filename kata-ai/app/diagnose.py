"""Structured diagnostics: kata-scheme deviations and execution flaws.

Scheme analysis aligns the whole-video pose sequence with the expert templates of
the resolved kata by DTW and localizes intervals where the movement diverges
(from the reference phase point of view as well). Execution diagnostics use
signed biomechanical z-scores per window plus autoencoder/template scores and
merge them into concrete time-ranged issues with Russian coaching hints.

Note: without step-level annotation of katas, the scheme module reports *time
intervals and reference phase %* ("where and how strongly the performance
diverges from the reference"), not the names of individual waza.
"""
from __future__ import annotations

from typing import Dict, List, Optional, Tuple

import numpy as np

from .config import DTW_KEYPOINTS, FULL_SEQ_LEN
from .features import FEATURE_NAMES
from .kinematics import KIME_FEATURE_NAMES, MOVEMENT_FEATURE_NAMES
from .normalize import mirror_sequence, resample_sequence

SEVERITY_RANK = {"low": 0, "medium": 1, "high": 2}

# code -> (title used in messages, recommendation)
EXECUTION_CODES: Dict[str, Tuple[str, str]] = {
    "stance_too_narrow": (
        "стойка уже эталонной",
        "Проверьте ширину стойки: разведите стопы и колени до эталонного положения.",
    ),
    "stance_too_wide": (
        "стойка шире эталонной",
        "Проверьте ширину стойки: возможно, стопы расставлены слишком широко.",
    ),
    "stance_too_shallow": (
        "таз завышен, стойка менее глубокая, чем в эталоне",
        "Углубите стойку: опустите таз, сохраняя корпус вертикальным.",
    ),
    "stance_too_deep": (
        "таз ниже эталонного уровня, стойка глубже эталона",
        "Проверьте высоту таза и устойчивость: стойка может быть чрезмерно низкой для этого ката.",
    ),
    "torso_lean": (
        "избыточный наклон корпуса относительно эталона",
        "Держите корпус вертикальнее, не заваливайтесь вперёд или в сторону.",
    ),
    "elbow_l_bent": (
        "левый локоть сильнее согнут, чем в эталоне",
        "Проверьте форму левой руки: раскройте локоть до эталонного угла.",
    ),
    "elbow_l_open": (
        "левый локоть раскрыт сильнее, чем в эталоне",
        "Проверьте форму левой руки: возможно, не хватает сгиба и фиксации локтя.",
    ),
    "elbow_r_bent": (
        "правый локоть сильнее согнут, чем в эталоне",
        "Проверьте форму правой руки: раскройте локоть до эталонного угла.",
    ),
    "elbow_r_open": (
        "правый локоть раскрыт сильнее, чем в эталоне",
        "Проверьте форму правой руки: возможно, не хватает сгиба и фиксации локтя.",
    ),
    "wrist_l_low": (
        "левая кисть ниже эталонного положения",
        "Поднимите и зафиксируйте левую кисть на эталонной высоте.",
    ),
    "wrist_l_high": (
        "левая кисть выше эталонного положения",
        "Опустите и зафиксируйте левую кисть на эталонной высоте.",
    ),
    "wrist_r_low": (
        "правая кисть ниже эталонного положения",
        "Поднимите и зафиксируйте правую кисть на эталонной высоте.",
    ),
    "wrist_r_high": (
        "правая кисть выше эталонного положения",
        "Опустите и зафиксируйте правую кисть на эталонной высоте.",
    ),
    "arm_l_not_extended": (
        "левая рука недостаточно вынесена или согнута",
        "Проверьте вынос и фиксацию левой руки.",
    ),
    "arm_l_overextended": (
        "левая рука вынесена дальше эталона",
        "Скорректируйте амплитуду левой руки.",
    ),
    "arm_r_not_extended": (
        "правая рука недостаточно вынесена или согнута",
        "Проверьте вынос и фиксацию правой руки.",
    ),
    "arm_r_overextended": (
        "правая рука вынесена дальше эталона",
        "Скорректируйте амплитуду правой руки.",
    ),
    "balance_ankle_diff": (
        "заметный перепад стоп — возможна потеря равновесия",
        "Проверьте равновесие и устойчивую опору обеими стопами.",
    ),
    "balance_shift": (
        "центр тяжести смещён относительно опоры",
        "Контролируйте перенос веса и положение таза над опорой.",
    ),
    "shoulders_narrow": (
        "плечевой пояс уже эталонного",
        "Раскройте плечи и грудную клетку.",
    ),
    "shoulders_wide": (
        "плечевой пояс шире эталонного",
        "Проверьте положение плеч и рук относительно эталона.",
    ),
    "knee_l_more_bent": (
        "левое колено согнуто сильнее эталона",
        "Проверьте глубину и направление левого колена.",
    ),
    "knee_l_straighter": (
        "левая нога прямее, чем в эталоне",
        "Проверьте сгиб левого колена и глубину стойки.",
    ),
    "knee_r_more_bent": (
        "правое колено согнуто сильнее эталона",
        "Проверьте глубину и направление правого колена.",
    ),
    "knee_r_straighter": (
        "правая нога прямее, чем в эталоне",
        "Проверьте сгиб правого колена и глубину стойки.",
    ),
    "motion_atypical": (
        "пластика и амплитуда движений нетипичны для экспертного исполнения (возможна потеря формы или сбой трекинга)",
        "Проверьте амплитуду, глубину стоек и плавность переходов; убедитесь, что в кадре один спортсмен и хороший ракурс.",
    ),
    "trajectory_timing_mismatch": (
        "траектория и тайминг фаз расходятся с эталонными окнами ката",
        "Сверьте ключевые позиции и переходы этого фрагмента с эталонным видео.",
    ),
    # Movement / footwork / arms (engineered kinematic features)
    "short_footwork": (
        "амплитуда перемещений и шагов меньше эталонной",
        "Увеличьте длину шагов и полноту переноса веса: пройдите фрагмент в спокойном темпе, контролируя дистанцию шага.",
    ),
    "excessive_footwork": (
        "перемещения избыточно широкие по сравнению с эталоном",
        "Сократите лишнюю амплитуду шагов и держите центр тяжести под контролем.",
    ),
    "footwork_sway": (
        "заметное боковое раскачивание при перемещениях",
        "Контролируйте устойчивость таза и стоп: избегайте раскачивания корпуса в стороны между шагами.",
    ),
    "slow_movement": (
        "общая динамика перемещений ниже эталонной",
        "Работайте над своевременностью переходов: сохраняйте темп и не задерживайтесь в промежуточных фазах.",
    ),
    "slow_arms": (
        "руки движутся медленнее эталонного темпа",
        "Следите за своевременным выносом и возвратом рук вместе с шагом и разворотом корпуса.",
    ),
    "arm_motion_excessive": (
        "движения рук избыточно активны или размашисты",
        "Уберите лишние замахи и колебания рук: сохраняйте траекторию и фиксацию в ключевых позициях.",
    ),
    "small_arm_amplitude": (
        "амплитуда движений рук меньше эталонной",
        "Полнее выносите и раскрывайте руки в блоках и ударах, не сокращая траекторию.",
    ),
    "overextended_arm_amplitude": (
        "амплитуда рук избыточна относительно эталона",
        "Скорректируйте амплитуду рук: не выводите кисти и локти за эталонную траекторию.",
    ),
    "jerky_arm_motion": (
        "рваная траектория рук — лишние рывки и колебания",
        "Сделайте траекторию рук плавной до акцента: избегайте мелких подёргиваний и потери формы локтя.",
    ),
    "guard_dropped": (
        "кисти рук опущены ниже эталонного уровня",
        "Держите кисти и предплечья на эталонной высоте в защитных и промежуточных фазах.",
    ),
    # Kime — contraction / fixation quality
    "weak_kime": (
        "кимэ выражено недостаточно: финальный акцент и фиксация формы смазаны",
        "Добавьте резкое ускорение к конечной точке и короткое жёсткое удержание формы (контроль таза, стойки и рук) после акцента.",
    ),
}

# Signed biomech feature deviations -> (code for low z, code for high z)
FEATURE_ISSUE_CODES: Dict[str, Tuple[Optional[str], Optional[str]]] = {
    "stance_width": ("stance_too_narrow", "stance_too_wide"),
    "hip_height": ("stance_too_deep", "stance_too_shallow"),
    "torso_lean": (None, "torso_lean"),
    "elbow_l": ("elbow_l_bent", "elbow_l_open"),
    "elbow_r": ("elbow_r_bent", "elbow_r_open"),
    "wrist_l": ("wrist_l_low", "wrist_l_high"),
    "wrist_r": ("wrist_r_low", "wrist_r_high"),
    "arm_ext_l": ("arm_l_not_extended", "arm_l_overextended"),
    "arm_ext_r": ("arm_r_not_extended", "arm_r_overextended"),
    "ankle_diff": (None, "balance_ankle_diff"),
    "balance_x": (None, "balance_shift"),
    "shoulder_width": ("shoulders_narrow", "shoulders_wide"),
    "knee_l": ("knee_l_more_bent", "knee_l_straighter"),
    "knee_r": ("knee_r_more_bent", "knee_r_straighter"),
}


# --------------------------------------------------------------------------- #
# DTW alignment utilities
# --------------------------------------------------------------------------- #
def _pair_cost(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    diff = a[:, None, :] - b[None, :, :]
    return np.sqrt(np.sum(diff * diff, axis=2)).astype(np.float64)


def _dtw_dist(a: np.ndarray, b: np.ndarray) -> float:
    cost = _pair_cost(a, b)
    n, m = cost.shape
    if n == 0 or m == 0:
        return float("inf")
    dp = np.full((n + 1, m + 1), np.inf, dtype=np.float64)
    dp[0, 0] = 0.0
    for i in range(1, n + 1):
        prev = dp[i - 1]
        row = dp[i]
        cr = cost[i - 1]
        for j in range(1, m + 1):
            v = cr[j - 1] + min(prev[j], row[j - 1], prev[j - 1])
            row[j] = v
    return float(dp[n, m] / (n + m))


def dtw_align(a: np.ndarray, b: np.ndarray) -> Tuple[List[Tuple[int, int]], np.ndarray, float]:
    """Return DTW warping path, local cost matrix and normalized distance."""
    cost = _pair_cost(a, b)
    n, m = cost.shape
    if n == 0 or m == 0:
        return [], cost, float("inf")
    dp = np.full((n + 1, m + 1), np.inf, dtype=np.float64)
    dp[0, 0] = 0.0
    choice = np.zeros((n, m), dtype=np.int8)
    for i in range(1, n + 1):
        prev = dp[i - 1]
        row = dp[i]
        cr = cost[i - 1]
        for j in range(1, m + 1):
            a0 = prev[j - 1]
            a1 = prev[j]
            a2 = row[j - 1]
            if a0 <= a1 and a0 <= a2:
                k, v = 0, a0
            elif a1 <= a2:
                k, v = 1, a1
            else:
                k, v = 2, a2
            row[j] = v + cr[j - 1]
            choice[i - 1, j - 1] = k
    i, j = n - 1, m - 1
    path = [(i, j)]
    while i > 0 or j > 0:
        k = int(choice[i, j])
        if k == 0:
            i -= 1
            j -= 1
        elif k == 1:
            i -= 1
        else:
            j -= 1
        path.append((i, j))
    path.reverse()
    return path, cost, float(dp[n, m] / (n + m))


def _full_feat(seq: np.ndarray, valid: np.ndarray, mirror: bool = False) -> np.ndarray:
    idx = np.where(valid)[0]
    s = seq[idx[0]:idx[-1] + 1] if len(idx) >= 8 else seq
    s = resample_sequence(s, FULL_SEQ_LEN)
    if mirror:
        s = mirror_sequence(s)
    return s[:, DTW_KEYPOINTS, :].reshape(FULL_SEQ_LEN, -1).astype(np.float32)


def _intervals(mask: np.ndarray) -> List[Tuple[int, int]]:
    out: List[Tuple[int, int]] = []
    st = None
    for i, v in enumerate(mask.tolist()):
        if v and st is None:
            st = i
        if not v and st is not None:
            out.append((st, i - 1))
            st = None
    if st is not None:
        out.append((st, len(mask) - 1))
    return out


def _merge_intervals(intervals: List[Tuple[int, int]], gap: int = 2, min_len: int = 3) -> List[Tuple[int, int]]:
    merged: List[Tuple[int, int]] = []
    for a, b in intervals:
        if merged and a - merged[-1][1] <= gap:
            merged[-1] = (merged[-1][0], b)
        else:
            merged.append((a, b))
    return [(a, b) for a, b in merged if b - a + 1 >= min_len]


# --------------------------------------------------------------------------- #
# Scheme diagnostics
# --------------------------------------------------------------------------- #
def analyze_scheme(
    seq: np.ndarray,
    valid: np.ndarray,
    bank,
    class_idx: int,
    fps: float,
    full_score: float,
    full_dist: float,
    kata_source: str = "auto",
    pred_idx: Optional[int] = None,
) -> Tuple[List[Dict], Dict]:
    """Localize where the whole-video performance diverges from kata templates.

    Returns ``(scheme_issues, scheme_analysis_meta)``.
    """
    seq = np.asarray(seq, dtype=np.float32)
    valid = np.asarray(valid, dtype=bool)
    idx = np.where(valid)[0]
    n_seq = len(seq)
    if len(idx) >= 2:
        active_start = float(idx[0]) / fps
        active_end = float(idx[-1]) / fps
    else:
        active_start, active_end = 0.0, float(n_seq) / fps
    active_dur = max(active_end - active_start, 1.0 / fps)

    kata_name = bank.classes[class_idx]
    meta: Dict = {
        "reference_kata": kata_name,
        "full_sequence_distance": round(float(full_dist), 4),
        "full_sequence_score": round(float(full_score), 1),
        "calibration_p50": round(float(bank.full_p50), 4),
        "calibration_p90": round(float(bank.full_p90), 4),
        "templates_compared": 0,
        "localized_segments": 0,
        "method": (
            "DTW-выравнивание всей pose-последовательности с эталонами выбранного ката; "
            "отклонения схемы локализуются по времени и фазе эталона (%), без названий отдельных приёмов."
        ),
    }
    if bank.full_feats is None or bank.full_katas is None:
        return [], meta

    template_ids = np.where(bank.full_katas == kata_name)[0]
    meta["templates_compared"] = int(len(template_ids))
    if len(template_ids) == 0:
        return [], meta

    f = _full_feat(seq, valid, mirror=False)
    fm = _full_feat(seq, valid, mirror=True)
    best = None
    for ri in template_ids:
        ref = bank.full_feats[int(ri)]
        d0 = _dtw_dist(f, ref)
        d1 = _dtw_dist(fm, ref)
        cand = (d0, int(ri), False) if d0 <= d1 else (d1, int(ri), True)
        if best is None or cand[0] < best[0]:
            best = cand
    _, best_ri, use_mirror = best
    query = fm if use_mirror else f
    template = bank.full_feats[int(best_ri)]
    path, cost, dist = dtw_align(query, template)
    if not path:
        return [], meta

    n = len(query)
    m = len(template)
    q_cost = np.zeros(n, dtype=np.float64)
    q_cnt = np.zeros(n, dtype=np.float64)
    q_phase = np.zeros(n, dtype=np.float64)
    for i, j in path:
        q_cost[i] += cost[i, j]
        q_cnt[i] += 1.0
        q_phase[i] += (j / max(1, m - 1)) * 100.0
    q_cost /= np.maximum(q_cnt, 1.0)
    q_phase /= np.maximum(q_cnt, 1.0)
    # Smooth local deviation curve (7 frames ≈ 5% of the sequence)
    k = min(7, n if n % 2 == 1 else n - 1)
    k = max(1, k)
    if k > 1:
        padded = np.pad(q_cost, (k // 2, k // 2), mode="edge")
        smooth = np.convolve(padded, np.ones(k) / k, mode="valid")
    else:
        smooth = q_cost
    med = float(np.median(smooth))
    if med < 1e-5:
        med = float(np.mean(smooth)) if np.mean(smooth) > 1e-5 else 1e-5

    issues: List[Dict] = []

    # Global scheme mismatch
    if full_score < 60.0 or full_dist > bank.full_p90:
        sev = "high" if full_score < 35.0 else "medium"
        if kata_source == "specified":
            msg = (
                f"Полная последовательность движений заметно расходится с эталоном ката «{kata_name}»: "
                "возможны пропуск, перестановка или искажение фрагментов схемы, либо выбрано другое ката."
            )
            rec = "Сверьте видео с эталонным исполнением ката целиком; при необходимости проверьте параметр kata."
        else:
            msg = (
                f"Полная последовательность движений заметно расходится с эталоном ката «{kata_name}»: "
                "проверьте правильность схемы, ракурс и полноту записи."
            )
            rec = "Сверьте видео с эталонным исполнением ката целиком."
        issues.append({
            "type": "scheme",
            "code": "scheme_global_mismatch",
            "severity": sev,
            "start_sec": round(active_start, 2),
            "end_sec": round(active_end, 2),
            "phase_pct": [0.0, 100.0],
            "message": msg,
            "recommendation": rec,
            "metrics": {
                "full_sequence_score": round(float(full_score), 1),
                "dtw_distance": round(float(full_dist), 4),
                "dtw_p50": round(float(bank.full_p50), 4),
                "dtw_p90": round(float(bank.full_p90), 4),
            },
        })

    # Localized divergence intervals (ignore first/last ~5% for bow/cut differences)
    edge = 6
    thr = max(med * 1.8, 0.8)
    frames = np.arange(n)
    mask = (smooth > thr) & (frames >= edge) & (frames <= n - 1 - edge)
    local_ints = _merge_intervals(_intervals(mask), gap=2, min_len=4)
    candidates = []
    for a, b in local_ints:
        seg = smooth[a:b + 1]
        peak_cost = float(seg.max())
        peak_rel = peak_cost / med
        p0 = float(q_phase[a])
        p1 = float(q_phase[b])
        if p1 < p0:
            p0, p1 = p1, p0
        t0 = active_start + (a / max(1, n - 1)) * active_dur
        t1 = active_start + (b / max(1, n - 1)) * active_dur
        if t1 - t0 < 0.4:
            continue
        if peak_rel >= 4.5 or (full_score < 45.0 and peak_rel >= 2.0):
            sev = "high"
        elif peak_rel >= 2.8 or (full_score < 60.0 and peak_rel >= 2.0):
            sev = "medium"
        else:
            sev = "low"
        candidates.append({
            "type": "scheme",
            "code": "scheme_local_divergence",
            "severity": sev,
            "start_sec": round(t0, 2),
            "end_sec": round(t1, 2),
            "phase_pct": [round(p0, 1), round(p1, 1)],
            "message": (
                f"Участок {t0:.1f}–{t1:.1f} с (≈{p0:.0f}–{p1:.0f}% эталона) заметно расходится с эталоном ката "
                f"«{kata_name}»: проверьте правильность последовательности шагов, поворотов и стоек на этом фрагменте."
            ),
            "recommendation": (
                "Сверьте этот фрагмент с эталонным видео: возможно, элемент пропущен, переставлен или выполнен "
                "с искажённой траекторией."
            ),
            "metrics": {
                "local_deviation_rel": round(peak_rel, 2),
                "peak_local_cost": round(peak_cost, 3),
                "median_local_cost": round(med, 3),
                "threshold_cost": round(thr, 3),
            },
        })
    candidates.sort(key=lambda it: -it["metrics"]["local_deviation_rel"])
    issues.extend(candidates[:3])
    meta["localized_segments"] = len([it for it in issues if it["code"] == "scheme_local_divergence"])
    meta["aligned_template_distance"] = round(float(dist), 4)
    issues.sort(key=lambda it: (0 if it["code"] == "scheme_global_mismatch" else 1, it["start_sec"]))
    return issues, meta


# --------------------------------------------------------------------------- #
# Execution diagnostics
# --------------------------------------------------------------------------- #
MOVE_FEATURE_CODES: Dict[str, Tuple[Optional[str], Optional[str]]] = {
    "motion_speed": ("slow_movement", None),
    "foot_travel": ("short_footwork", "excessive_footwork"),
    "foot_sway": (None, "footwork_sway"),
    "arm_speed": ("slow_arms", "arm_motion_excessive"),
    "arm_range": ("small_arm_amplitude", "overextended_arm_amplitude"),
    "arm_jerk": (None, "jerky_arm_motion"),
    "guard_height": ("guard_dropped", None),
}

CODE_CATEGORY: Dict[str, str] = {
    "weak_kime": "kime",
    "slow_movement": "movement",
    "short_footwork": "footwork",
    "excessive_footwork": "footwork",
    "footwork_sway": "footwork",
    "slow_arms": "arms",
    "arm_motion_excessive": "arms",
    "small_arm_amplitude": "arms",
    "overextended_arm_amplitude": "arms",
    "jerky_arm_motion": "arms",
    "guard_dropped": "arms",
}


def _category_for(code: str) -> str:
    if code in CODE_CATEGORY:
        return CODE_CATEGORY[code]
    if code.startswith("arm_") or code.startswith("elbow_") or code.startswith("wrist_") or code.startswith("shoulders_"):
        return "arms"
    if code.startswith("stance_") or code.startswith("knee_") or code.startswith("hip_"):
        return "footwork"
    if code in ("balance_ankle_diff", "balance_shift", "torso_lean"):
        return "biomech"
    if code in ("motion_atypical", "trajectory_timing_mismatch"):
        return "motion"
    return "biomech"


def execution_candidates_for_window(
    summary: np.ndarray,
    ref_mean: np.ndarray,
    ref_std: np.ndarray,
    start_sec: float,
    end_sec: float,
    ae_score: float,
    template_score: float,
    ae_error: float,
    dtw_dist: float,
    dtw_p50: float,
    dtw_p90: float,
    z_threshold: float = 2.2,
    dynamics: Optional[Dict] = None,
) -> List[Dict]:
    """Generate raw execution issue candidates for one analysis window.

    ``dynamics`` (optional) carries signed z-scores for movement/kime features:
      movement_z, kime_z (arrays or dicts), movement_score, kime_score.
    """
    summary = np.asarray(summary, dtype=np.float32)
    ref_mean = np.asarray(ref_mean, dtype=np.float32)
    ref_std = np.maximum(np.asarray(ref_std, dtype=np.float32), 1e-4)
    zs = (summary - ref_mean) / ref_std
    out: List[Dict] = []
    t0, t1 = float(start_sec), float(end_sec)

    def add(code: str, severity: str, metrics: Dict):
        out.append({
            "code": code,
            "category": _category_for(code),
            "severity": severity,
            "start_sec": round(t0, 2),
            "end_sec": round(t1, 2),
            "metrics": metrics,
        })

    name_to_idx = {n: i for i, n in enumerate(FEATURE_NAMES)}
    for name, (low_code, high_code) in FEATURE_ISSUE_CODES.items():
        i = name_to_idx[name]
        z = float(zs[i])
        if abs(z) < z_threshold:
            continue
        code = low_code if z < 0 else high_code
        if not code:
            continue
        sev = "high" if abs(z) >= 3.5 else "medium"
        add(code, sev, {
            "feature": name,
            "value": round(float(summary[i]), 3),
            "reference_mean": round(float(ref_mean[i]), 3),
            "reference_std": round(float(ref_std[i]), 3),
            "z_score": round(z, 2),
        })

    # ---- Movement / footwork / arm dynamics ----
    if dynamics:
        move_z = dynamics.get("movement_z")
        move_vals = dynamics.get("movement_values")
        if move_z is not None:
            if isinstance(move_z, dict):
                mz = [float(move_z.get(n, 0.0)) for n in MOVEMENT_FEATURE_NAMES]
            else:
                mz = [float(x) for x in np.asarray(move_z).tolist()]
            mv = None
            if move_vals is not None:
                mv = [float(move_vals.get(n, 0.0)) if isinstance(move_vals, dict)
                      else float(x) for n, x in zip(MOVEMENT_FEATURE_NAMES, np.asarray(move_vals).tolist())]
            for idx, name in enumerate(MOVEMENT_FEATURE_NAMES):
                if idx >= len(mz):
                    break
                z = mz[idx]
                if abs(z) < z_threshold:
                    continue
                low_code, high_code = MOVE_FEATURE_CODES.get(name, (None, None))
                code = low_code if z < 0 else high_code
                if not code:
                    continue
                sev = "high" if abs(z) >= 3.5 else "medium"
                metrics = {"feature": name, "z_score": round(z, 2)}
                if mv is not None and idx < len(mv):
                    metrics["value"] = round(mv[idx], 3)
                    metrics["reference_mean"] = round(
                        float(dynamics.get("movement_mean", [0.0] * len(MOVEMENT_FEATURE_NAMES))[idx]), 3
                    )
                add(code, sev, metrics)

        # ---- Kime contraction quality ----
        kime_score = dynamics.get("kime_score")
        kime_z = dynamics.get("kime_z")
        if kime_z is not None:
            if isinstance(kime_z, dict):
                kz = [float(kime_z.get(n, 0.0)) for n in KIME_FEATURE_NAMES]
            else:
                kz = [float(x) for x in np.asarray(kime_z).tolist()]
            core_idxs = [KIME_FEATURE_NAMES.index(n) for n in ("kime_burst", "kime_decel", "kime_settle")]
            core_vals = [kz[i] for i in core_idxs if i < len(kz)]
            core_z = float(np.mean(core_vals)) if core_vals else 0.0
            score_val = float(kime_score) if kime_score is not None else None
            trigger = core_z <= -1.8 or (score_val is not None and score_val < 55.0)
            if trigger:
                sev = "high" if (core_z <= -2.8 or (score_val is not None and score_val < 35.0)) else "medium"
                metrics = {
                    "z_score": round(core_z, 2),
                    "kime_burst_z": round(kz[0], 2) if len(kz) > 0 else 0.0,
                    "kime_decel_z": round(kz[1], 2) if len(kz) > 1 else 0.0,
                    "kime_settle_z": round(kz[2], 2) if len(kz) > 2 else 0.0,
                }
                if score_val is not None:
                    metrics["score"] = round(score_val, 1)
                add("weak_kime", sev, metrics)
        elif kime_score is not None and float(kime_score) < 50.0:
            add("weak_kime", "high" if float(kime_score) < 35.0 else "medium",
                {"score": round(float(kime_score), 1)})

    if ae_score < 55.0:
        sev = "high" if ae_score < 30.0 else "medium"
        add("motion_atypical", sev, {
            "score": round(float(ae_score), 1),
            "autoencoder_error": round(float(ae_error), 4),
        })
    if template_score < 55.0:
        sev = "high" if template_score < 30.0 else "medium"
        add("trajectory_timing_mismatch", sev, {
            "score": round(float(template_score), 1),
            "dtw_top3_distance": round(float(dtw_dist), 4),
            "dtw_p50": round(float(dtw_p50), 4),
            "dtw_p90": round(float(dtw_p90), 4),
        })
    return out


def _worst_key(c: Dict) -> Tuple[int, float]:
    rank = SEVERITY_RANK.get(c["severity"], 0)
    m = c.get("metrics", {})
    strength = abs(float(m.get("z_score", 0.0)))
    if "score" in m:
        strength = max(strength, 100.0 - float(m["score"]))
    return rank, strength


def merge_execution_issues(candidates: List[Dict], gap_sec: float = 1.0, max_issues: int = 6) -> List[Dict]:
    """Merge per-window execution candidates into deduplicated time-ranged issues."""
    by_code: Dict[str, List[Dict]] = {}
    for c in candidates:
        by_code.setdefault(c["code"], []).append(c)
    merged: List[Dict] = []
    for code, items in by_code.items():
        items.sort(key=lambda x: (x["start_sec"], x["end_sec"]))
        groups: List[List[Dict]] = []
        for it in items:
            if not groups:
                groups.append([it])
                continue
            cur = groups[-1]
            cur_end = max(x["end_sec"] for x in cur)
            if it["start_sec"] <= cur_end + gap_sec:
                cur.append(it)
            else:
                groups.append([it])
        title, rec = EXECUTION_CODES.get(code, (code, ""))
        for grp in groups:
            worst = max(grp, key=_worst_key)
            t0 = min(x["start_sec"] for x in grp)
            t1 = max(x["end_sec"] for x in grp)
            metrics = dict(worst.get("metrics", {}))
            metrics["windows_affected"] = len({(x["start_sec"], x["end_sec"]) for x in grp})
            merged.append({
                "type": "execution",
                "code": code,
                "category": worst.get("category") or _category_for(code),
                "severity": worst["severity"],
                "start_sec": round(t0, 2),
                "end_sec": round(t1, 2),
                "message": f"Участок {t0:.1f}–{t1:.1f} с: {title}.",
                "recommendation": rec,
                "metrics": metrics,
            })
    merged.sort(key=lambda it: (-SEVERITY_RANK.get(it["severity"], 0), it["start_sec"]))
    selected = merged[:max_issues]
    selected.sort(key=lambda it: (it["start_sec"], -SEVERITY_RANK.get(it["severity"], 0)))
    return selected
