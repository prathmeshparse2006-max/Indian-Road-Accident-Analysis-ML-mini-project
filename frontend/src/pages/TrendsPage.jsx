import React, { useEffect, useState } from "react";
import {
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
import { AccidentHeatmap } from "../charts/AccidentHeatmap";
import { LoadingState, ErrorState } from "../components/StatusBox";

const LINE_COLORS = ["#dc2626", "#ea580c", "#1d4ed8", "#16a34a", "#7c3aed", "#0891b2"];

export function TrendsPage() {
  const [allStates, setAllStates] = useState([]);
  const [selectedStates, setSelectedStates] = useState([
    "Tamil Nadu",
    "Madhya Pradesh",
    "Uttar Pradesh",
    "Maharashtra",
    "Karnataka",
  ]);
  const [trends, setTrends] = useState(null);
  const [allRecords, setAllRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getStates().then((r) => setAllStates(r.states)).catch(() => {});
    api.getAccidents().then((r) => setAllRecords(r.records)).catch(() => {});
  }, []);

  const loadTrends = (stList) => {
    setLoading(true);
    setError("");
    api
      .getTrends(stList)
      .then((res) => setTrends(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTrends(selectedStates);
  }, [selectedStates]);

  const toggleState = (st) => {
    if (selectedStates.includes(st)) {
      if (selectedStates.length > 1) {
        setSelectedStates(selectedStates.filter((s) => s !== st));
      }
    } else if (selectedStates.length < 6) {
      setSelectedStates([...selectedStates, st]);
    }
  };

  if (loading && !trends) return <LoadingState />;
  if (error && !trends) return <ErrorState error={error} onRetry={() => loadTrends(selectedStates)} />;
  if (!trends) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Accident, Fatality & Injury Trends</h2>
        <p className="text-sm text-slate-500">
          Multi-year national and state-wise trajectories (MoRTH 2019–2024 & 1970–2024)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="All-India Yearly Accidents, Fatalities & Injuries (2019–2024)"
          subtitle="Annual totals across all Indian States & UTs"
          caption="Fatalities rose from 1,58,984 in 2019 to 1,77,175 in 2024 (+11.4%), while injuries rose from 4,49,360 to 4,71,441 (+4.9%)."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends.national_2019_2024} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="year" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Legend verticalAlign="top" height={32} />
                <Line type="monotone" dataKey="total_accidents" name="Total Accidents" stroke="#ea580c" strokeWidth={2.5} />
                <Line type="monotone" dataKey="persons_injured" name="Persons Injured" stroke="#1d4ed8" strokeWidth={2} />
                <Line type="monotone" dataKey="persons_killed" name="Persons Killed" stroke="#dc2626" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Long-Term Historical Trend (1970–2024)"
          subtitle="MoRTH Annexure 1 national trajectory over five decades"
          caption="Road accidents increased more than 4x from 1,14,100 in 1970 to 4,87,707 in 2024 as vehicle ownership expanded."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trends.national_historical_1970_2024} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Legend verticalAlign="top" height={32} />
                <Line type="monotone" dataKey="total_accidents" name="Accidents" stroke="#ea580c" strokeWidth={2} dot={{ r: 2 }} />
                <Line type="monotone" dataKey="persons_killed" name="Fatalities" stroke="#dc2626" strokeWidth={2} dot={{ r: 2 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title="State-Wise Accident Trend Comparison (2019–2024)"
        subtitle="Select up to 6 states below to compare yearly accident trends"
      >
        <div className="flex flex-wrap gap-1.5 mb-4">
          {["Tamil Nadu", "Madhya Pradesh", "Kerala", "Uttar Pradesh", "Karnataka", "Maharashtra", "Rajasthan", "Andhra Pradesh", "Gujarat", "Delhi", "Bihar", "Telangana"].map((st) => {
            const active = selectedStates.includes(st);
            return (
              <button
                key={st}
                onClick={() => toggleState(st)}
                className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                  active
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>

        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trends.state_accidents_series} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => formatNumber(v)} />
              <Legend verticalAlign="top" height={36} />
              {selectedStates.map((st, idx) => (
                <Line
                  key={st}
                  type="monotone"
                  dataKey={st}
                  stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard
        title="Year and State Accident Comparison Heatmap (2019–2024)"
        subtitle="Visual matrix of annual reported road accidents across States/UTs"
      >
        <AccidentHeatmap records={allRecords} />
      </ChartCard>

      <ChartCard
        title="Accident Growth & Decline by State (2019 vs 2024)"
        subtitle="Percentage change from pre-pandemic 2019 to 2024 (green indicates decline, red indicates growth)"
      >
        <div className="overflow-x-auto max-h-80 border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 sticky top-0">
              <tr>
                <th className="px-3 py-2 font-semibold border-b">State / UT</th>
                <th className="px-3 py-2 font-semibold border-b text-right">2019 Accidents</th>
                <th className="px-3 py-2 font-semibold border-b text-right">2024 Accidents</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Accident Change (%)</th>
                <th className="px-3 py-2 font-semibold border-b text-right">2019 Killed</th>
                <th className="px-3 py-2 font-semibold border-b text-right">2024 Killed</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Fatality Change (%)</th>
              </tr>
            </thead>
            <tbody>
              {trends.state_growth_2019_2024.map((r) => (
                <tr key={r.state} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-medium text-slate-900">{r.state}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(r.acc_2019)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(r.acc_2024)}</td>
                  <td
                    className={`px-3 py-2 text-right tabular-nums font-semibold ${
                      r.acc_change_pct <= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {r.acc_change_pct > 0 ? `+${r.acc_change_pct}%` : `${r.acc_change_pct}%`}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(r.kil_2019)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(r.kil_2024)}</td>
                  <td
                    className={`px-3 py-2 text-right tabular-nums font-semibold ${
                      r.kil_change_pct <= 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {r.kil_change_pct > 0 ? `+${r.kil_change_pct}%` : `${r.kil_change_pct}%`}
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
