import React, { useEffect, useState } from "react";
import {
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { api, formatNumber } from "../services/api";
import { StatCard } from "../components/StatCard";
import { ChartCard } from "../components/ChartCard";
import { LoadingState, ErrorState } from "../components/StatusBox";

const CLUSTER_COLORS = {
  1: "#16a34a",
  2: "#ea580c",
  3: "#dc2626",
};

export function ClusteringPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = () => {
    setLoading(true);
    setError("");
    api
      .getClusters()
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !data) return <LoadingState message="Running state clustering analysis..." />;
  if (error && !data) return <ErrorState error={error} onRetry={loadData} />;
  if (!data) return null;

  const { elbow_curve, state_assignments, cluster_summaries, models, pca_vis_variance } = data;
  const scratch = models.kmeans_scratch;
  const elbow = models.kmeans_elbow;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">State Clustering (K-Means & Elbow Method)</h2>
        <p className="text-sm text-slate-500">
          Grouping all 36 Indian States/UTs by multi-year accident, fatality, injury, and per-capita patterns (2019–2024)
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Optimal Clusters (K)"
          value={data.optimal_k}
          subtext="Selected from Elbow curve"
          tone="navy"
        />
        <StatCard
          label="K-Means Scratch (NumPy)"
          value={`Inertia ${scratch.inertia}`}
          subtext={`Converged in ${scratch.iterations} iters · Sil: ${scratch.silhouette_score}`}
        />
        <StatCard
          label="K-Means Elbow (n_init=10)"
          value={`Inertia ${elbow.inertia}`}
          subtext={`Silhouette Score: ${elbow.silhouette_score}`}
          tone="success"
        />
        <StatCard
          label="States / UTs Grouped"
          value={data.state_count}
          subtext="Standardized 5-feature profile"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="K-Means Elbow Graph (K = 1 to 10)"
          subtitle="Within-Cluster Sum of Squares (Inertia) and Silhouette Score across K"
          caption="Inertia drops sharply from K=1 (180.0) to K=3 (71.77), then flattens at K >= 4, supporting K=3 as a clean, interpretable grouping."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={elbow_curve} margin={{ top: 10, right: 20, left: 25, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="k"
                  tick={{ fontSize: 12 }}
                  label={{ value: "Number of Clusters (K)", position: "insideBottom", offset: -12, fontSize: 12, fill: "#475569" }}
                />
                <YAxis
                  width={50}
                  tick={{ fontSize: 11 }}
                  label={{ value: "WCSS (Inertia)", angle: -90, position: "insideLeft", dx: -12, style: { textAnchor: "middle" }, fontSize: 12, fill: "#475569" }}
                />
                <Tooltip />
                <Legend verticalAlign="top" height={32} />
                <Line type="monotone" dataKey="inertia" name="WCSS (Inertia)" stroke="#1d4ed8" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="State Clustering Visualisation (2D PCA Projection)"
          subtitle={`PC1 (${(pca_vis_variance[0] * 100).toFixed(1)}%) vs PC2 (${(pca_vis_variance[1] * 100).toFixed(1)}%) of standardized state profiles`}
          caption="Hover over any point to view the State/UT name and its average annual accidents, fatalities, and fatality rate."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, left: 25, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="pca_x"
                  name="PC1"
                  tick={{ fontSize: 11 }}
                  label={{ value: "Principal Component 1 (Volume Scale)", position: "insideBottom", offset: -14, fontSize: 12, fill: "#475569" }}
                />
                <YAxis
                  width={50}
                  type="number"
                  dataKey="pca_y"
                  name="PC2"
                  tick={{ fontSize: 11 }}
                  label={{ value: "Principal Component 2 (Severity/Rate)", angle: -90, position: "insideLeft", dx: -12, style: { textAnchor: "middle" }, fontSize: 12, fill: "#475569" }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="bg-white border border-slate-300 rounded p-2.5 text-xs shadow-sm">
                        <p className="font-bold text-slate-900">
                          {p.state} ({p.cluster_label})
                        </p>
                        <p>Avg Accidents/yr: {formatNumber(p.avg_accidents)}</p>
                        <p>Avg Fatalities/yr: {formatNumber(p.avg_killed)}</p>
                        <p>Accidents/Lakh Pop: {p.avg_accidents_per_lakh}</p>
                        <p>Fatality Rate: {p.avg_fatality_rate_pct}%</p>
                      </div>
                    );
                  }}
                />
                <Legend verticalAlign="top" height={32} />
                {[1, 2, 3].map((cid) => (
                  <Scatter
                    key={cid}
                    name={`Cluster ${cid}`}
                    data={state_assignments.filter((s) => s.cluster_id === cid)}
                    fill={CLUSTER_COLORS[cid]}
                  />
                ))}
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {cluster_summaries.map((c) => (
          <div key={c.cluster_id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full inline-block"
                  style={{ backgroundColor: CLUSTER_COLORS[c.cluster_id] }}
                />
                {c.cluster_label}
              </h3>
              <span className="text-xs font-medium bg-slate-100 text-slate-700 px-2.5 py-0.5 rounded">
                {c.state_count} States/UTs
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 border border-slate-200 rounded p-3">
              <div>
                <span className="text-slate-500 block">Avg Accidents</span>
                <span className="font-semibold text-slate-900">{formatNumber(c.avg_accidents)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Avg Fatalities</span>
                <span className="font-semibold text-red-600">{formatNumber(c.avg_killed)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Acc / Lakh Pop</span>
                <span className="font-semibold text-slate-900">{c.avg_accidents_per_lakh}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Fatality Rate</span>
                <span className="font-semibold text-slate-900">{c.avg_fatality_rate_pct}%</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{c.description}</p>

            <div>
              <p className="text-[11px] font-semibold uppercase text-slate-500 mb-1">Member States / UTs</p>
              <p className="text-xs text-slate-700 leading-relaxed">{c.states.join(", ")}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
