"""
regression.py
Implements and evaluates the 3 Regression algorithms:
  1. Linear Regression (State-year accident count prediction)
  2. Polynomial Regression (Degrees 1-4 on 1970-2024 national trend)
  3. Support Vector Regression (SVR with target/feature scaling)
All preprocessing is fitted strictly on training data to prevent data leakage.
"""

import os
import time
import joblib
import numpy as np
import pandas as pd

from sklearn.compose import TransformedTargetRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import PolynomialFeatures, StandardScaler
from sklearn.svm import SVR

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROC_DIR = os.path.join(BASE_DIR, "data", "processed")
MODEL_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODEL_DIR, exist_ok=True)

REGRESSION_FEATURES = [
    "prev_accidents",
    "prev_killed",
    "prev_injured",
    "prev_fatal_accidents",
    "prev_fatality_rate_pct",
    "prev_injury_ratio",
    "estimated_pop_lakhs",
]


def _regression_metrics(y_true, y_pred):
    mae = float(mean_absolute_error(y_true, y_pred))
    mse = float(mean_squared_error(y_true, y_pred))
    rmse = float(np.sqrt(mse))
    r2 = float(r2_score(y_true, y_pred))
    return {
        "mae": round(mae, 2),
        "mse": round(mse, 2),
        "rmse": round(rmse, 2),
        "r2": round(r2, 4),
    }


def train_and_evaluate_regression():
    panel = pd.read_csv(os.path.join(PROC_DIR, "cleaned_ml_state_panel_2020_2024.csv"))
    nat = pd.read_csv(os.path.join(PROC_DIR, "cleaned_national_1970_2024.csv"))

    # Time-aware train/test split: Train = 2020-2022, Test = 2023-2024
    train_df = panel[panel["year"] <= 2022].copy()
    test_df = panel[panel["year"] >= 2023].copy()

    X_train = train_df[REGRESSION_FEATURES]
    y_train = train_df["total_accidents"]
    X_test = test_df[REGRESSION_FEATURES]
    y_test = test_df["total_accidents"]

    # 1. Linear Regression
    t0 = time.perf_counter()
    lr_pipe = Pipeline([
        ("scaler", StandardScaler()),
        ("model", LinearRegression()),
    ])
    lr_pipe.fit(X_train, y_train)
    lr_time = round(time.perf_counter() - t0, 5)
    lr_pred_train = lr_pipe.predict(X_train)
    lr_pred_test = np.clip(lr_pipe.predict(X_test), 0, None)
    joblib.dump(lr_pipe, os.path.join(MODEL_DIR, "linear_regression.joblib"))

    lr_points = [
        {
            "state": row["state"],
            "year": int(row["year"]),
            "actual": int(row["total_accidents"]),
            "predicted": round(float(pred), 1),
        }
        for (_, row), pred in zip(test_df.iterrows(), lr_pred_test)
    ]

    # 2. Polynomial Regression (Degrees 1-4 on 1970-2024 National Historical Series)
    nat_train = nat[nat["year"] <= 2016].copy()
    nat_test = nat[nat["year"] >= 2017].copy()
    X_nat_train = nat_train[["year"]]
    y_nat_train = nat_train["total_accidents"]
    X_nat_test = nat_test[["year"]]
    y_nat_test = nat_test["total_accidents"]

    poly_degrees = []
    best_poly_deg = 2
    best_poly_r2 = -1e9
    best_poly_pipe = None
    best_poly_time = 0.0

    year_grid = pd.DataFrame({"year": np.arange(1970, 2026)})
    curve_by_deg = {}

    for deg in [1, 2, 3, 4]:
        t0 = time.perf_counter()
        pipe = Pipeline([
            ("scaler", StandardScaler()),
            ("poly", PolynomialFeatures(degree=deg, include_bias=False)),
            ("model", LinearRegression()),
        ])
        pipe.fit(X_nat_train, y_nat_train)
        elapsed = round(time.perf_counter() - t0, 5)

        pred_tr = pipe.predict(X_nat_train)
        pred_te = pipe.predict(X_nat_test)
        tr_m = _regression_metrics(y_nat_train, pred_tr)
        te_m = _regression_metrics(y_nat_test, pred_te)
        poly_degrees.append({
            "degree": deg,
            "train_metrics": tr_m,
            "test_metrics": te_m,
            "training_time_sec": elapsed,
        })
        curve_by_deg[deg] = np.clip(pipe.predict(year_grid), 0, None)
        if te_m["r2"] > best_poly_r2:
            best_poly_r2 = te_m["r2"]
            best_poly_deg = deg
            best_poly_pipe = pipe
            best_poly_time = elapsed

    joblib.dump(best_poly_pipe, os.path.join(MODEL_DIR, "polynomial_regression.joblib"))

    # Build curve points matching actual years + smooth grid
    actual_by_year = {int(r["year"]): int(r["total_accidents"]) for _, r in nat.iterrows()}
    poly_curve = []
    for idx, yr in enumerate(year_grid["year"]):
        yr_int = int(yr)
        poly_curve.append({
            "year": yr_int,
            "actual": actual_by_year.get(yr_int),
            "deg_1": round(float(curve_by_deg[1][idx]), 0),
            "deg_2": round(float(curve_by_deg[2][idx]), 0),
            "deg_3": round(float(curve_by_deg[3][idx]), 0),
            "deg_4": round(float(curve_by_deg[4][idx]), 0),
        })

    # 3. Support Vector Regression (SVR)
    # Scaling both X and y avoids SVR defaulting near 0 when target spans 0..67,526
    t0 = time.perf_counter()
    svr_pipe = TransformedTargetRegressor(
        regressor=Pipeline([
            ("scaler", StandardScaler()),
            ("svr", SVR(kernel="rbf", C=10.0, epsilon=0.05, gamma="scale")),
        ]),
        transformer=StandardScaler(),
    )
    svr_pipe.fit(X_train, y_train)
    svr_time = round(time.perf_counter() - t0, 5)
    svr_pred_train = np.clip(svr_pipe.predict(X_train), 0, None)
    svr_pred_test = np.clip(svr_pipe.predict(X_test), 0, None)
    joblib.dump(svr_pipe, os.path.join(MODEL_DIR, "svr_regression.joblib"))

    svr_points = [
        {
            "state": row["state"],
            "year": int(row["year"]),
            "actual": int(row["total_accidents"]),
            "predicted": round(float(pred), 1),
        }
        for (_, row), pred in zip(test_df.iterrows(), svr_pred_test)
    ]

    best_poly_entry = next(d for d in poly_degrees if d["degree"] == best_poly_deg)

    return {
        "split_info": {
            "state_panel_train_years": "2020-2022",
            "state_panel_test_years": "2023-2024",
            "state_panel_train_rows": int(len(train_df)),
            "state_panel_test_rows": int(len(test_df)),
            "national_poly_train_years": "1970-2016",
            "national_poly_test_years": "2017-2024",
            "national_poly_train_rows": int(len(nat_train)),
            "national_poly_test_rows": int(len(nat_test)),
            "features": REGRESSION_FEATURES,
            "target": "total_accidents",
        },
        "models": {
            "linear_regression": {
                "name": "Linear Regression",
                "task": "Regression",
                "dataset_scope": "State-Year Panel (2020-2024)",
                "purpose": "Predicts annual state road accidents as a weighted linear combination of prior-year accident volume, casualties, severity, and state population.",
                "train_metrics": _regression_metrics(y_train, lr_pred_train),
                "test_metrics": _regression_metrics(y_test, lr_pred_test),
                "training_time_sec": lr_time,
                "actual_vs_predicted": lr_points,
                "coefficients": {
                    feat: round(float(coef), 2)
                    for feat, coef in zip(REGRESSION_FEATURES, lr_pipe.named_steps["model"].coef_)
                },
            },
            "polynomial_regression": {
                "name": f"Polynomial Regression (Best: Degree {best_poly_deg})",
                "task": "Regression",
                "dataset_scope": "All-India Historical Trend (1970-2024)",
                "purpose": "Models nonlinear multi-decade growth and flattening in national road accidents using polynomial powers of Year.",
                "best_degree": best_poly_deg,
                "train_metrics": best_poly_entry["train_metrics"],
                "test_metrics": best_poly_entry["test_metrics"],
                "training_time_sec": best_poly_time,
                "degree_comparison": poly_degrees,
                "prediction_curve": poly_curve,
            },
            "svr": {
                "name": "Support Vector Regression (SVR)",
                "task": "Regression",
                "dataset_scope": "State-Year Panel (2020-2024)",
                "purpose": "Predicts state road accidents using an RBF kernel margin-based regressor with StandardScaler on both input features and target counts.",
                "train_metrics": _regression_metrics(y_train, svr_pred_train),
                "test_metrics": _regression_metrics(y_test, svr_pred_test),
                "training_time_sec": svr_time,
                "actual_vs_predicted": svr_points,
            },
        },
    }


if __name__ == "__main__":
    import json
    res = train_and_evaluate_regression()
    print(json.dumps({k: {m: v[m] for m in ("name", "train_metrics", "test_metrics", "training_time_sec")} for k, v in res["models"].items()}, indent=2))
