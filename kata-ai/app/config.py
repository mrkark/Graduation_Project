from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.getenv("KATA_DATA_DIR", str(BASE_DIR / "data")))
RAW_DIR = DATA_DIR / "raw"
POSES_DIR = DATA_DIR / "poses"
PROCESSED_DIR = DATA_DIR / "processed"
META_DIR = DATA_DIR / "metadata"
MODELS_DIR = Path(os.getenv("KATA_MODELS_DIR", str(BASE_DIR / "models")))
DOCS_DIR = BASE_DIR / "docs"

# Pose sequence sampling / model geometry
SAMPLE_FPS = 10.0
CLIP_LEN = 64          # 6.4 s at 10 fps
CLIP_STRIDE = 16       # overlap between training windows
MODEL_TIME_POOL = 2    # autoencoder sees 32 time steps
DTW_TIME_POOL = 2      # DTW sees 32 time steps
FULL_SEQ_LEN = 128     # frames for whole-video kata recognition DTW
MIN_VALID_RATIO = 0.85
MIN_MOTION = 0.0025

# MediaPipe Pose landmark indices (33-point topology)
NOSE = 0
L_SHOULDER, R_SHOULDER = 11, 12
L_ELBOW, R_ELBOW = 13, 14
L_WRIST, R_WRIST = 15, 16
L_HIP, R_HIP = 23, 24
L_KNEE, R_KNEE = 25, 26
L_ANKLE, R_ANKLE = 27, 28
L_HEEL, R_HEEL = 29, 30
L_FOOT, R_FOOT = 31, 32

# Landmarks used as autoencoder input (23 points × 2 coords = 46 features/frame)
MODEL_KEYPOINTS = [
    NOSE,
    L_SHOULDER, R_SHOULDER,
    L_ELBOW, R_ELBOW,
    L_WRIST, R_WRIST,
    L_HIP, R_HIP,
    L_KNEE, R_KNEE,
    L_ANKLE, R_ANKLE,
    L_HEEL, R_HEEL,
    L_FOOT, R_FOOT,
    17, 18, 19, 20, 21, 22,
]

# Landmarks used for DTW template comparison (12 core joints)
DTW_KEYPOINTS = [
    L_SHOULDER, R_SHOULDER,
    L_ELBOW, R_ELBOW,
    L_WRIST, R_WRIST,
    L_HIP, R_HIP,
    L_KNEE, R_KNEE,
    L_ANKLE, R_ANKLE,
]

MODEL_FEATURE_DIM = len(MODEL_KEYPOINTS) * 2
DTW_FEATURE_DIM = len(DTW_KEYPOINTS) * 2

MODEL_PATH = MODELS_DIR / "kata_autoencoder.npz"
BANK_PATH = MODELS_DIR / "reference_bank.npz"           # legacy v1 bank
MODEL_CARD_PATH = MODELS_DIR / "model_card.json"

BANK_V2_PATH = MODELS_DIR / "reference_bank_v2.npz"
BANK_CARD_PATH = MODELS_DIR / "bank_model_card.json"

# Viewpoint compensation: camera yaw candidates (degrees around vertical axis).
# Used at runtime to compensate awkward / 45-degree camera positions.
VIEW_CORRECTIONS = (-45.0, -22.5, 0.0, 22.5, 45.0)

# Scoring weights (sum = 1.0)
WEIGHT_AUTOENCODER = 0.30
WEIGHT_TEMPLATE = 0.20
WEIGHT_FULL_SEQUENCE = 0.10
WEIGHT_BIOMECH = 0.15
WEIGHT_KIME = 0.15
WEIGHT_MOVEMENT = 0.10
