import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { api, formatNumber } from "../services/api";
import { StatCard } from "../components/StatCard";
import { ChartCard } from "../components/ChartCard";
import { ConfusionMatrixChart } from "../charts/ConfusionMatrixChart";
import { DecisionTreeViz } from "../charts/DecisionTreeViz";
import { LoadingState, ErrorState } from "../components/StatusBox";

const CLF_OPTIONS = [
  { id: "logistic_regression", label: "Logistic Regression" },
  { id: "logistic_regression_pca", label: "Logistic Regression with PCA" },
  { id: "knn_unscaled", label: "KNN without Scaling" },
  { id: "knn_scaled", label: "KNN with Scaling" },
  { id: "svm_classification", label: "SVM Classification" },
  { id: "naive_bayes", label: "Naive Bayes" },
  { id: "decision_tree", label: "Decision Tree" },
];

export function ClassificationPage() {
  const [selectedModel, setSelectedModel] = useState("logistic_regression");
  const [data, setData] = useState(null);
  const [knnUnscaled, setKnnUnscaled] = useState(null);
  const [knnScaled, setKnnScaled] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const loadModel = (modelId) => {
    setLoading(true);
    setError("");
    api
      .classifyRisk({ model: modelId })
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadModel(selectedModel);
  }, [selectedModel]);

  useEffect(() => {
    api.classifyRisk({ model: "knn_unscaled" }).then((r) => setKnnUnscaled(r.model_evaluation)).catch(() => {});
    api.classifyRisk({ model: "knn_scaled" }).then((r) => setKnnScaled(r.model_evaluation)).catch(() => {});
  }, []);

  if (loading && !data) return <LoadingState message="Loading classification metrics..." />;
  if (error && !data) return <ErrorState error={error} onRetry={() => loadModel(selectedModel)} />;
  if (!data) return null;

  const { threshold_info, model_evaluation } = data;
  const tm = model_evaluation.test_metrics;
  const preds = (model_evaluation.predictions || []).filter((p) => {
    if (filterStatus === "misclassified") return !p.correct;
    if (filterStatus === "high") return p.actual === "High-Risk";
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Accident Risk Classification</h2>
          <p className="text-sm text-slate-500">
            Binary High-Risk vs Low-Risk classification across 7 ML models (Test split: {threshold_info.test_years})
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Select Classifier:</label>
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm font-medium text-slate-800"
          >
            {CLF_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>{opt.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900">
        <strong>Classification Rule & Disclaimer:</strong> {threshold_info.rule} (training median ={" "}
        <strong>{formatNumber(threshold_info.threshold_value)} accidents/year</strong>, calculated strictly on{" "}
        {threshold_info.train_years} training data to prevent leakage).{" "}
        {threshold_info.disclaimer}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Test Accuracy"
          value={`${(tm.accuracy * 100).toFixed(2)}%`}
          subtext={`${threshold_info.test_rows} test records`}
          tone="success"
        />
        <StatCard
          label="Precision (High-Risk)"
          value={`${(tm.precision * 100).toFixed(2)}%`}
          subtext="Positive predictive value"
        />
        <StatCard
          label="Recall (High-Risk)"
          value={`${(tm.recall * 100).toFixed(2)}%`}
          subtext="Sensitivity on High-Risk"
        />
        <StatCard
          label="F1-Score"
          value={`${(tm.f1_score * 100).toFixed(2)}%`}
          subtext={`Train time: ${model_evaluation.training_time_sec}s`}
          tone="navy"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title={`Confusion Matrix — ${model_evaluation.name}`}
          subtitle="Evaluated on unseen 2023–2024 state-year records"
          caption={model_evaluation.purpose}
        >
          <ConfusionMatrixChart matrix={tm.confusion_matrix} />
        </ChartCard>

        <ChartCard
          title="Per-Class Performance Summary"
          subtitle="Classification report on unseen 2023–2024 test set"
        >
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="px-3 py-2 border-b font-semibold">Class / Metric</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Precision</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Recall</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">F1-Score</th>
                  <th className="px-3 py-2 border-b font-semibold text-right">Support</th>
                </tr>
              </thead>
              <tbody>
                {["Low-Risk", "High-Risk", "macro avg", "weighted avg"].map((cls) => {
                  const row = tm.classification_report[cls];
                  if (!row) return null;
                  return (
                    <tr key={cls} className="border-b border-slate-100 last:border-b-0">
                      <td className="px-3 py-2 font-medium text-slate-900">{cls}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.precision.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.recall.toFixed(3)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row["f1-score"].toFixed(3)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.support}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {model_evaluation.pca_info && (
            <div className="mt-4 bg-slate-50 border border-slate-200 rounded-md p-3 text-xs space-y-1">
              <p className="font-semibold text-slate-900">PCA Explained Variance (2 Components)</p>
              <p>
                PC1: <strong>{(model_evaluation.pca_info.explained_variance_ratio[0] * 100).toFixed(2)}%</strong> | PC2:{" "}
                <strong>{(model_evaluation.pca_info.explained_variance_ratio[1] * 100).toFixed(2)}%</strong> | Cumulative:{" "}
                <strong>{(model_evaluation.pca_info.cumulative_variance_ratio * 100).toFixed(2)}%</strong>
              </p>
              <p className="text-slate-600">
                Two principal components retain {(model_evaluation.pca_info.cumulative_variance_ratio * 100).toFixed(1)}% of standardized feature variance.
              </p>
            </div>
          )}

          {(selectedModel === "knn_unscaled" || selectedModel === "knn_scaled") && knnUnscaled && knnScaled && (
            <div className="mt-4 bg-slate-50 border border-slate-200 rounded-md p-3 text-xs space-y-1">
              <p className="font-semibold text-slate-900">KNN Scaling Comparison (k = 5)</p>
              <p>
                KNN without Scaling: Accuracy = <strong>{(knnUnscaled.test_metrics.accuracy * 100).toFixed(2)}%</strong> (F1 = {knnUnscaled.test_metrics.f1_score})
              </p>
              <p>
                KNN with StandardScaler: Accuracy = <strong>{(knnScaled.test_metrics.accuracy * 100).toFixed(2)}%</strong> (F1 = {knnScaled.test_metrics.f1_score})
              </p>
              <p className="text-slate-600">
                Because the risk threshold is based on total accident counts, unscaled KNN places greater distance weight on large-magnitude prior accident and injury counts, whereas StandardScaler equalizes ratio features.
              </p>
            </div>
          )}
        </ChartCard>
      </div>

      {selectedModel === "decision_tree" && model_evaluation.tree_structure && (
        <div className="space-y-6">
          <ChartCard
            title="Decision Tree Feature Importances"
            subtitle="Relative contribution of each feature to Gini impurity reduction"
          >
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={model_evaluation.feature_importances}
                  layout="vertical"
                  margin={{ top: 5, right: 25, left: 10, bottom: 10 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" domain={[0, 1]} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="feature" width={145} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="importance" name="Importance" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard
            title="Visual Decision Tree (max_depth = 3)"
            subtitle="Exact learned split thresholds on the 2020–2022 training data"
          >
            <DecisionTreeViz treeStructure={model_evaluation.tree_structure} />
          </ChartCard>
        </div>
      )}

      <ChartCard
        title="Actual vs Predicted Risk Categories (2023–2024 Test Set)"
        subtitle="Inspect individual state-year predictions against actual risk categories"
        rightSlot={
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white"
          >
            <option value="all">All Test Records ({model_evaluation.predictions.length})</option>
            <option value="misclassified">Misclassified Only</option>
            <option value="high">Actual High-Risk Only</option>
          </select>
        }
      >
        <div className="overflow-x-auto max-h-80 border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 sticky top-0">
              <tr>
                <th className="px-3 py-2 border-b font-semibold">State / UT</th>
                <th className="px-3 py-2 border-b font-semibold">Year</th>
                <th className="px-3 py-2 border-b font-semibold text-right">Actual Accidents</th>
                <th className="px-3 py-2 border-b font-semibold">Actual Risk</th>
                <th className="px-3 py-2 border-b font-semibold">Predicted Risk</th>
                <th className="px-3 py-2 border-b font-semibold">Match</th>
              </tr>
            </thead>
            <tbody>
              {preds.map((r, i) => (
                <tr key={`${r.state}-${r.year}-${i}`} className="border-b border-slate-100">
                  <td className="px-3 py-1.5 font-medium text-slate-900">{r.state}</td>
                  <td className="px-3 py-1.5">{r.year}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{formatNumber(r.total_accidents)}</td>
                  <td className="px-3 py-1.5">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${r.actual === "High-Risk" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>
                      {r.actual}
                    </span>
                  </td>
                  <td className="px-3 py-1.5">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-medium ${r.predicted === "High-Risk" ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800"}`}>
                      {r.predicted}
                    </span>
                  </td>
                  <td className="px-3 py-1.5 font-semibold">
                    {r.correct ? <span className="text-green-600">Correct</span> : <span className="text-red-600">Mismatch</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
