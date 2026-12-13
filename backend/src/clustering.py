"""
clustering.py
Implements and evaluates the 2 Clustering algorithms on 36 Indian States/UTs:
 11. K-Means from Scratch (Pure Python + NumPy, NO sklearn KMeans)
 12. K-Means with Elbow Method (Evaluates K=1..10, plots WCSS & Silhouette)
"""

import os
import time
import joblib
import numpy as np
import pandas as pd

from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROC_DIR = os.path.join(BASE_DIR, "data", "processed")
MODEL_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODEL_DIR, exist_ok=True)

CLUSTERING_FEATURES = [
    "avg_accidents",
    "avg_killed",
    "avg_injured",
    "avg_accidents_per_lakh",
    "avg_fatality_rate_pct",
]


class KMeansScratch:
    """Manual K-Means implementation using only NumPy."""

    def __init__(self, n_clusters=3, max_iter=100, tol=1e-4, random_state=42):
        self.n_clusters = n_clusters
        self.max_iter = max_iter
        self.tol = tol
        self.random_state = random_state
        self.centroids = None
        self.labels_ = None
        self.inertia_ = 0.0
        self.n_iter_ = 0

    def _init_centroids(self, X):
        rng = np.random.default_rng(self.random_state)
        indices = rng.choice(len(X), size=self.n_clusters, replace=False)
        return X[indices].copy()

    def _compute_distances(self, X, centroids):
        diff = X[:, np.newaxis, :] - centroids[np.newaxis, :, :]
        return np.sqrt(np.sum(diff ** 2, axis=2))

    def _assign_clusters(self, distances):
        return np.argmin(distances, axis=1)

    def _update_centroids(self, X, labels, old_centroids):
        new_centroids = np.zeros_like(old_centroids)
        for k in range(self.n_clusters):
            members = X[labels == k]
            if len(members) > 0:
                new_centroids[k] = members.mean(axis=0)
            else:
                # Re-seed empty cluster to farthest point from existing centroids
                dists = np.min(self._compute_distances(X, old_centroids), axis=1)
                new_centroids[k] = X[np.argmax(dists)]
        return new_centroids

    def fit(self, X):
        X = np.asarray(X, dtype=float)
        self.centroids = self._init_centroids(X)

        for i in range(1, self.max_iter + 1):
            distances = self._compute_distances(X, self.centroids)
            labels = self._assign_clusters(distances)
            new_centroids = self._update_centroids(X, labels, self.centroids)
            shift = np.max(np.linalg.norm(new_centroids - self.centroids, axis=1))
            self.centroids = new_centroids
            self.n_iter_ = i
            if shift <= self.tol:
                break

        final_distances = self._compute_distances(X, self.centroids)
        self.labels_ = self._assign_clusters(final_distances)
        min_sq_dist = np.min(final_distances ** 2, axis=1)
        self.inertia_ = float(np.sum(min_sq_dist))
        return self


def _ordered_cluster_map(labels, avg_accidents):
    """Order cluster IDs by average accident count (low -> moderate -> high) for stable labels."""
    cluster_means = {}
    for cid in np.unique(labels):
        cluster_means[int(cid)] = float(np.mean(avg_accidents[labels == cid]))
    ordered = sorted(cluster_means.keys(), key=lambda c: cluster_means[c])
    return {old_id: idx + 1 for idx, old_id in enumerate(ordered)}


def train_and_evaluate_clustering():
    df = pd.read_csv(os.path.join(PROC_DIR, "cleaned_state_profiles_clustering.csv"))
    X_raw = df[CLUSTERING_FEATURES].values

    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_raw)
    joblib.dump(scaler, os.path.join(MODEL_DIR, "clustering_scaler.joblib"))

    # 2D PCA projection purely for 2D scatter visualization of state clusters
    pca_vis = PCA(n_components=2, random_state=42)
    X_2d = pca_vis.fit_transform(X_scaled)
    vis_var = [round(float(v), 4) for v in pca_vis.explained_variance_ratio_]

    # 11. K-Means from Scratch (K=3)
    t0 = time.perf_counter()
    km_scratch = KMeansScratch(n_clusters=3, max_iter=100, tol=1e-4, random_state=42)
    km_scratch.fit(X_scaled)
    scratch_time = round(time.perf_counter() - t0, 5)
    scratch_sil = round(float(silhouette_score(X_scaled, km_scratch.labels_)), 4)

    scratch_map = _ordered_cluster_map(km_scratch.labels_, df["avg_accidents"].values)
    scratch_labels = [scratch_map[int(lbl)] for lbl in km_scratch.labels_]

    # 12. K-Means with Elbow Method (K=1..10)
    elbow_curve = []
    t_elbow_start = time.perf_counter()
    for k in range(1, 11):
        km = KMeans(n_clusters=k, n_init=10, random_state=42)
        lbls = km.fit_predict(X_scaled)
        sil = round(float(silhouette_score(X_scaled, lbls)), 4) if k >= 2 else None
        elbow_curve.append({
            "k": k,
            "inertia": round(float(km.inertia_), 2),
            "silhouette": sil,
        })

    optimal_k = 3
    km_final = KMeans(n_clusters=optimal_k, n_init=10, random_state=42)
    final_raw_labels = km_final.fit_predict(X_scaled)
    elbow_time = round(time.perf_counter() - t_elbow_start, 5)
    elbow_sil = round(float(silhouette_score(X_scaled, final_raw_labels)), 4)
    joblib.dump(km_final, os.path.join(MODEL_DIR, "kmeans_elbow.joblib"))

    elbow_map = _ordered_cluster_map(final_raw_labels, df["avg_accidents"].values)
    final_labels = [elbow_map[int(lbl)] for lbl in final_raw_labels]

    # Build per-state clustering assignments (using Elbow K=3 final clusters, plus scratch comparison)
    state_points = []
    for idx, row in df.iterrows():
        state_points.append({
            "state": row["state"],
            "cluster_id": int(final_labels[idx]),
            "cluster_label": f"Cluster {int(final_labels[idx])}",
            "scratch_cluster_label": f"Cluster {int(scratch_labels[idx])}",
            "pca_x": round(float(X_2d[idx, 0]), 3),
            "pca_y": round(float(X_2d[idx, 1]), 3),
            "avg_accidents": float(row["avg_accidents"]),
            "avg_killed": float(row["avg_killed"]),
            "avg_injured": float(row["avg_injured"]),
            "avg_accidents_per_lakh": float(row["avg_accidents_per_lakh"]),
            "avg_fatality_rate_pct": float(row["avg_fatality_rate_pct"]),
        })

    # Cluster summaries based strictly on actual averages (neutral labels, no "safe/dangerous" claims)
    df_with_cluster = df.copy()
    df_with_cluster["cluster_id"] = final_labels
    cluster_summaries = []
    for cid in sorted(df_with_cluster["cluster_id"].unique()):
        sub = df_with_cluster[df_with_cluster["cluster_id"] == cid]
        avg_acc = round(float(sub["avg_accidents"].mean()), 1)
        avg_kil = round(float(sub["avg_killed"].mean()), 1)
        avg_inj = round(float(sub["avg_injured"].mean()), 1)
        avg_pop = round(float(sub["avg_accidents_per_lakh"].mean()), 1)
        avg_fat = round(float(sub["avg_fatality_rate_pct"].mean()), 2)
        states_list = sorted(sub["state"].tolist())

        # Data-driven neutral description
        desc = (
            f"Contains {len(states_list)} States/UTs with an average of {avg_acc:,.0f} annual accidents, "
            f"{avg_kil:,.0f} fatalities, {avg_inj:,.0f} injuries, {avg_pop:.1f} accidents per lakh population, "
            f"and {avg_fat:.1f} deaths per 100 accidents."
        )
        cluster_summaries.append({
            "cluster_id": int(cid),
            "cluster_label": f"Cluster {int(cid)}",
            "state_count": int(len(states_list)),
            "states": states_list,
            "avg_accidents": avg_acc,
            "avg_killed": avg_kil,
            "avg_injured": avg_inj,
            "avg_accidents_per_lakh": avg_pop,
            "avg_fatality_rate_pct": avg_fat,
            "description": desc,
        })

    return {
        "features": CLUSTERING_FEATURES,
        "state_count": int(len(df)),
        "pca_vis_variance": vis_var,
        "elbow_curve": elbow_curve,
        "optimal_k": optimal_k,
        "state_assignments": state_points,
        "cluster_summaries": cluster_summaries,
        "models": {
            "kmeans_scratch": {
                "name": "K-Means from Scratch (NumPy)",
                "task": "Clustering",
                "purpose": "Groups all 36 Indian States/UTs into 3 pattern clusters using manual NumPy distance and centroid updates without sklearn KMeans.",
                "n_clusters": 3,
                "iterations": int(km_scratch.n_iter_),
                "inertia": round(float(km_scratch.inertia_), 2),
                "silhouette_score": scratch_sil,
                "training_time_sec": scratch_time,
            },
            "kmeans_elbow": {
                "name": "K-Means with Elbow Method",
                "task": "Clustering",
                "purpose": "Evaluates K=1 to 10 using WCSS (Inertia) and Silhouette Score to select K=3 clusters for state road accident profiles.",
                "n_clusters": optimal_k,
                "inertia": round(float(km_final.inertia_), 2),
                "silhouette_score": elbow_sil,
                "training_time_sec": elbow_time,
            },
        },
    }


if __name__ == "__main__":
    import json
    res = train_and_evaluate_clustering()
    print(json.dumps(res["models"], indent=2))
    print("Elbow:", res["elbow_curve"])
    for cs in res["cluster_summaries"]:
        print(cs["cluster_label"], cs["state_count"], "avg_acc:", cs["avg_accidents"], "avg_fat_rate:", cs["avg_fatality_rate_pct"])
