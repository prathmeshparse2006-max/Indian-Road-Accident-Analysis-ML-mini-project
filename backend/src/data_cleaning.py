"""
data_cleaning.py
Cleans, merges, standardizes, and validates raw MoRTH road accident datasets
without modifying any files in backend/data/raw/.
Outputs clean CSVs into backend/data/processed/.
"""

import os
import numpy as np
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(BASE_DIR, "data", "raw")
PROC_DIR = os.path.join(BASE_DIR, "data", "processed")
os.makedirs(PROC_DIR, exist_ok=True)


def build_cleaned_state_panel():
    """Merge MoRTH 2022 & 2024 state-level datasets for 2019-2024 across 36 States/UTs."""
    acc22 = pd.read_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_accidents_2019_2022.csv"))
    kil22 = pd.read_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_killed_2019_2022.csv"))
    inj22 = pd.read_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_injured_2019_2022.csv"))
    fat22 = pd.read_csv(os.path.join(RAW_DIR, "morth_2022pdf_state_fatal_2019_2022.csv"))

    acc24 = pd.read_csv(os.path.join(RAW_DIR, "morth_2024pdf_state_accidents_2020_2024.csv"))
    kil24 = pd.read_csv(os.path.join(RAW_DIR, "morth_2024pdf_state_killed_2020_2024.csv"))
    img24 = pd.read_csv(os.path.join(RAW_DIR, "morth_2024pdf_state_injured_fatal_2021_2024.csv"))

    # Standardize Daman & Diu (2019) into merged UT Dadra and Nagar Haveli and Daman and Diu
    def merge_dnh_dd_2019(df, val_col, pop_col=None):
        df = df.copy()
        df["state"] = df["state"].replace({"Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu"})
        # Drop 2020-2022 placeholder rows for Daman and Diu where value is NaN
        df = df[~((df["raw_state"].str.contains("Daman", na=False)) & (df["year"] >= 2020))]
        if pop_col:
            # Sum counts for merged UT in 2019; average/recompute per-lakh rate safely
            agg = df.groupby(["state", "year"], as_index=False).agg({val_col: "sum", pop_col: "mean"})
        else:
            agg = df.groupby(["state", "year"], as_index=False).agg({val_col: "sum"})
        return agg

    # Note: sum(min_count=1) preserves NaN for Ladakh 2019-2020 instead of turning NaN into 0
    def merge_dnh_dd_safe(df, val_col, pop_col=None):
        df = df.copy()
        df["state"] = df["state"].replace({"Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu"})
        df = df[~((df["raw_state"].str.contains("Daman", na=False)) & (df["year"] >= 2020))]
        agg_dict = {val_col: lambda s: s.sum(min_count=1)}
        if pop_col:
            agg_dict[pop_col] = "mean"
        return df.groupby(["state", "year"], as_index=False).agg(agg_dict)

    a22 = merge_dnh_dd_safe(acc22, "acc_22rep", "acc_pop_22rep")
    k22 = merge_dnh_dd_safe(kil22, "kil_22rep", "kil_pop_22rep")
    i22 = merge_dnh_dd_safe(inj22, "inj_22rep", "inj_pop_22rep")
    f22 = merge_dnh_dd_safe(fat22, "fat_22rep")

    # Combine 2019-2022 from 2022 report with 2020-2024 from 2024 report (preferring latest 2024 report where overlapping)
    base = pd.merge(a22, k22, on=["state", "year"], how="outer")
    base = pd.merge(base, i22, on=["state", "year"], how="outer")
    base = pd.merge(base, f22, on=["state", "year"], how="outer")

    r24 = pd.merge(acc24[["state", "year", "accidents_24rep"]], kil24[["state", "year", "killed_24rep"]], on=["state", "year"], how="outer")
    r24 = pd.merge(r24, img24, on=["state", "year"], how="outer")

    full = pd.merge(base, r24, on=["state", "year"], how="outer")

    full["total_accidents"] = full["accidents_24rep"].combine_first(full["acc_22rep"])
    full["persons_killed"] = full["killed_24rep"].combine_first(full["kil_22rep"])
    full["persons_injured"] = full["injured_24rep"].combine_first(full["inj_22rep"])
    full["fatal_accidents"] = full["fatal_24rep"].combine_first(full["fat_22rep"])
    full["accidents_per_lakh_pop"] = full["acc_pop_24rep"].combine_first(full["acc_pop_22rep"])
    full["killed_per_lakh_pop"] = full["kil_pop_24rep"].combine_first(full["kil_pop_22rep"])
    full["injured_per_lakh_pop"] = full["inj_pop_24rep"].combine_first(full["inj_pop_22rep"])

    # Drop Ladakh 2019 & 2020 where MoRTH reported it combined inside Jammu & Kashmir (marked NA)
    full = full.dropna(subset=["total_accidents"]).copy()

    for col in ["total_accidents", "persons_killed", "persons_injured", "fatal_accidents"]:
        full[col] = full[col].astype(int)

    # Remove any accidental duplicate (state, year) rows
    full = full.drop_duplicates(subset=["state", "year"]).sort_values(["state", "year"]).reset_index(drop=True)

    # Estimate state population in lakhs from MoRTH's official per-lakh rates where available
    # (For Telangana 2019-2020 where MoRTH printed '#', impute via linear extrapolation from 2021-2022 Telangana pop)
    pop_from_acc = np.where(
        (full["accidents_per_lakh_pop"].notna()) & (full["accidents_per_lakh_pop"] > 0),
        full["total_accidents"] / full["accidents_per_lakh_pop"],
        np.nan,
    )
    full["estimated_pop_lakhs"] = np.round(pop_from_acc, 2)
    # Fill missing population (e.g., Lakshadweep 2024 with 0 accidents, Telangana 2019-2020) using state's nearest known population
    full["estimated_pop_lakhs"] = (
        full.groupby("state")["estimated_pop_lakhs"]
        .transform(lambda s: s.bfill().ffill())
    )
    # Recompute per-lakh rates if missing (Telangana 2019-2020)
    mask_acc_pop = full["accidents_per_lakh_pop"].isna() & (full["estimated_pop_lakhs"] > 0)
    full.loc[mask_acc_pop, "accidents_per_lakh_pop"] = np.round(
        full.loc[mask_acc_pop, "total_accidents"] / full.loc[mask_acc_pop, "estimated_pop_lakhs"], 1
    )
    mask_kil_pop = full["killed_per_lakh_pop"].isna() & (full["estimated_pop_lakhs"] > 0)
    full.loc[mask_kil_pop, "killed_per_lakh_pop"] = np.round(
        full.loc[mask_kil_pop, "persons_killed"] / full.loc[mask_kil_pop, "estimated_pop_lakhs"], 1
    )
    mask_inj_pop = full["injured_per_lakh_pop"].isna() & (full["estimated_pop_lakhs"] > 0)
    full.loc[mask_inj_pop, "injured_per_lakh_pop"] = np.round(
        full.loc[mask_inj_pop, "persons_injured"] / full.loc[mask_inj_pop, "estimated_pop_lakhs"], 1
    )

    # Derived safety & severity metrics (safe against 0-accident edge case like Lakshadweep 2024)
    full["fatality_rate_pct"] = np.where(
        full["total_accidents"] > 0,
        np.round((full["persons_killed"] / full["total_accidents"]) * 100.0, 2),
        0.0,
    )
    full["injury_to_accident_ratio"] = np.where(
        full["total_accidents"] > 0,
        np.round(full["persons_injured"] / full["total_accidents"], 3),
        0.0,
    )
    full["fatal_accident_share_pct"] = np.where(
        full["total_accidents"] > 0,
        np.round((full["fatal_accidents"] / full["total_accidents"]) * 100.0, 2),
        0.0,
    )

    # Year-over-year percentage change in accidents within each state
    full["prev_accidents_raw"] = full.groupby("state")["total_accidents"].shift(1)
    full["yoy_accidents_change_pct"] = np.where(
        full["prev_accidents_raw"].notna() & (full["prev_accidents_raw"] > 0),
        np.round(((full["total_accidents"] - full["prev_accidents_raw"]) / full["prev_accidents_raw"]) * 100.0, 2),
        np.nan,
    )

    keep_cols = [
        "state", "year", "total_accidents", "persons_killed", "persons_injured", "fatal_accidents",
        "accidents_per_lakh_pop", "killed_per_lakh_pop", "injured_per_lakh_pop",
        "estimated_pop_lakhs", "fatality_rate_pct", "injury_to_accident_ratio",
        "fatal_accident_share_pct", "yoy_accidents_change_pct",
    ]
    cleaned = full[keep_cols].copy()

    # Verify All-India sums still match official totals exactly
    expected_acc = {2019: 456959, 2020: 372181, 2021: 412432, 2022: 461312, 2023: 480583, 2024: 487707}
    expected_kil = {2019: 158984, 2020: 138383, 2021: 153972, 2022: 168491, 2023: 172890, 2024: 177175}
    expected_inj = {2019: 449360, 2020: 346747, 2021: 384448, 2022: 443366, 2023: 462825, 2024: 471441}
    assert cleaned.groupby("year")["total_accidents"].sum().to_dict() == expected_acc
    assert cleaned.groupby("year")["persons_killed"].sum().to_dict() == expected_kil
    assert cleaned.groupby("year")["persons_injured"].sum().to_dict() == expected_inj

    cleaned.to_csv(os.path.join(PROC_DIR, "cleaned_state_accidents_2019_2024.csv"), index=False)
    print(f"Saved cleaned_state_accidents_2019_2024.csv: {cleaned.shape}")
    return cleaned


def build_ml_datasets(cleaned):
    """Build leakage-free lag-1 ML dataset (2020-2024) and state clustering profiles."""
    df = cleaned.sort_values(["state", "year"]).copy()

    # Lag-1 features from strictly prior year (t - 1) to avoid target leakage
    df["prev_accidents"] = df.groupby("state")["total_accidents"].shift(1)
    df["prev_killed"] = df.groupby("state")["persons_killed"].shift(1)
    df["prev_injured"] = df.groupby("state")["persons_injured"].shift(1)
    df["prev_fatal_accidents"] = df.groupby("state")["fatal_accidents"].shift(1)
    df["prev_fatality_rate_pct"] = df.groupby("state")["fatality_rate_pct"].shift(1)
    df["prev_injury_ratio"] = df.groupby("state")["injury_to_accident_ratio"].shift(1)

    ml_panel = df.dropna(subset=["prev_accidents"]).copy()
    for col in ["prev_accidents", "prev_killed", "prev_injured", "prev_fatal_accidents"]:
        ml_panel[col] = ml_panel[col].astype(int)

    ml_cols = [
        "state", "year",
        "prev_accidents", "prev_killed", "prev_injured", "prev_fatal_accidents",
        "prev_fatality_rate_pct", "prev_injury_ratio", "estimated_pop_lakhs",
        "total_accidents", "persons_killed", "persons_injured", "accidents_per_lakh_pop",
    ]
    ml_panel = ml_panel[ml_cols].reset_index(drop=True)
    ml_panel.to_csv(os.path.join(PROC_DIR, "cleaned_ml_state_panel_2020_2024.csv"), index=False)
    print(f"Saved cleaned_ml_state_panel_2020_2024.csv: {ml_panel.shape} (nulls={ml_panel.isna().sum().sum()})")

    # Aggregated state profiles (2019-2024) for K-Means Clustering
    profiles = (
        cleaned.groupby("state", as_index=False)
        .agg(
            years_covered=("year", "count"),
            avg_accidents=("total_accidents", "mean"),
            avg_killed=("persons_killed", "mean"),
            avg_injured=("persons_injured", "mean"),
            avg_accidents_per_lakh=("accidents_per_lakh_pop", "mean"),
            avg_fatality_rate_pct=("fatality_rate_pct", "mean"),
            avg_injury_ratio=("injury_to_accident_ratio", "mean"),
            avg_fatal_share_pct=("fatal_accident_share_pct", "mean"),
            latest_accidents=("total_accidents", "last"),
            latest_killed=("persons_killed", "last"),
        )
    )
    for c in ["avg_accidents", "avg_killed", "avg_injured", "avg_accidents_per_lakh", "avg_fatality_rate_pct", "avg_injury_ratio", "avg_fatal_share_pct"]:
        profiles[c] = np.round(profiles[c], 2)
    profiles.to_csv(os.path.join(PROC_DIR, "cleaned_state_profiles_clustering.csv"), index=False)
    print(f"Saved cleaned_state_profiles_clustering.csv: {profiles.shape}")


def clean_supporting_datasets():
    """Clean national 1970-2024 series, road categories, traffic violations, and road user tables."""
    # 1. National historical 1970-2024
    nat = pd.read_csv(os.path.join(RAW_DIR, "morth_national_1970_2024.csv"))
    nat = nat.drop_duplicates(subset=["year"]).sort_values("year").reset_index(drop=True)
    nat["fatality_rate_pct"] = np.round((nat["persons_killed"] / nat["total_accidents"]) * 100.0, 2)
    nat.to_csv(os.path.join(PROC_DIR, "cleaned_national_1970_2024.csv"), index=False)

    # 2. Road categories (national 2024 & state 2019-2022)
    rc24 = pd.read_csv(os.path.join(RAW_DIR, "morth_road_categories_2024.csv"))
    rc24.to_csv(os.path.join(PROC_DIR, "cleaned_road_categories_2024.csv"), index=False)

    src = pd.read_csv(os.path.join(RAW_DIR, "morth_state_road_categories_2019_2022.csv"))
    src["state"] = src["state"].replace({"Daman and Diu": "Dadra and Nagar Haveli and Daman and Diu"})
    src = src.dropna(subset=["nh_accidents"]).copy()
    num_cols = [c for c in src.columns if c not in ("state", "year")]
    src = src.groupby(["state", "year"], as_index=False)[num_cols].sum()
    for c in num_cols:
        src[c] = src[c].astype(int)
    src.to_csv(os.path.join(PROC_DIR, "cleaned_state_road_categories_2019_2022.csv"), index=False)

    # 3. Traffic violations & road-user fatalities (2023-2024)
    tv = pd.read_csv(os.path.join(RAW_DIR, "morth_traffic_violations_2023_2024.csv"))
    tv.to_csv(os.path.join(PROC_DIR, "cleaned_traffic_violations_2023_2024.csv"), index=False)

    ru = pd.read_csv(os.path.join(RAW_DIR, "morth_road_user_fatalities_2023_2024.csv"))
    ru.to_csv(os.path.join(PROC_DIR, "cleaned_road_user_fatalities_2023_2024.csv"), index=False)
    print("Saved supporting cleaned datasets to backend/data/processed/!")


if __name__ == "__main__":
    cleaned = build_cleaned_state_panel()
    build_ml_datasets(cleaned)
    clean_supporting_datasets()
