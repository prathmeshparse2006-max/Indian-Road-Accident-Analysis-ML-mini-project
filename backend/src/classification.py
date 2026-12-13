"""
classification.py
Implements and evaluates the 7 Classification algorithms:
  4. Logistic Regression
  5. Logistic Regression with PCA (StandardScaler + PCA)
  6. KNN without Scaling
  7. KNN with Scaling (StandardScaler)
  8. SVM Classification (RBF SVC)
  9. Naive Bayes (GaussianNB)
 10. Decision Tree (with feature importances & exportable tree structure)
Target: Binary data-driven risk category ('High-Risk' vs 'Low-Risk') defined strictly
from the training split median of total_accidents to avoid data leakage.
"""

import os
import time
import joblib
import numpy as np
import pandas as pd

from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier, export_text

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROC_DIR = os.path.join(BASE_DIR, "data", "processed")
MODEL_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODEL_DIR, exist_ok=True)

CLASSIFICATION_FEATURES = [
    "prev_accidents",
    "prev_killed",
    "prev_injured",
    "prev_fatal_accidents",
    "prev_fatality_rate_pct",
    "prev_injury_ratio",
    "estimated_pop_lakhs",
]


def _eval_classifier(y_true, y_pred):
    cm = confusion_matrix(y_true, y_pred, labels=[0, 1]).tolist()
    report = classification_report(
        y_true, y_pred, labels=[0, 1], target_names=["Low-Risk", "High-Risk"], output_dict=True, zero_division=0
    )
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "confusion_matrix": cm,  # [[TN, FP], [FN, TP]]
        "classification_report": {
            k: {m: round(float(val), 4) for m, val in v.items()} if isinstance(v, dict) else round(float(v), 4)
            for k, v in report.items()
        },
    }


def _tree_to_dict(tree_model, feature_names, node_id=0):
    """Recursively serialize sklearn DecisionTreeClassifier into JSON for frontend rendering."""
    tree = tree_model.tree_
    value = tree.value[node_id][0]
    counts = [int(round(v)) for v in value]
    pred_class = "High-Risk" if counts[1] >= counts[0] else "Low-Risk"
    samples = int(tree.n_node_samples[node_id])
    gini = round(float(tree.impurity[node_id]), 4)

    if tree.feature[node_id] == -2:  # Leaf
        return {
            "id": int(node_id),
            "is_leaf": True,
            "samples": samples,
            "counts": {"Low-Risk": counts[0], "High-Risk": counts[1]},
            "prediction": pred_class,
            "gini": gini,
        }

    feat = feature_names[tree.feature[node_id]]
    thresh = round(float(tree.threshold[node_id]), 2)
    return {
        "id": int(node_id),
        "is_leaf": False,
        "feature": feat,
        "threshold": thresh,
        "samples": samples,
        "counts": {"Low-Risk": counts[0], "High-Risk": counts[1]},
        "prediction": pred_class,
        "gini": gini,
        "left": _tree_to_dict(tree_model, feature_names, int(tree.children_left[node_id])),
        "right": _tree_to_dict(tree_model, feature_names, int(tree.children_right[node_id])),
    }


def train_and_evaluate_classification():
    panel = pd.read_csv(os.path.join(PROC_DIR, "cleaned_ml_state_panel_2020_2024.csv"))

    # Time-aware split: Train = 2020-2022, Test = 2023-2024
    train_df = panel[panel["year"] <= 2022].copy()
    test_df = panel[panel["year"] >= 2023].copy()

    # Compute binary risk threshold strictly from training data median
    risk_threshold = float(train_df["total_accidents"].median())
    train_df["risk_label"] = (train_df["total_accidents"] >= risk_threshold).astype(int)
    test_df["risk_label"] = (test_df["total_accidents"] >= risk_threshold).astype(int)

    X_train = train_df[CLASSIFICATION_FEATURES]
    y_train = train_df["risk_label"]
    X_test = test_df[CLASSIFICATION_FEATURES]
    y_test = test_df["risk_label"]

    model_specs = [
        (
            "logistic_regression",
            "Logistic Regression",
            "Classifies state-year records into High-Risk or Low-Risk using a linear decision boundary on scaled features.",
            Pipeline([("scaler", StandardScaler()), ("model", LogisticRegression(max_iter=1000, random_state=42))]),
        ),
        (
            "logistic_regression_pca",
            "Logistic Regression with PCA",
            "Reduces standardized features into 2 orthogonal Principal Components before Logistic Regression classification.",
            Pipeline([("scaler", StandardScaler()), ("pca", PCA(n_components=2, random_state=42)), ("model", LogisticRegression(max_iter=1000, random_state=42))]),
        ),
        (
            "knn_unscaled",
            "KNN without Scaling",
            "Classifies each state-year based on its 5 nearest neighbors using raw unscaled feature distances.",
            Pipeline([("model", KNeighborsClassifier(n_neighbors=5))]),
        ),
        (
            "knn_scaled",
            "KNN with Scaling",
            "Applies StandardScaler before KNN (k=5) so large-magnitude accident counts do not dominate smaller ratio features.",
            Pipeline([("scaler", StandardScaler()), ("model", KNeighborsClassifier(n_neighbors=5))]),
        ),
        (
            "svm_classification",
            "SVM Classification",
            "Finds an optimal RBF-kernel separating margin between High-Risk and Low-Risk state-year records.",
            Pipeline([("scaler", StandardScaler()), ("model", SVC(kernel="rbf", C=1.0, probability=True, random_state=42))]),
        ),
        (
            "naive_bayes",
            "Naive Bayes",
            "Probabilistic Gaussian Naive Bayes classifier estimating feature likelihoods independently for each risk class.",
            Pipeline([("model", GaussianNB())]),
        ),
        (
            "decision_tree",
            "Decision Tree",
            "Learns interpretable if-else threshold rules (max_depth=3) to classify state-year accident risk.",
            Pipeline([("model", DecisionTreeClassifier(max_depth=3, random_state=42))]),
        ),
    ]

    results = {}
    for key, name, purpose, pipe in model_specs:
        t0 = time.perf_counter()
        pipe.fit(X_train, y_train)
        elapsed = round(time.perf_counter() - t0, 5)

        y_pred_train = pipe.predict(X_train)
        y_pred_test = pipe.predict(X_test)

        joblib.dump(pipe, os.path.join(MODEL_DIR, f"{key}.joblib"))

        records = []
        for (_, row), yt, yp in zip(test_df.iterrows(), y_test, y_pred_test):
            records.append({
                "state": row["state"],
                "year": int(row["year"]),
                "total_accidents": int(row["total_accidents"]),
                "actual": "High-Risk" if yt == 1 else "Low-Risk",
                "predicted": "High-Risk" if yp == 1 else "Low-Risk",
                "correct": bool(yt == yp),
            })

        entry = {
            "name": name,
            "task": "Classification",
            "purpose": purpose,
            "train_metrics": _eval_classifier(y_train, y_pred_train),
            "test_metrics": _eval_classifier(y_test, y_pred_test),
            "training_time_sec": elapsed,
            "predictions": records,
        }

        if key == "logistic_regression_pca":
            pca_step = pipe.named_steps["pca"]
            evr = [round(float(x), 4) for x in pca_step.explained_variance_ratio_]
            entry["pca_info"] = {
                "n_components": int(pca_step.n_components_),
                "explained_variance_ratio": evr,
                "cumulative_variance_ratio": round(float(sum(evr)), 4),
            }

        if key == "decision_tree":
            dt_model = pipe.named_steps["model"]
            importances = [
                {"feature": f, "importance": round(float(imp), 4)}
                for f, imp in zip(CLASSIFICATION_FEATURES, dt_model.feature_importances_)
            ]
            importances.sort(key=lambda x: x["importance"], reverse=True)
            entry["feature_importances"] = importances
            entry["tree_structure"] = _tree_to_dict(dt_model, CLASSIFICATION_FEATURES)
            entry["tree_text"] = export_text(dt_model, feature_names=CLASSIFICATION_FEATURES)

        results[key] = entry

    return {
        "threshold_info": {
            "rule": "High-Risk if total_accidents >= training median; Low-Risk otherwise",
            "threshold_value": int(round(risk_threshold)),
            "train_years": "2020-2022",
            "test_years": "2023-2024",
            "train_rows": int(len(train_df)),
            "test_rows": int(len(test_df)),
            "train_class_balance": {
                "Low-Risk": int((y_train == 0).sum()),
                "High-Risk": int((y_train == 1).sum()),
            },
            "test_class_balance": {
                "Low-Risk": int((y_test == 0).sum()),
                "High-Risk": int((y_test == 1).sum()),
            },
            "disclaimer": "This is a data-driven statistical classification based on historical accident volumes, not an official government safety rating.",
        },
        "models": results,
    }


if __name__ == "__main__":
    import json
    res = train_and_evaluate_classification()
    summary = {
        k: {
            "accuracy": v["test_metrics"]["accuracy"],
            "precision": v["test_metrics"]["precision"],
            "recall": v["test_metrics"]["recall"],
            "f1_score": v["test_metrics"]["f1_score"],
            "cm": v["test_metrics"]["confusion_matrix"],
        }
        for k, v in res["models"].items()
    }
    print("Threshold:", res["threshold_info"]["threshold_value"])
    print(json.dumps(summary, indent=2))
