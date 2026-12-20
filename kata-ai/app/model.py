"""Pure-NumPy inference for the trained pose-sequence autoencoder.

Training is performed locally with scikit-learn (MLPRegressor) in
``scripts/train_model.py``; its weights are exported to an ``.npz`` file so the
runtime Docker image needs only NumPy (no scikit-learn / PyTorch dependency).
"""
from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np


class NumpyAutoencoder:
    def __init__(self, path: str | Path):
        data = np.load(str(path), allow_pickle=False)
        self.input_dim = int(data["input_dim"].item())
        self.n_layers = int(data["n_layers"].item())
        self.mean = data["mean"].astype(np.float32)
        self.scale = data["scale"].astype(np.float32)
        self.err_p50 = float(data["err_p50"].item())
        self.err_p90 = float(data["err_p90"].item())
        self.weights: List[Tuple[np.ndarray, np.ndarray]] = []
        for i in range(self.n_layers):
            w = data[f"w{i}"].astype(np.float32)
            b = data[f"b{i}"].astype(np.float32)
            self.weights.append((w, b))

    def _forward_scaled(self, x_scaled: np.ndarray) -> np.ndarray:
        a = x_scaled.astype(np.float32)
        last = len(self.weights) - 1
        for i, (w, b) in enumerate(self.weights):
            a = a @ w + b
            if i < last:
                a = np.maximum(a, 0.0)  # ReLU hidden layers
        return a

    def reconstruct(self, x: np.ndarray) -> np.ndarray:
        x = np.atleast_2d(np.asarray(x, dtype=np.float32))
        x_scaled = (x - self.mean) / np.maximum(self.scale, 1e-6)
        return self._forward_scaled(x_scaled)

    def reconstruction_error(self, x: np.ndarray) -> np.ndarray:
        """Per-sample MSE in standardized pose space."""
        x = np.atleast_2d(np.asarray(x, dtype=np.float32))
        x_scaled = (x - self.mean) / np.maximum(self.scale, 1e-6)
        pred = self._forward_scaled(x_scaled)
        return np.mean((pred - x_scaled) ** 2, axis=1).astype(np.float32)

    def score_from_error(self, err: np.ndarray | float) -> np.ndarray:
        """Map reconstruction error to 0-100 using validation calibration."""
        err = np.asarray(err, dtype=np.float32)
        span = max(self.err_p90 - self.err_p50, 1e-6)
        excess = np.maximum(0.0, err - self.err_p50)
        score = 100.0 * np.exp(-np.log(2.0) * excess / span)
        return np.clip(score, 0.0, 100.0).astype(np.float32)


def load_model(path: str | Path) -> NumpyAutoencoder:
    return NumpyAutoencoder(path)
