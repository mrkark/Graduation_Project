"""Reference bank, full-sequence kata recognition, DTW templates and quality scoring."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

from .config import (
    BANK_PATH,
    CLIP_LEN,
    DTW_KEYPOINTS,
    FULL_SEQ_LEN,
    SAMPLE_FPS,
    VIEW_CORRECTIONS,
    WEIGHT_AUTOENCODER,
    WEIGHT_BIOMECH,
    WEIGHT_FULL_SEQUENCE,
    WEIGHT_KIME,
    WEIGHT_MOVEMENT,
    WEIGHT_TEMPLATE,
)
from .diagnose import (
    analyze_scheme,
    execution_candidates_for_window,
    merge_execution_issues,
)
from .features import (
    biomech_group_scores,
    biomech_summary,
    feedback_from_biomech,
)
from .kinematics import (
    KIME_FEATURE_NAMES,
    MOVEMENT_FEATURE_NAMES,
    kime_analysis,
    movement_features,
    zscore_score,
)
from .model import NumpyAutoencoder
from .normalize import (
    dtw_features,
    make_windows,
    mirror_sequence,
    model_input,
    motion_energy,
    normalize_sequence,
    resample_sequence,
    resample_to_fps,
)


def _compact(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(s).lower())


def softmax(x: np.ndarray) -> np.ndarray:
    x = x - np.max(x, axis=-1, keepdims=True)
    e = np.exp(x)
    return e / np.sum(e, axis=-1, keepdims=True)


def dtw_distance(a: np.ndarray, b: np.ndarray) -> float:
    """Normalized DTW distance between two feature sequences (T, D)."""
    a = np.asarray(a, dtype=np.float32)
    b = np.asarray(b, dtype=np.float32)
    n, m = len(a), len(b)
    if n == 0 or m == 0:
        return float("inf")
    diff = a[:, None, :] - b[None, :, :]
    cost = np.sqrt(np.sum(diff * diff, axis=2))
    dp = np.full((n + 1, m + 1), np.inf, dtype=np.float64)
    dp[0, 0] = 0.0
    for i in range(1, n + 1):
        row = dp[i]
        prev = dp[i - 1]
        c_row = cost[i - 1]
        for j in range(1, m + 1):
            v = c_row[j - 1] + min(prev[j], row[j - 1], prev[j - 1])
            row[j] = v
    return float(dp[n, m] / (n + m))


def nearest_dtw_distance(
    query_feats: np.ndarray,
    ref_feats: np.ndarray,
    query_feats_mirror: Optional[np.ndarray] = None,
    k: int = 3,
) -> float:
    """Mean of the k smallest mirrored DTW distances to a reference bank (legacy helper)."""
    dists = []
    for ri in range(len(ref_feats)):
        d = dtw_distance(query_feats, ref_feats[ri])
        if query_feats_mirror is not None:
            d = min(d, dtw_distance(query_feats_mirror, ref_feats[ri]))
        dists.append(d)
    dists.sort()
    return float(np.mean(dists[: max(1, min(k, len(dists)))]))


class ReferenceBank:
    """Legacy v1 global bank."""

    def __init__(self, path: str | Path = BANK_PATH):
        data = np.load(str(path), allow_pickle=False)
        self.dtw_feats = data["dtw_feats"].astype(np.float32)
        self.biomech_mean = data["biomech_mean"].astype(np.float32)
        self.biomech_std = data["biomech_std"].astype(np.float32)
        self.dtw_p50 = float(data["dtw_p50"].item())
        self.dtw_p90 = float(data["dtw_p90"].item())
        self.n_refs = int(self.dtw_feats.shape[0])

    def score_distance(self, dist: float) -> float:
        span = max(self.dtw_p90 - self.dtw_p50, 1e-6)
        excess = max(0.0, float(dist) - self.dtw_p50)
        return float(np.clip(100.0 * np.exp(-np.log(2.0) * excess / span), 0.0, 100.0))


class ReferenceBankV2:
    """Per-kata reference bank + full-video DTW templates for kata recognition."""

    def __init__(self, path: str | Path):
        data = np.load(str(path), allow_pickle=False)
        self.classes: List[str] = [str(x) for x in data["classes"].tolist()]
        self.class_to_idx = {c: i for i, c in enumerate(self.classes)}
        self.ref_emb = data["ref_emb"].astype(np.float32) if "ref_emb" in data.files else np.zeros((0, 64), dtype=np.float32)
        self.ref_dtw = data["ref_dtw"].astype(np.float32)
        self.ref_bio = data["ref_bio"].astype(np.float32)
        self.ref_katas = data["ref_katas"].astype(str)
        self.ref_videos = data["ref_videos"].astype(str)
        self.ref_starts = data["ref_starts"].astype(np.float32)
        self.bio_mean_k = data["bio_mean_k"].astype(np.float32)
        self.bio_std_k = data["bio_std_k"].astype(np.float32)
        self.global_bio_mean = data["global_bio_mean"].astype(np.float32)
        self.global_bio_std = data["global_bio_std"].astype(np.float32)
        self.dtw_p50 = float(data["dtw_p50"].item())
        self.dtw_p90 = float(data["dtw_p90"].item())
        self.n_refs = int(self.ref_dtw.shape[0])
        self.indices_by_class = {
            ci: np.where(self.ref_katas == c)[0] for ci, c in enumerate(self.classes)
        }
        self.full_feats = data["full_feats"].astype(np.float32) if "full_feats" in data.files else None
        self.full_feats_m = data["full_feats_m"].astype(np.float32) if "full_feats_m" in data.files else None
        self.full_katas = data["full_katas"].astype(str) if "full_katas" in data.files else None
        self.full_videos = data["full_videos"].astype(str) if "full_videos" in data.files else None
        self.full_p50 = float(data["full_p50"].item()) if "full_p50" in data.files else 0.7
        self.full_p90 = float(data["full_p90"].item()) if "full_p90" in data.files else 1.2
        # Movement / kime per-kata expert statistics (v3 bank, viewpoint-augmented)
        self.has_dynamics = "move_mean_k" in data.files and "kime_mean_k" in data.files
        nd_m = len(MOVEMENT_FEATURE_NAMES)
        nd_k = len(KIME_FEATURE_NAMES)
        self.move_mean_k = (
            data["move_mean_k"].astype(np.float32) if self.has_dynamics
            else np.zeros((len(self.classes), nd_m), dtype=np.float32)
        )
        self.move_std_k = (
            data["move_std_k"].astype(np.float32) if self.has_dynamics
            else np.ones((len(self.classes), nd_m), dtype=np.float32)
        )
        self.kime_mean_k = (
            data["kime_mean_k"].astype(np.float32) if self.has_dynamics
            else np.zeros((len(self.classes), nd_k), dtype=np.float32)
        )
        self.kime_std_k = (
            data["kime_std_k"].astype(np.float32) if self.has_dynamics
            else np.ones((len(self.classes), nd_k), dtype=np.float32)
        )
        self.global_move_mean = (
            data["global_move_mean"].astype(np.float32) if self.has_dynamics
            else np.zeros(nd_m, dtype=np.float32)
        )
        self.global_move_std = (
            data["global_move_std"].astype(np.float32) if self.has_dynamics
            else np.ones(nd_m, dtype=np.float32)
        )
        self.global_kime_mean = (
            data["global_kime_mean"].astype(np.float32) if self.has_dynamics
            else np.zeros(nd_k, dtype=np.float32)
        )
        self.global_kime_std = (
            data["global_kime_std"].astype(np.float32) if self.has_dynamics
            else np.ones(nd_k, dtype=np.float32)
        )
        self._coarse_full_feats = None
        self._coarse_full_n = None

    def resolve_class(self, kata: Optional[str]) -> Optional[int]:
        if not kata:
            return None
        target = _compact(kata)
        if not target:
            return None
        for ci, c in enumerate(self.classes):
            if _compact(c) == target:
                return ci
        for ci, c in enumerate(self.classes):
            if target in _compact(c) or _compact(c) in target:
                return ci
        return None

    def score_dtw_distance(self, dist: float) -> float:
        span = max(self.dtw_p90 - self.dtw_p50, 1e-6)
        excess = max(0.0, float(dist) - self.dtw_p50)
        return float(np.clip(100.0 * np.exp(-np.log(2.0) * excess / span), 0.0, 100.0))

    def score_full_distance(self, dist: float) -> float:
        span = max(self.full_p90 - self.full_p50, 1e-6)
        excess = max(0.0, float(dist) - self.full_p50)
        return float(np.clip(100.0 * np.exp(-np.log(2.0) * excess / span), 0.0, 100.0))

    def biomech_stats(self, class_idx: Optional[int]) -> Tuple[np.ndarray, np.ndarray]:
        if class_idx is not None and 0 <= class_idx < len(self.classes):
            return self.bio_mean_k[class_idx], self.bio_std_k[class_idx]
        return self.global_bio_mean, self.global_bio_std

    def dynamics_stats(self, class_idx: Optional[int]):
        if class_idx is not None and 0 <= class_idx < len(self.classes):
            return (
                self.move_mean_k[class_idx], np.maximum(self.move_std_k[class_idx], 1e-4),
                self.kime_mean_k[class_idx], np.maximum(self.kime_std_k[class_idx], 1e-4),
            )
        return (
            self.global_move_mean, np.maximum(self.global_move_std, 1e-4),
            self.global_kime_mean, np.maximum(self.global_kime_std, 1e-4),
        )


def full_sequence_features(seq: np.ndarray, valid: np.ndarray, mirror: bool = False) -> np.ndarray:
    """Build fixed-length full-sequence pose features for video-level DTW recognition."""
    idx = np.where(valid)[0]
    s = seq[idx[0]:idx[-1] + 1] if len(idx) >= 8 else seq
    s = resample_sequence(s, FULL_SEQ_LEN)
    if mirror:
        s = mirror_sequence(s)
    return s[:, DTW_KEYPOINTS, :].reshape(FULL_SEQ_LEN, -1).astype(np.float32)


def recognize_kata(seq: np.ndarray, valid: np.ndarray, bank: ReferenceBankV2) -> Dict:
    """Classify the whole normalized sequence by DTW against full-video templates."""
    f = full_sequence_features(seq, valid, mirror=False)
    fm = full_sequence_features(seq, valid, mirror=True)
    if bank.full_feats is None or bank.full_katas is None or len(bank.full_katas) == 0:
        probs = np.ones(len(bank.classes), dtype=np.float32) / len(bank.classes)
        top3 = [{"kata": bank.classes[i], "probability": round(float(probs[i]), 3)} for i in range(min(3, len(bank.classes)))]
        return {"pred_idx": 0, "distance": 0.0, "probs": probs, "top3": top3}
    ref = bank.full_feats
    scores = np.zeros(len(bank.classes), dtype=np.float32)
    dists = np.full(len(bank.classes), 1e9, dtype=np.float64)
    for ci, c in enumerate(bank.classes):
        idxs = np.where(bank.full_katas == c)[0]
        if len(idxs) == 0:
            continue
        ds = []
        for ri in idxs:
            d = dtw_distance(f, ref[ri])
            d2 = dtw_distance(fm, ref[ri])
            ds.append(min(d, d2))
        dists[ci] = min(ds)
        scores[ci] = -dists[ci]
    pred_idx = int(np.argmin(dists))
    # confidence via softmax over negative DTW distances
    temp = 0.10
    s = (scores - scores.max()) / temp
    probs = np.exp(s)
    probs = (probs / probs.sum()).astype(np.float32)
    order = np.argsort(-probs)
    top3 = [{"kata": bank.classes[int(i)], "probability": round(float(probs[int(i)]), 3)} for i in order[:3]]
    return {
        "pred_idx": pred_idx,
        "distance": float(dists[pred_idx]),
        "all_distances": dists,
        "probs": probs,
        "top3": top3,
    }


def _active_pose_feature(seq: np.ndarray, valid: np.ndarray, n_frames: int, mirror: bool = False) -> np.ndarray:
    idx = np.where(valid)[0]
    s = seq[idx[0]:idx[-1] + 1] if len(idx) >= 8 else seq
    s = resample_sequence(s, n_frames)
    if mirror:
        s = mirror_sequence(s)
    return s[:, DTW_KEYPOINTS, :].reshape(n_frames, -1).astype(np.float32)


def _coarse_templates(bank: ReferenceBankV2, n_frames: int = 32) -> Optional[np.ndarray]:
    if bank.full_feats is None or bank.full_katas is None or len(bank.full_feats) == 0:
        return None
    if bank._coarse_full_feats is None or bank._coarse_full_n != n_frames:
        bank._coarse_full_feats = np.stack([
            resample_sequence(bank.full_feats[i], n_frames) for i in range(len(bank.full_feats))
        ]).astype(np.float32)
        bank._coarse_full_n = n_frames
    return bank._coarse_full_feats


def make_view_variants(
    landmarks: np.ndarray,
    timestamps: np.ndarray,
    aspect: float = 1.0,
    yaws: Optional[Tuple[float, ...] | list] = None,
    min_visibility: float = 0.3,
) -> List[Dict]:
    """Build normalized 3D-augmented pose variants for several camera yaw corrections."""
    yaw_list = list(VIEW_CORRECTIONS if yaws is None else yaws)
    variants: List[Dict] = []
    for yaw in yaw_list:
        seq, valid, info = normalize_sequence(
            landmarks, aspect=aspect, min_visibility=min_visibility, smooth=True, yaw_deg=float(yaw)
        )
        if seq is None or not np.any(valid):
            continue
        variants.append({
            "yaw_deg": float(yaw),
            "seq": seq,
            "valid": valid,
            "timestamps": np.asarray(timestamps, dtype=np.float64),
            "info": info,
        })
    return variants


def select_view_variant(
    variants: List[Dict],
    bank: ReferenceBankV2,
    fps: float = SAMPLE_FPS,
    kata: Optional[str] = None,
) -> Optional[Dict]:
    """Pick the camera-yaw compensation that best matches the kata templates.

    Each variant is a normalized skeleton at a candidate correction angle. Using
    coarse 48-frame DTW against the template bank (class restricted if ``kata``
    is given) we pick the view that best explains the performance, preferring
    no correction unless another view improves distance by >3%.
    """
    if not variants:
        return None
    coarse_n = 32
    coarse = _coarse_templates(bank, coarse_n)
    yaw_sorted = sorted(variants, key=lambda v: abs(float(v.get("yaw_deg", 0.0))))
    if coarse is None:
        chosen = dict(yaw_sorted[0])
        chosen["view_correction_deg"] = float(chosen.get("yaw_deg", 0.0))
        chosen["coarse_view_distance"] = None
        chosen["view_candidates"] = []
        return chosen
    requested_class = bank.resolve_class(kata)
    if requested_class is not None and bank.full_katas is not None and bank.classes:
        class_idxs = np.where(bank.full_katas == bank.classes[requested_class])[0]
        idxs = class_idxs if len(class_idxs) > 0 else np.arange(len(coarse))
    elif bank.full_katas is not None:
        # Auto mode: one prototype template per kata is enough to pick the view
        # (5-10x faster than comparing every template, same selection accuracy).
        idxs = []
        for c in bank.classes:
            ci = np.where(bank.full_katas == c)[0]
            if len(ci) > 0:
                idxs.append(int(ci[0]))
        idxs = np.array(idxs, dtype=int) if idxs else np.arange(len(coarse))
    else:
        idxs = np.arange(len(coarse))

    scored = []
    for v in variants:
        seq_fps, valid_fps, _ = resample_to_fps(
            v["seq"], v["valid"], v["timestamps"], target_fps=fps
        )
        if len(seq_fps) == 0 or not np.any(valid_fps):
            scored.append((v, float("inf")))
            continue
        f0 = _active_pose_feature(seq_fps, valid_fps, coarse_n, mirror=False)
        f1 = _active_pose_feature(seq_fps, valid_fps, coarse_n, mirror=True)
        best = float("inf")
        for ri in idxs:
            ref = coarse[int(ri)]
            d = min(dtw_distance(f0, ref), dtw_distance(f1, ref))
            if d < best:
                best = d
        scored.append((v, float(best)))

    finite = [(v, d) for v, d in scored if np.isfinite(d)]
    if not finite:
        chosen_v, chosen_d = scored[0]
    else:
        best_v, best_d = min(finite, key=lambda pair: (pair[1], abs(float(pair[0].get("yaw_deg", 0.0)))))
        zero = next((pair for pair in finite if abs(float(pair[0].get("yaw_deg", 0.0))) < 1e-6), None)
        if zero is not None and zero[1] <= best_d * 1.03 + 1e-9:
            chosen_v, chosen_d = zero
        else:
            chosen_v, chosen_d = best_v, best_d
    out = dict(chosen_v)
    out["view_correction_deg"] = float(out.get("yaw_deg", 0.0))
    out["coarse_view_distance"] = round(float(chosen_d), 4) if np.isfinite(chosen_d) else None
    out["view_candidates"] = [
        {
            "yaw_deg": float(v.get("yaw_deg", 0.0)),
            "distance": round(float(d), 4) if np.isfinite(d) else None,
        }
        for v, d in scored
    ]
    return out


def analyze_pose_sequence(
    seq: np.ndarray,
    valid: np.ndarray,
    timestamps: np.ndarray,
    model: NumpyAutoencoder,
    bank: ReferenceBankV2,
    fps: float = SAMPLE_FPS,
    clip_len: int = CLIP_LEN,
    stride: int = 32,
    max_windows: int = 8,
    kata: Optional[str] = None,
    view_meta: Optional[Dict] = None,
) -> Dict:
    """Analyze normalized pose sequence: recognize kata + score technical quality."""
    seq = np.asarray(seq, dtype=np.float32)
    valid = np.asarray(valid, dtype=bool)
    timestamps = np.asarray(timestamps, dtype=np.float64)

    seq, valid, ts = resample_to_fps(seq, valid, timestamps, target_fps=fps)
    if len(seq) == 0 or not np.any(valid):
        raise ValueError("No valid pose frames in video")

    # Whole-video kata recognition
    rec = recognize_kata(seq, valid, bank)
    requested_class = bank.resolve_class(kata)
    kata_source = "specified" if requested_class is not None else "auto"
    resolved_idx = int(requested_class if requested_class is not None else rec["pred_idx"])
    resolved_kata = bank.classes[resolved_idx]
    pred_idx = rec["pred_idx"]
    pred_conf = float(rec["probs"][pred_idx])
    # Full-sequence score must refer to the resolved kata (requested or auto-predicted).
    all_dists = rec.get("all_distances")
    if all_dists is not None:
        full_dist = float(all_dists[resolved_idx])
    else:
        full_dist = float(rec["distance"])
    full_score = bank.score_full_distance(full_dist)

    windows = make_windows(seq, valid, clip_len=clip_len, stride=stride)
    if not windows:
        if np.mean(valid) >= 0.5:
            w = resample_sequence(seq, clip_len)
            windows = [{
                "start": 0, "seq": w, "valid_ratio": float(np.mean(valid)),
                "motion": max(motion_energy(w), 1e-4),
            }]
        else:
            raise ValueError("Not enough valid pose frames for analysis")
    if len(windows) > max_windows:
        idx = np.linspace(0, len(windows) - 1, max_windows).round().astype(int)
        windows = [windows[i] for i in sorted(set(idx.tolist()))]

    class_refs = bank.indices_by_class.get(resolved_idx, np.array([], dtype=int))
    if len(class_refs) == 0:
        class_refs = np.arange(bank.n_refs)
    bio_mean, bio_std = bank.biomech_stats(resolved_idx)
    move_mean, move_std, kime_mean, kime_std = bank.dynamics_stats(resolved_idx)

    window_reports: List[Dict] = []
    raw_exec_candidates: List[Dict] = []
    total_weight = 0.0
    agg_ae = agg_tmpl = agg_bio = agg_kime = agg_move = agg_score = 0.0
    for w in windows:
        w_seq = w["seq"]
        x0 = model_input(w_seq, mirror=False)
        x1 = model_input(w_seq, mirror=True)
        err = min(
            float(model.reconstruction_error(x0[None, :])[0]),
            float(model.reconstruction_error(x1[None, :])[0]),
        )
        ae_score = float(model.score_from_error(err))

        df = dtw_features(w_seq, mirror=False)
        dfm = dtw_features(w_seq, mirror=True)
        dists = []
        for ri in class_refs:
            d = dtw_distance(df, bank.ref_dtw[ri])
            d2 = dtw_distance(dfm, bank.ref_dtw[ri])
            dists.append(min(d, d2))
        dists.sort()
        dist = float(np.mean(dists[:min(3, len(dists))]))
        template_score = bank.score_dtw_distance(dist)

        summary = biomech_summary(w_seq)
        bio_info = biomech_group_scores(summary, bio_mean, bio_std)
        bio_score = float(bio_info["overall"])

        # Movement / footwork / arms + kime dynamics
        mov_vec = movement_features(w_seq)
        kim_info = kime_analysis(w_seq)
        kim_vec = np.asarray(kim_info["features"], dtype=np.float32)
        if bank.has_dynamics:
            move_z = (mov_vec - move_mean) / np.maximum(move_std, 1e-4)
            kime_z = (kim_vec - kime_mean) / np.maximum(kime_std, 1e-4)
            movement_score = zscore_score(move_z)
            kime_score = zscore_score(kime_z)
            dynamics = {
                "movement_z": move_z,
                "movement_values": mov_vec,
                "movement_mean": move_mean,
                "kime_z": kime_z,
                "kime_values": kim_vec,
                "kime_mean": kime_mean,
                "movement_score": movement_score,
                "kime_score": kime_score,
            }
        else:
            dynamics = None
            movement_score = bio_score
            kime_score = bio_score

        overall = (
            WEIGHT_AUTOENCODER * ae_score
            + WEIGHT_TEMPLATE * template_score
            + WEIGHT_FULL_SEQUENCE * full_score
            + WEIGHT_BIOMECH * bio_score
            + WEIGHT_KIME * kime_score
            + WEIGHT_MOVEMENT * movement_score
        )
        weight = max(1e-4, float(w["motion"]) * float(w["valid_ratio"]))
        total_weight += weight
        agg_ae += weight * ae_score
        agg_tmpl += weight * template_score
        agg_bio += weight * bio_score
        agg_kime += weight * kime_score
        agg_move += weight * movement_score
        agg_score += weight * overall

        start_s = float(w["start"] / fps)
        end_s = start_s + clip_len / fps
        raw_exec_candidates.extend(execution_candidates_for_window(
            summary, bio_mean, bio_std,
            start_s, end_s,
            ae_score=ae_score,
            template_score=template_score,
            ae_error=err,
            dtw_dist=dist,
            dtw_p50=bank.dtw_p50,
            dtw_p90=bank.dtw_p90,
            dynamics=dynamics,
        ))
        window_reports.append({
            "start_sec": round(start_s, 2),
            "end_sec": round(end_s, 2),
            "motion_energy": round(float(w["motion"]), 4),
            "valid_ratio": round(float(w["valid_ratio"]), 3),
            "autoencoder_error": round(err, 4),
            "dtw_top3_distance": round(dist, 4),
            "kime_peaks_sec": kim_info.get("peaks_sec", []),
            "scores": {
                "expert_normality": round(ae_score, 1),
                "template_similarity": round(template_score, 1),
                "full_sequence_similarity": round(full_score, 1),
                "biomechanics": round(bio_score, 1),
                "kime": round(kime_score, 1),
                "movement": round(movement_score, 1),
                "overall": round(float(overall), 1),
            },
            "biomech_groups": bio_info["groups"],
            "feedback": feedback_from_biomech(bio_info),
        })

    if total_weight <= 0:
        total_weight = 1.0
    agg_ae /= total_weight
    agg_tmpl /= total_weight
    agg_bio /= total_weight
    agg_kime /= total_weight
    agg_move /= total_weight
    agg_score /= total_weight

    # ---- Structured diagnostics: kata scheme + execution flaws ----
    execution_issues = merge_execution_issues(raw_exec_candidates, gap_sec=1.0, max_issues=5)
    scheme_issues, scheme_meta = analyze_scheme(
        seq, valid, bank, resolved_idx, fps=fps,
        full_score=float(full_score), full_dist=float(full_dist),
        kata_source=kata_source, pred_idx=pred_idx,
    )

    feedback: List[str] = []
    for issue in scheme_issues[:2]:
        feedback.append(issue["message"])
    for issue in execution_issues[:5]:
        feedback.append(issue["message"])
    if not feedback:
        feedback.append(
            "Существенных отклонений от эталонного паттерна не найдено: ключевые биомеханические "
            "показатели и схема близки к экспертной выборке."
        )
    if len(feedback) < 3 and agg_ae < 55:
        feedback.append(
            "Движение заметно отличается от экспертного паттерна: проверьте амплитуду, глубину стоек и плавность переходов."
        )

    return {
        "overall_score": round(float(agg_score), 1),
        "grade": _grade(float(agg_score)),
        "predicted_kata": bank.classes[pred_idx],
        "kata_confidence": round(pred_conf, 3),
        "kata_top3": rec["top3"],
        "kata_source": kata_source,
        "requested_kata": bank.classes[requested_class] if requested_class is not None else None,
        "resolved_kata": resolved_kata,
        "subscores": {
            "expert_normality": round(float(agg_ae), 1),
            "template_similarity": round(float(agg_tmpl), 1),
            "full_sequence_similarity": round(float(full_score), 1),
            "biomechanics": round(float(agg_bio), 1),
            "kime": round(float(agg_kime), 1),
            "movement": round(float(agg_move), 1),
        },
        "weights": {
            "expert_normality": WEIGHT_AUTOENCODER,
            "template_similarity": WEIGHT_TEMPLATE,
            "full_sequence_similarity": WEIGHT_FULL_SEQUENCE,
            "biomechanics": WEIGHT_BIOMECH,
            "kime": WEIGHT_KIME,
            "movement": WEIGHT_MOVEMENT,
        },
        "issues": {
            "scheme": scheme_issues,
            "execution": execution_issues,
            "total": len(scheme_issues) + len(execution_issues),
        },
        "scheme_analysis": scheme_meta,
        "view_analysis": (
            {
                "camera_correction_deg": float(view_meta.get("view_correction_deg", 0.0)),
                "coarse_view_distance": view_meta.get("coarse_view_distance"),
                "candidates": view_meta.get("view_candidates", []),
                "method": "Подбор поправки ракурса по 3D-скелету (MediaPipe x,y,z) и DTW-шаблонам; компенсирует камеру под углом до ±45°.",
            }
            if view_meta else {
                "camera_correction_deg": 0.0,
                "coarse_view_distance": None,
                "candidates": [],
                "method": "Поворот выполнен без дополнительной оценки ракурса.",
            }
        ),
        "feedback": feedback[:8],
        "windows_analyzed": len(window_reports),
        "windows": window_reports,
        "model_info": {
            "autoencoder_p50": round(float(model.err_p50), 4),
            "autoencoder_p90": round(float(model.err_p90), 4),
            "reference_windows": int(bank.n_refs),
            "classes": len(bank.classes),
            "dtw_p50": round(float(bank.dtw_p50), 4),
            "dtw_p90": round(float(bank.dtw_p90), 4),
            "full_dtw_p50": round(float(bank.full_p50), 4),
            "full_dtw_p90": round(float(bank.full_p90), 4),
        },
    }


def _grade(score: float) -> str:
    if score >= 85:
        return "отлично"
    if score >= 70:
        return "хорошо"
    if score >= 55:
        return "удовлетворительно"
    return "требуется работа над техникой"
