import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from finguard.services.fraud_detection import MODEL_PATH, SCALER_PATH

FEATURES = ["log_amount", "unusual_time", "beneficiary_known", "merchant_risk"]


def synthetic_dataset(rows: int = 12000, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    amount = np.clip(rng.lognormal(4.5, 1.25, rows), 1, 100000)
    unusual_time = rng.binomial(1, 0.12, rows)
    beneficiary_known = rng.binomial(1, 0.82, rows)
    merchant_risk_value = rng.choice([0.1, 0.45, 0.9], rows, p=[0.35, 0.5, 0.15])
    log_amount = np.log1p(amount)
    log_odds = (
        -5.2
        + 0.6 * (log_amount > 8)
        + 1.2 * unusual_time
        + 1.1 * (1 - beneficiary_known)
        + 1.0 * (merchant_risk_value == 0.9)
    )
    fraud_probability = 1 / (1 + np.exp(-log_odds))
    fraud = rng.binomial(1, fraud_probability)
    return pd.DataFrame(
        {
            "log_amount": log_amount,
            "unusual_time": unusual_time,
            "beneficiary_known": beneficiary_known,
            "merchant_risk": merchant_risk_value,
            "fraud": fraud,
        }
    )


def train() -> dict:
    data = synthetic_dataset()
    train_data, test_data = train_test_split(
        data, test_size=0.25, random_state=42, stratify=data["fraud"]
    )
    x_train, y_train = train_data[FEATURES], train_data["fraud"]
    x_test, y_test = test_data[FEATURES], test_data["fraud"]

    classifier = RandomForestClassifier(
        n_estimators=250,
        min_samples_leaf=4,
        class_weight="balanced",
        random_state=42,
        n_jobs=-1,
    )
    classifier.fit(x_train, y_train)
    predictions = classifier.predict(x_test)

    scaler = StandardScaler()
    scaled_train = scaler.fit_transform(x_train)
    isolation_forest = IsolationForest(
        n_estimators=200, contamination=0.05, random_state=42, n_jobs=-1
    )
    isolation_forest.fit(scaled_train)
    calibration_scores = isolation_forest.decision_function(scaled_train)

    artifact_directory = MODEL_PATH.parent
    artifact_directory.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "classifier": classifier,
            "isolation_forest": isolation_forest,
            "calibration_scores": calibration_scores,
            "features": FEATURES,
        },
        MODEL_PATH,
    )
    joblib.dump(scaler, SCALER_PATH)
    metrics = {
        "accuracy": float(accuracy_score(y_test, predictions)),
        "precision": float(precision_score(y_test, predictions, zero_division=0)),
        "recall": float(recall_score(y_test, predictions, zero_division=0)),
        "f1": float(f1_score(y_test, predictions, zero_division=0)),
        "confusion_matrix": confusion_matrix(y_test, predictions).tolist(),
        "test_rows": int(len(y_test)),
        "training_data": "Seeded synthetic educational data; not production-calibrated.",
    }
    (artifact_directory / "metrics.json").write_text(
        json.dumps(metrics, indent=2), encoding="utf-8"
    )
    from finguard.services import fraud_detection

    fraud_detection.MODEL = None
    fraud_detection.METRICS = None
    fraud_detection.SCALER = None
    return metrics


if __name__ == "__main__":
    print(json.dumps(train(), indent=2))
