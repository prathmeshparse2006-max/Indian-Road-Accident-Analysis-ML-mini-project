"""
main.py
FastAPI backend for RoadSafe India - Indian Road Accident Analysis & Prediction System.
Serves cleaned MoRTH datasets (2019-2024 & 1970-2024) and real trained ML model outputs.
"""

import json
import os
from typing import List, Optional

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROC_DIR = os.path.join(BASE_DIR, "data", "processed")
MODEL_DIR = os.path.join(BASE_DIR, "models")

app = FastAPI(
    title="RoadSafe India API",
    description="Indian Road Accident Analysis & Prediction System (MoRTH 2019-2024)",
    version="1.0.0",
)

# CORS setup for local Vite dev server and deployed Vercel frontend
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "*")
allowed_origins = (
    ["*"]
    if allowed_origins_env.strip() == "*"
    else [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load processed datasets and ML evaluation summary once at startup
state_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_state_accidents_2019_2024.csv"))
ml_panel_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_ml_state_panel_2020_2024.csv"))
nat_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_national_1970_2024.csv"))
road_cat_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_road_categories_2024.csv"))
state_rc_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_state_road_categories_2019_2022.csv"))
violations_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_traffic_violations_2023_2024.csv"))
road_users_df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_road_user_fatalities_2023_2024.csv"))

with open(os.path.join(MODEL_DIR, "ml_evaluation_summary.json"), "r", encoding="utf-8") as f:
    ml_summary = json.load(f)

REGRESSION_MODELS = {
    "linear_regression": joblib.load(os.path.join(MODEL_DIR, "linear_regression.joblib")),
    "svr": joblib.load(os.path.join(MODEL_DIR, "svr_regression.joblib")),
}

CLASSIFICATION_MODELS = {
    "logistic_regression": joblib.load(os.path.join(MODEL_DIR, "logistic_regression.joblib")),
    "logistic_regression_pca": joblib.load(os.path.join(MODEL_DIR, "logistic_regression_pca.joblib")),
    "knn_unscaled": joblib.load(os.path.join(MODEL_DIR, "knn_unscaled.joblib")),
    "knn_scaled": joblib.load(os.path.join(MODEL_DIR, "knn_scaled.joblib")),
    "svm_classification": joblib.load(os.path.join(MODEL_DIR, "svm_classification.joblib")),
    "naive_bayes": joblib.load(os.path.join(MODEL_DIR, "naive_bayes.joblib")),
    "decision_tree": joblib.load(os.path.join(MODEL_DIR, "decision_tree.joblib")),
}

FEATURE_COLS = [
    "prev_accidents",
    "prev_killed",
    "prev_injured",
    "prev_fatal_accidents",
    "prev_fatality_rate_pct",
    "prev_injury_ratio",
    "estimated_pop_lakhs",
]


def _df_records(df: pd.DataFrame) -> list:
    """Convert DataFrame to JSON-safe list of dicts replacing NaN with None."""
    return json.loads(df.to_json(orient="records"))


class PredictRequest(BaseModel):
    model: str = Field(default="linear_regression", description="linear_regression or svr")
    state: str = Field(default="Maharashtra")
    year: int = Field(default=2025, ge=2020, le=2030)
    prev_accidents: float = Field(..., ge=0)
    prev_killed: float = Field(..., ge=0)
    prev_injured: float = Field(..., ge=0)
    prev_fatal_accidents: float = Field(..., ge=0)
    prev_fatality_rate_pct: float = Field(..., ge=0, le=100)
    prev_injury_ratio: float = Field(..., ge=0, le=20)
    estimated_pop_lakhs: float = Field(..., gt=0)


class ClassifyRequest(BaseModel):
    model: str = Field(default="logistic_regression")
    state: Optional[str] = None
    year: Optional[int] = None
    prev_accidents: Optional[float] = Field(default=None, ge=0)
    prev_killed: Optional[float] = Field(default=None, ge=0)
    prev_injured: Optional[float] = Field(default=None, ge=0)
    prev_fatal_accidents: Optional[float] = Field(default=None, ge=0)
    prev_fatality_rate_pct: Optional[float] = Field(default=None, ge=0, le=100)
    prev_injury_ratio: Optional[float] = Field(default=None, ge=0, le=20)
    estimated_pop_lakhs: Optional[float] = Field(default=None, gt=0)


@app.get("/")
def root():
    return {"project": "RoadSafe India", "status": "ok", "docs": "/docs"}


@app.get("/api/health")
def health():
    return {"status": "healthy", "rows": int(len(state_df)), "states": int(state_df["state"].nunique())}


@app.get("/api/states")
def get_states():
    states = sorted(state_df["state"].unique().tolist())
    return {"states": states, "count": len(states)}


@app.get("/api/years")
def get_years():
    years = sorted([int(y) for y in state_df["year"].unique().tolist()])
    return {"years": years, "min_year": min(years), "max_year": max(years)}


@app.get("/api/dashboard")
def get_dashboard(year: Optional[int] = Query(default=2024)):
    available_years = sorted([int(y) for y in state_df["year"].unique()])
    if year is not None and year not in available_years:
        raise HTTPException(status_code=400, detail=f"Year must be one of {available_years}")

    yr_df = state_df[state_df["year"] == year].copy() if year is not None else state_df.copy()
    if year is not None:
        total_accidents = int(yr_df["total_accidents"].sum())
        total_killed = int(yr_df["persons_killed"].sum())
        total_injured = int(yr_df["persons_injured"].sum())
        states_covered = int(yr_df["state"].nunique())
        top_row = yr_df.sort_values("total_accidents", ascending=False).iloc[0]
        state_comparison = _df_records(yr_df.sort_values("total_accidents", ascending=False))
    else:
        total_accidents = int(state_df["total_accidents"].sum())
        total_killed = int(state_df["persons_killed"].sum())
        total_injured = int(state_df["persons_injured"].sum())
        states_covered = int(state_df["state"].nunique())
        agg = (
            state_df.groupby("state", as_index=False)[["total_accidents", "persons_killed", "persons_injured"]]
            .sum()
            .sort_values("total_accidents", ascending=False)
        )
        top_row = agg.iloc[0]
        state_comparison = _df_records(agg)

    yearly_trend = _df_records(
        state_df.groupby("year", as_index=False)
        .agg(
            total_accidents=("total_accidents", "sum"),
            persons_killed=("persons_killed", "sum"),
            persons_injured=("persons_injured", "sum"),
            fatal_accidents=("fatal_accidents", "sum"),
        )
        .sort_values("year")
    )

    top_10 = state_comparison[:10]

    return {
        "selected_year": year,
        "kpis": {
            "total_accidents": total_accidents,
            "total_fatalities": total_killed,
            "total_injured": total_injured,
            "states_covered": states_covered,
            "highest_reporting_state": {
                "state": str(top_row["state"]),
                "accidents": int(top_row["total_accidents"]),
                "fatalities": int(top_row["persons_killed"]),
            },
        },
        "yearly_trend": yearly_trend,
        "top_10_states": top_10,
        "state_comparison": state_comparison,
        "road_categories_2024": _df_records(road_cat_df),
        "traffic_violations_2023_2024": _df_records(violations_df),
        "road_user_fatalities_2023_2024": _df_records(road_users_df),
        "source": "Ministry of Road Transport and Highways (MoRTH), Road Accidents in India Reports (2022 & 2024)",
    }


@app.get("/api/accidents")
def get_accidents(year: Optional[int] = None, state: Optional[str] = None):
    df = state_df.copy()
    if year is not None:
        df = df[df["year"] == year]
    if state:
        df = df[df["state"] == state]
    return {"count": int(len(df)), "records": _df_records(df)}


@app.get("/api/trends")
def get_trends(states: Optional[str] = Query(default="Maharashtra,Tamil Nadu,Uttar Pradesh,Karnataka,Gujarat")):
    selected_states = [s.strip() for s in states.split(",") if s.strip()] if states else []
    national_2019_2024 = _df_records(
        state_df.groupby("year", as_index=False)
        .agg(
            total_accidents=("total_accidents", "sum"),
            persons_killed=("persons_killed", "sum"),
            persons_injured=("persons_injured", "sum"),
            fatal_accidents=("fatal_accidents", "sum"),
        )
        .sort_values("year")
    )
    # Add YoY % change to national trend
    for i in range(len(national_2019_2024)):
        if i == 0:
            national_2019_2024[i]["yoy_accidents_pct"] = None
            national_2019_2024[i]["yoy_killed_pct"] = None
        else:
            prev_a = national_2019_2024[i - 1]["total_accidents"]
            prev_k = national_2019_2024[i - 1]["persons_killed"]
            national_2019_2024[i]["yoy_accidents_pct"] = round(
                (national_2019_2024[i]["total_accidents"] - prev_a) / prev_a * 100, 2
            )
            national_2019_2024[i]["yoy_killed_pct"] = round(
                (national_2019_2024[i]["persons_killed"] - prev_k) / prev_k * 100, 2
            )

    state_sub = state_df[state_df["state"].isin(selected_states)].copy() if selected_states else state_df.copy()
    # Pivot for multi-state line chart
    pivot_acc = state_sub.pivot(index="year", columns="state", values="total_accidents").reset_index()
    pivot_kil = state_sub.pivot(index="year", columns="state", values="persons_killed").reset_index()

    # Growth/decline 2019 vs 2024 per state
    y19 = state_df[state_df["year"] == 2019][["state", "total_accidents", "persons_killed"]].rename(
        columns={"total_accidents": "acc_2019", "persons_killed": "kil_2019"}
    )
    y24 = state_df[state_df["year"] == 2024][["state", "total_accidents", "persons_killed"]].rename(
        columns={"total_accidents": "acc_2024", "persons_killed": "kil_2024"}
    )
    growth = y19.merge(y24, on="state", how="inner")
    growth["acc_change_pct"] = np.round((growth["acc_2024"] - growth["acc_2019"]) / growth["acc_2019"] * 100, 2)
    growth["kil_change_pct"] = np.round((growth["kil_2024"] - growth["kil_2019"]) / growth["kil_2019"] * 100, 2)

    return {
        "national_2019_2024": national_2019_2024,
        "national_historical_1970_2024": _df_records(nat_df),
        "selected_states": selected_states,
        "state_accidents_series": _df_records(pivot_acc),
        "state_killed_series": _df_records(pivot_kil),
        "state_records": _df_records(state_sub),
        "state_growth_2019_2024": _df_records(growth.sort_values("acc_2024", ascending=False)),
    }


@app.get("/api/state-analysis")
def get_state_analysis(
    year: int = Query(default=2024),
    state: str = Query(default="Maharashtra"),
    compare_state: str = Query(default="Karnataka"),
):
    yr_df = state_df[state_df["year"] == year].sort_values("total_accidents", ascending=False).reset_index(drop=True)
    if yr_df.empty:
        raise HTTPException(status_code=404, detail=f"No data for year {year}")
    yr_df["rank_accidents"] = yr_df.index + 1

    st_hist = state_df[state_df["state"] == state].sort_values("year")
    if st_hist.empty:
        raise HTTPException(status_code=404, detail=f"State '{state}' not found")
    cmp_hist = state_df[state_df["state"] == compare_state].sort_values("year")

    st_yr = yr_df[yr_df["state"] == state]
    cmp_yr = yr_df[yr_df["state"] == compare_state]

    # Road category history for selected state (2019-2022)
    st_rc = state_rc_df[state_rc_df["state"] == state].sort_values("year")

    return {
        "year": year,
        "state": state,
        "compare_state": compare_state,
        "ranking": _df_records(yr_df),
        "selected_state_year": _df_records(st_yr)[0] if not st_yr.empty else None,
        "compare_state_year": _df_records(cmp_yr)[0] if not cmp_yr.empty else None,
        "selected_state_history": _df_records(st_hist),
        "compare_state_history": _df_records(cmp_hist),
        "selected_state_road_categories": _df_records(st_rc),
        "heatmap_matrix": _df_records(state_df[["state", "year", "total_accidents", "persons_killed", "fatality_rate_pct"]]),
    }


@app.get("/api/predict/defaults")
def get_predict_defaults(state: str = Query(default="Maharashtra")):
    """Return latest real MoRTH features for a selected state to pre-fill prediction forms."""
    sub = state_df[state_df["state"] == state].sort_values("year")
    if sub.empty:
        raise HTTPException(status_code=404, detail=f"State '{state}' not found")
    latest = sub.iloc[-1]
    return {
        "state": state,
        "base_year": int(latest["year"]),
        "target_year": int(latest["year"]) + 1,
        "features": {
            "prev_accidents": int(latest["total_accidents"]),
            "prev_killed": int(latest["persons_killed"]),
            "prev_injured": int(latest["persons_injured"]),
            "prev_fatal_accidents": int(latest["fatal_accidents"]),
            "prev_fatality_rate_pct": float(latest["fatality_rate_pct"]),
            "prev_injury_ratio": float(latest["injury_to_accident_ratio"]),
            "estimated_pop_lakhs": float(latest["estimated_pop_lakhs"]),
        },
        "feature_descriptions": {
            "prev_accidents": "Previous year's total road accidents",
            "prev_killed": "Previous year's persons killed",
            "prev_injured": "Previous year's persons injured",
            "prev_fatal_accidents": "Previous year's fatal road accidents",
            "prev_fatality_rate_pct": "Previous year's deaths per 100 accidents (%)",
            "prev_injury_ratio": "Previous year's injured-to-accident ratio",
            "estimated_pop_lakhs": "State population (in lakhs)",
        },
    }


@app.post("/api/predict")
def predict_accidents(req: PredictRequest):
    if req.model not in REGRESSION_MODELS:
        raise HTTPException(status_code=400, detail=f"Model must be one of {list(REGRESSION_MODELS.keys())}")

    X = pd.DataFrame([{
        "prev_accidents": req.prev_accidents,
        "prev_killed": req.prev_killed,
        "prev_injured": req.prev_injured,
        "prev_fatal_accidents": req.prev_fatal_accidents,
        "prev_fatality_rate_pct": req.prev_fatality_rate_pct,
        "prev_injury_ratio": req.prev_injury_ratio,
        "estimated_pop_lakhs": req.estimated_pop_lakhs,
        "year": req.year,
    }])[FEATURE_COLS]

    model = REGRESSION_MODELS[req.model]
    pred_raw = float(model.predict(X)[0])
    pred_val = max(0, int(round(pred_raw)))

    model_info = ml_summary["regression"]["models"][req.model]
    diff = pred_val - int(round(req.prev_accidents))
    pct = round((diff / req.prev_accidents) * 100, 2) if req.prev_accidents > 0 else 0.0
    direction = "higher" if diff >= 0 else "lower"

    explanation = (
        f"Using {model_info['name']}, the predicted accident count for {req.state} ({req.year}) is "
        f"{pred_val:,}, which is {abs(diff):,} ({abs(pct):.1f}%) {direction} than the previous year input ({int(req.prev_accidents):,}). "
        f"On unseen 2023-2024 test data, this model achieved R² = {model_info['test_metrics']['r2']} and MAE = {model_info['test_metrics']['mae']:,.0f}."
    )

    return {
        "state": req.state,
        "year": req.year,
        "model": req.model,
        "model_name": model_info["name"],
        "predicted_accidents": pred_val,
        "test_metrics": model_info["test_metrics"],
        "explanation": explanation,
    }


@app.post("/api/classify")
def classify_risk(req: ClassifyRequest):
    if req.model not in CLASSIFICATION_MODELS:
        raise HTTPException(status_code=400, detail=f"Model must be one of {list(CLASSIFICATION_MODELS.keys())}")

    clf_info = ml_summary["classification"]["models"][req.model]
    threshold_info = ml_summary["classification"]["threshold_info"]

    custom_prediction = None
    if req.prev_accidents is not None:
        X = pd.DataFrame([{
            "prev_accidents": req.prev_accidents,
            "prev_killed": req.prev_killed or 0,
            "prev_injured": req.prev_injured or 0,
            "prev_fatal_accidents": req.prev_fatal_accidents or 0,
            "prev_fatality_rate_pct": req.prev_fatality_rate_pct or 0,
            "prev_injury_ratio": req.prev_injury_ratio or 0,
            "estimated_pop_lakhs": req.estimated_pop_lakhs or 100,
            "year": req.year or 2025,
        }])[FEATURE_COLS]
        mdl = CLASSIFICATION_MODELS[req.model]
        pred_cls = int(mdl.predict(X)[0])
        probs = mdl.predict_proba(X)[0].tolist() if hasattr(mdl, "predict_proba") else None
        custom_prediction = {
            "state": req.state or "Custom Input",
            "year": req.year or 2025,
            "predicted_risk": "High-Risk" if pred_cls == 1 else "Low-Risk",
            "probabilities": {
                "Low-Risk": round(float(probs[0]), 4),
                "High-Risk": round(float(probs[1]), 4),
            } if probs else None,
        }

    return {
        "model": req.model,
        "threshold_info": threshold_info,
        "model_evaluation": clf_info,
        "custom_prediction": custom_prediction,
    }


@app.get("/api/clusters")
def get_clusters():
    return ml_summary["clustering"]


@app.get("/api/model-comparison")
def get_model_comparison():
    return {
        "comparison_table": ml_summary["comparison_table"],
        "best_models": ml_summary["best_models"],
        "limitations": ml_summary["limitations"],
        "regression_details": ml_summary["regression"],
        "classification_threshold": ml_summary["classification"]["threshold_info"],
    }
