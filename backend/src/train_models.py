"""
train_models.py
Master training and evaluation script for all 12 ML algorithms in RoadSafe India:
  - 3 Regression models (Linear Regression, Polynomial Regression, SVR)
  - 7 Classification models (Logistic Regression, Logistic Regression + PCA,
    KNN Unscaled, KNN Scaled, SVM Classification, Naive Bayes, Decision Tree)
  - 2 Clustering models (K-Means from Scratch in NumPy, K-Means with Elbow Method)
Saves trained joblib artifacts and ml_evaluation_summary.json into backend/models/.
"""

import json
import os

from regression import train_and_evaluate_regression
from classification import train_and_evaluate_classification
from clustering import train_and_evaluate_clustering

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODEL_DIR, exist_ok=True)


def build_and_save_all_models():
    reg_res = train_and_evaluate_regression()
    clf_res = train_and_evaluate_classification()
    clu_res = train_and_evaluate_clustering()

    # Build structured 12-algorithm comparison table grouped appropriately by task
    comparison = []

    # Regression (3)
    for key in ["linear_regression", "polynomial_regression", "svr"]:
        m = reg_res["models"][key]
        tm = m["test_metrics"]
        comparison.append({
            "id": key,
            "algorithm": m["name"],
            "task": "Regression",
            "dataset_scope": m["dataset_scope"],
            "primary_metric_name": "R2 Score",
            "primary_metric_value": tm["r2"],
            "metrics": {
                "MAE": tm["mae"],
                "MSE": tm["mse"],
                "RMSE": tm["rmse"],
                "R2": tm["r2"],
            },
            "training_time_sec": m["training_time_sec"],
            "purpose": m["purpose"],
        })

    # Classification (7)
    for key in [
        "logistic_regression",
        "logistic_regression_pca",
        "knn_unscaled",
        "knn_scaled",
        "svm_classification",
        "naive_bayes",
        "decision_tree",
    ]:
        m = clf_res["models"][key]
        tm = m["test_metrics"]
        comparison.append({
            "id": key,
            "algorithm": m["name"],
            "task": "Classification",
            "dataset_scope": "State-Year Panel (2020-2024)",
            "primary_metric_name": "Accuracy",
            "primary_metric_value": tm["accuracy"],
            "metrics": {
                "Accuracy": tm["accuracy"],
                "Precision": tm["precision"],
                "Recall": tm["recall"],
                "F1-Score": tm["f1_score"],
            },
            "training_time_sec": m["training_time_sec"],
            "purpose": m["purpose"],
        })

    # Clustering (2)
    for key in ["kmeans_scratch", "kmeans_elbow"]:
        m = clu_res["models"][key]
        comparison.append({
            "id": key,
            "algorithm": m["name"],
            "task": "Clustering",
            "dataset_scope": "36 States/UTs Aggregated Profiles (2019-2024)",
            "primary_metric_name": "Silhouette Score",
            "primary_metric_value": m["silhouette_score"],
            "metrics": {
                "K": m["n_clusters"],
                "Inertia (WCSS)": m["inertia"],
                "Silhouette": m["silhouette_score"],
            },
            "training_time_sec": m["training_time_sec"],
            "purpose": m["purpose"],
        })

    # Determine best model per task on test / clustering evaluation
    reg_state_models = [c for c in comparison if c["task"] == "Regression" and "State-Year" in c["dataset_scope"]]
    best_reg_state = max(reg_state_models, key=lambda x: x["metrics"]["R2"])
    clf_models = [c for c in comparison if c["task"] == "Classification"]
    best_clf = max(clf_models, key=lambda x: (x["metrics"]["F1-Score"], x["metrics"]["Accuracy"]))
    clu_models = [c for c in comparison if c["task"] == "Clustering"]
    best_clu = max(clu_models, key=lambda x: x["metrics"]["Silhouette"])

    summary = {
        "limitations": [
            "State-level annual reporting produces a compact dataset (214 state-year records across 2019-2024; 178 lag-1 rows for supervised ML), which limits deep hyperparameter search and increases variance on smaller Union Territories.",
            "2020 and 2021 numbers were strongly affected by COVID-19 mobility lockdowns, creating a structural dip between training years (2020-2022) and post-pandemic test years (2023-2024).",
            "Annual state aggregates do not capture road-segment geometry, weather, or hourly enforcement patterns.",
        ],
        "best_models": {
            "regression_state_panel": {
                "id": best_reg_state["id"],
                "algorithm": best_reg_state["algorithm"],
                "r2": best_reg_state["metrics"]["R2"],
                "mae": best_reg_state["metrics"]["MAE"],
            },
            "regression_national_trend": {
                "id": "polynomial_regression",
                "algorithm": reg_res["models"]["polynomial_regression"]["name"],
                "r2": reg_res["models"]["polynomial_regression"]["test_metrics"]["r2"],
            },
            "classification": {
                "id": best_clf["id"],
                "algorithm": best_clf["algorithm"],
                "accuracy": best_clf["metrics"]["Accuracy"],
                "f1_score": best_clf["metrics"]["F1-Score"],
            },
            "clustering": {
                "id": best_clu["id"],
                "algorithm": best_clu["algorithm"],
                "silhouette": best_clu["metrics"]["Silhouette"],
            },
        },
        "comparison_table": comparison,
        "regression": reg_res,
        "classification": clf_res,
        "clustering": clu_res,
    }

    out_path = os.path.join(MODEL_DIR, "ml_evaluation_summary.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)

    print(f"\nSaved ML evaluation summary to {out_path}")
    print("Best State Regression:", summary["best_models"]["regression_state_panel"])
    print("Best National Poly Trend:", summary["best_models"]["regression_national_trend"])
    print("Best Classification:", summary["best_models"]["classification"])
    print("Best Clustering:", summary["best_models"]["clustering"])
    return summary


if __name__ == "__main__":
    build_and_save_all_models()
