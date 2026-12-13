import React, { useEffect, useState } from "react";
import {
  ScatterChart,
  Scatter,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { api, formatNumber } from "../services/api";
import { ChartCard } from "../components/ChartCard";
import { LoadingState, ErrorState } from "../components/StatusBox";

export function PredictionPage() {
  const [states, setStates] = useState([]);
  const [selectedState, setSelectedState] = useState("Maharashtra");
  const [selectedModel, setSelectedModel] = useState("linear_regression");
  const [targetYear, setTargetYear] = useState(2025);
  const [features, setFeatures] = useState({
    prev_accidents: 36118,
    prev_killed: 15715,
    prev_injured: 30535,
    prev_fatal_accidents: 14565,
    prev_fatality_rate_pct: 43.51,
    prev_injury_ratio: 0.845,
    estimated_pop_lakhs: 1271.76,
  });
  const [descriptions, setDescriptions] = useState({});
  const [prediction, setPrediction] = useState(null);
  const [evalData, setEvalData] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getStates().then((r) => setStates(r.states)).catch(() => {});
    api.getModelComparison().then((r) => setEvalData(r.regression_details)).catch(() => {});
  }, []);

  useEffect(() => {
    api
      .getPredictDefaults(selectedState)
      .then((res) => {
        setFeatures(res.features);
        setDescriptions(res.feature_descriptions || {});
        setTargetYear(res.target_year);
        setPrediction(null);
      })
      .catch((err) => setError(err.message));
  }, [selectedState]);

  const handlePredict = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const res = await api.predictAccidents({
        model: selectedModel,
        state: selectedState,
        year: Number(targetYear),
        prev_accidents: Number(features.prev_accidents),
        prev_killed: Number(features.prev_killed),
        prev_injured: Number(features.prev_injured),
        prev_fatal_accidents: Number(features.prev_fatal_accidents),
        prev_fatality_rate_pct: Number(features.prev_fatality_rate_pct),
        prev_injury_ratio: Number(features.prev_injury_ratio),
        estimated_pop_lakhs: Number(features.estimated_pop_lakhs),
      });
      setPrediction(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!evalData && !error) return <LoadingState message="Loading regression models..." />;
  if (error && !evalData) return <ErrorState error={error} />;

  const activeRegModel = evalData?.models?.[selectedModel];
  const polyModel = evalData?.models?.polynomial_regression;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">ML Road Accident Prediction (Regression)</h2>
        <p className="text-sm text-slate-500">
          Predict state-level annual road accidents using trained Linear Regression or Support Vector Regression (SVR)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handlePredict} className="lg:col-span-2 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Prediction Input Form</h3>
          <p className="text-xs text-slate-500">
            Selecting a state pre-fills its latest verified 2024 MoRTH values as the prior-year inputs. Every field below corresponds directly to a model training feature.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">State / UT</label>
              <select
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm bg-white"
              >
                {states.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Regression Model</label>
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm bg-white"
              >
                <option value="linear_regression">Linear Regression</option>
                <option value="svr">Support Vector Regression (SVR)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Target Year (label)</label>
              <input
                type="number"
                min={2020}
                max={2030}
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.keys(features).map((key) => (
              <div key={key}>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {key}
                </label>
                <input
                  type="number"
                  step="any"
                  min={key === "estimated_pop_lakhs" ? "0.1" : "0"}
                  required
                  value={features[key]}
                  onChange={(e) => setFeatures({ ...features, [key]: e.target.value })}
                  className="w-full border border-slate-300 rounded-md px-3 py-1.5 text-sm"
                />
                {descriptions[key] && (
                  <p className="text-[11px] text-slate-400 mt-0.5">{descriptions[key]}</p>
                )}
              </div>
            ))}
          </div>

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 bg-slate-900 text-white text-sm font-medium rounded-md hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Predicting..." : "Predict Accident Count"}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Prediction Output</h3>
            {prediction ? (
              <div className="mt-4 space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-4">
                  <p className="text-xs text-slate-500 uppercase font-medium">Predicted Road Accidents</p>
                  <p className="text-3xl font-bold text-orange-600 mt-1">
                    {formatNumber(prediction.predicted_accidents)}
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    {prediction.state} ({prediction.year}) · {prediction.model_name}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="border border-slate-200 rounded p-2">
                    <span className="text-slate-500 block">Test R²</span>
                    <span className="font-bold text-slate-900">{prediction.test_metrics.r2}</span>
                  </div>
                  <div className="border border-slate-200 rounded p-2">
                    <span className="text-slate-500 block">Test MAE</span>
                    <span className="font-bold text-slate-900">{formatNumber(prediction.test_metrics.mae)}</span>
                  </div>
                  <div className="border border-slate-200 rounded p-2">
                    <span className="text-slate-500 block">Test RMSE</span>
                    <span className="font-bold text-slate-900">{formatNumber(prediction.test_metrics.rmse)}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 border border-slate-200 rounded p-3">
                  {prediction.explanation}
                </p>
              </div>
            ) : (
              <div className="mt-6 text-sm text-slate-500">
                Select a state and model, verify the input features, and click <strong>Predict Accident Count</strong> to run the trained ML pipeline.
              </div>
            )}
          </div>

          <p className="mt-4 text-[11px] text-slate-400">
            Trained on 2020–2022 state-year panel (106 rows) and evaluated on unseen 2023–2024 records (72 rows) with zero target leakage.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {activeRegModel && (
          <ChartCard
            title={`Actual vs Predicted Accidents — ${activeRegModel.name}`}
            subtitle={`Unseen 2023–2024 test set (R² = ${activeRegModel.test_metrics.r2}, MAE = ${formatNumber(activeRegModel.test_metrics.mae)})`}
            caption={`Points close to the diagonal represent accurate predictions. Linear Regression achieves R² = ${evalData.models.linear_regression.test_metrics.r2} compared to SVR R² = ${evalData.models.svr.test_metrics.r2}.`}
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 20, left: 25, bottom: 28 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    dataKey="actual"
                    name="Actual"
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                    label={{ value: "Actual Accidents", position: "insideBottom", offset: -14, fontSize: 12, fill: "#475569" }}
                  />
                  <YAxis
                    width={55}
                    type="number"
                    dataKey="predicted"
                    name="Predicted"
                    tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                    label={{ value: "Predicted Accidents", angle: -90, position: "insideLeft", dx: -15, style: { textAnchor: "middle" }, fontSize: 12, fill: "#475569" }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const p = payload[0].payload;
                      return (
                        <div className="bg-white border border-slate-300 rounded p-2 text-xs shadow-sm">
                          <p className="font-bold">{p.state} ({p.year})</p>
                          <p>Actual: {formatNumber(p.actual)}</p>
                          <p className="text-orange-600">Predicted: {formatNumber(p.predicted)}</p>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={activeRegModel.actual_vs_predicted} fill="#1d4ed8" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}

        {polyModel && (
          <ChartCard
            title="Polynomial Regression: All-India Nonlinear Trend (1970–2024)"
            subtitle="Comparing Polynomial Degrees 1, 2, and 3 trained on 1970–2016 and tested on 2017–2024"
            caption="Degree 3 (Train R² = 0.9883, Test MAE = 39,027) captures the multi-decade S-curve saturation far better than Degree 1 (Test MAE = 1,25,112); test R² is negative (-0.81) due to the 2020 COVID-19 shock."
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={polyModel.prediction_curve} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => (v !== null ? formatNumber(v) : "N/A")} />
                  <Legend verticalAlign="top" height={32} />
                  <Line type="monotone" dataKey="actual" name="Actual (MoRTH)" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls={true} />
                  <Line type="monotone" dataKey="deg_1" name="Degree 1 (Linear)" stroke="#94a3b8" strokeDasharray="4 4" dot={false} />
                  <Line type="monotone" dataKey="deg_2" name="Degree 2" stroke="#ea580c" strokeWidth={1.8} dot={false} />
                  <Line type="monotone" dataKey="deg_3" name="Degree 3 (Best)" stroke="#16a34a" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        )}
      </div>
    </div>
  );
}
