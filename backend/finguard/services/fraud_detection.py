from pathlib import Path
from typing import Any

import joblib
import numpy as np
import json

MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "model.pkl"
SCALER_PATH = Path(__file__).resolve().parents[1] / "ml" / "scaler.pkl"
MODEL: dict[str, Any] | None = None
METRICS: dict[str, Any] | None = None
SCALER: Any | None = None


def load_model() -> dict[str, Any]:
    global MODEL, METRICS, SCALER
    if MODEL is None:
        metrics_path = MODEL_PATH.with_name("metrics.json")
        if not MODEL_PATH.is_file() or not SCALER_PATH.is_file() or not metrics_path.is_file():
            raise RuntimeError(
                "The fraud model is not trained. Run "
                "'python -m finguard.ml.train_model' from the backend directory."
            )
        MODEL = joblib.load(MODEL_PATH)
        SCALER = joblib.load(SCALER_PATH)
        METRICS = json.loads(metrics_path.read_text(encoding="utf-8"))
    return MODEL


def merchant_risk(merchant: str) -> float:
    merchant_name = merchant.casefold()
    if any(term in merchant_name for term in ("crypto", "wire", "cash", "gift")):
        return 0.9
    if any(term in merchant_name for term in ("grocery", "pharmacy", "utility")):
        return 0.1
    return 0.45


def make_features(transaction: dict) -> np.ndarray:
    return np.array(
        [
            [
                np.log1p(float(transaction["amount"])),
                float(bool(transaction["unusual_time"])),
                float(transaction["beneficiary_status"] == "known"),
                merchant_risk(transaction["merchant"]),
            ]
        ],
        dtype=float,
    )


def explain_prediction(transaction: dict, model: dict[str, Any]) -> list[dict]:
    feature_names = ["amount", "unusual_time", "known_beneficiary", "merchant_type"]
    display_values = [
        f"${transaction['amount']:,.2f}",
        "unusual" if transaction["unusual_time"] else "usual",
        transaction["beneficiary_status"],
        transaction["merchant"],
    ]
    importances = model["classifier"].feature_importances_
    ranked = sorted(
        zip(feature_names, display_values, importances, strict=True),
        key=lambda item: float(item[2]),
        reverse=True,
    )
    return [
        {"factor": name, "observed_value": value, "relative_model_weight": round(float(weight), 4)}
        for name, value, weight in ranked[:3]
    ]


def analyze_transaction(transaction: dict) -> dict:
    model = load_model()
    features = make_features(transaction)
    classifier = model["classifier"]
    fraud_probability = float(classifier.predict_proba(features)[0][1])
    anomaly_score = float(
        model["isolation_forest"].decision_function(SCALER.transform(features))[0]
    )
    calibration = np.asarray(model["calibration_scores"])
    anomaly_probability = float(np.mean(calibration >= anomaly_score))
    risk_score = int(round(100 * (0.8 * fraud_probability + 0.2 * anomaly_probability)))
    risk_level = "HIGH" if risk_score >= 70 else "MEDIUM" if risk_score >= 35 else "LOW"
    reasons = []
    if transaction["unusual_time"]:
        reasons.append("Transaction occurred at an unusual time.")
    if transaction["beneficiary_status"] != "known":
        reasons.append("The beneficiary is not marked as known.")
    if merchant_risk(transaction["merchant"]) >= 0.8:
        reasons.append("Merchant name matches a higher-risk category heuristic.")
    if float(transaction["amount"]) >= 5000:
        reasons.append("Transaction amount is elevated relative to the synthetic training data.")
    if not reasons:
        reasons.append("No configured high-risk indicators were observed.")
    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "fraud_probability": round(fraud_probability, 6),
        "reasons": reasons,
        "model_explanation": explain_prediction(transaction, model),
        "explanation_notice": (
            "These are model-associated factors, not causal conclusions or confirmation of fraud."
        ),
    }
