import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { api, formatNumber } from "../services/api";
import { ChartCard } from "../components/ChartCard";
import { StatCard } from "../components/StatCard";
import { LoadingState, ErrorState } from "../components/StatusBox";

export function ModelComparisonPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = () => {
    setLoading(true);
    setError("");
    api
      .getModelComparison()
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  if (loading && !data) return <LoadingState message="Loading comparison of all 12 ML algorithms..." />;
  if (error && !data) return <ErrorState error={error} onRetry={loadData} />;
  if (!data) return null;

  const { comparison_table, best_models, limitations } = data;
  const regModels = comparison_table.filter((m) => m.task === "Regression");
  const clfModels = comparison_table.filter((m) => m.task === "Classification");
  const cluModels = comparison_table.filter((m) => m.task === "Clustering");

  const clfChartData = clfModels.map((m) => ({
    name: m.algorithm,
    Accuracy: Number((m.metrics.Accuracy * 100).toFixed(2)),
    "F1-Score": Number((m.metrics["F1-Score"] * 100).toFixed(2)),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Comparison of All 12 ML Algorithms</h2>
        <p className="text-sm text-slate-500">
          Models are grouped and compared strictly within their own task (Regression, Classification, Clustering) using task-appropriate metrics
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          label="Best State Regression Model"
          value={best_models.regression_state_panel.algorithm}
          subtext={`Test R² = ${best_models.regression_state_panel.r2} · MAE = ${formatNumber(best_models.regression_state_panel.mae)}`}
          tone="navy"
        />
        <StatCard
          label="Best Classification Model"
          value={best_models.classification.algorithm}
          subtext={`Test Accuracy = ${(best_models.classification.accuracy * 100).toFixed(2)}% · F1 = ${best_models.classification.f1_score}`}
          tone="success"
        />
        <StatCard
          label="Best Clustering Model"
          value={best_models.clustering.algorithm}
          subtext={`Silhouette Score = ${best_models.clustering.silhouette} (K = 3)`}
          tone="warning"
        />
      </div>

      <ChartCard
        title="1. Regression Algorithms (3 Models)"
        subtitle="Evaluated with MAE, MSE, RMSE, and R² Score (not directly compared with classification accuracy)"
      >
        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="px-3 py-2 border-b font-semibold">Algorithm</th>
                <th className="px-3 py-2 border-b font-semibold">Dataset Scope</th>
                <th className="px-3 py-2 border-b font-semibold text-right">MAE</th>
                <th className="px-3 py-2 border-b font-semibold text-right">RMSE</th>
                <th className="px-3 py-2 border-b font-semibold text-right">R² Score</th>
                <th className="px-3 py-2 border-b font-semibold text-right">Train Time (s)</th>
                <th className="px-3 py-2 border-b font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {regModels.map((m) => (
                <tr key={m.id} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                    {m.algorithm}
                    {m.id === best_models.regression_state_panel.id && (
                      <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-800 rounded">Best State</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{m.dataset_scope}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(m.metrics.MAE)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(m.metrics.RMSE)}</td>
                  <td className={`px-3 py-2 text-right tabular-nums font-semibold ${m.metrics.R2 >= 0 ? "text-green-700" : "text-red-600"}`}>
                    {m.metrics.R2}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{m.training_time_sec}</td>
                  <td className="px-3 py-2 text-slate-600 min-w-[260px]">{m.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="2. Classification Algorithms Performance (7 Models)"
          subtitle="Test Accuracy (%) and F1-Score (%) on unseen 2023–2024 state-year records"
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clfChartData} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="name" width={165} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend verticalAlign="top" height={32} />
                <Bar dataKey="Accuracy" fill="#1d4ed8" radius={[0, 3, 3, 0]} />
                <Bar dataKey="F1-Score" fill="#16a34a" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Classification Metrics & Purpose Table"
          subtitle="Full breakdown across all 7 classification algorithms"
        >
          <div className="overflow-x-auto max-h-80 border border-slate-200 rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 sticky top-0">
                <tr>
                  <th className="px-3 py-2 border-b font-semibold">Algorithm</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Acc</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Prec</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Rec</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">F1</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Time(s)</th>
                </tr>
              </thead>
              <tbody>
                {clfModels.map((m) => (
                  <tr key={m.id} className="border-b border-slate-100">
                    <td className="px-3 py-2 font-medium text-slate-900">
                      {m.algorithm}
                      {m.id === best_models.classification.id && (
                        <span className="ml-1.5 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-800 rounded">Best</span>
                      )}
                      <p className="text-[11px] text-slate-500 font-normal mt-0.5">{m.purpose}</p>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold">{(m.metrics.Accuracy * 100).toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right tabular-nums">{(m.metrics.Precision * 100).toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right tabular-nums">{(m.metrics.Recall * 100).toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right tabular-nums">{(m.metrics["F1-Score"] * 100).toFixed(1)}%</td>
                    <td className="px-3 py-2 text-right tabular-nums">{m.training_time_sec}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="3. Clustering Algorithms (2 Models)"
        subtitle="Unsupervised grouping of 36 Indian States/UTs evaluated with Inertia (WCSS) and Silhouette Score"
      >
        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="px-3 py-2 border-b font-semibold">Algorithm</th>
                <th className="px-3 py-2 border-b font-semibold text-right">Clusters (K)</th>
                <th className="px-3 py-2 border-b font-semibold text-right">Inertia (WCSS)</th>
                <th className="px-3 py-2 border-b font-semibold text-right">Silhouette Score</th>
                <th className="px-3 py-2 border-b font-semibold text-right">Train Time (s)</th>
                <th className="px-3 py-2 border-b font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {cluModels.map((m) => (
                <tr key={m.id} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-3 py-2 font-semibold text-slate-900">
                    {m.algorithm}
                    {m.id === best_models.clustering.id && (
                      <span className="ml-2 px-1.5 py-0.5 text-[10px] bg-green-100 text-green-800 rounded">Best</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">{m.metrics.K}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{m.metrics["Inertia (WCSS)"]}</td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold text-green-700">{m.metrics.Silhouette}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{m.training_time_sec}</td>
                  <td className="px-3 py-2 text-slate-600">{m.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-2">Methodological Notes & Dataset Limitations</h3>
        <ul className="list-disc pl-5 space-y-1.5 text-xs text-slate-600">
          {limitations.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
