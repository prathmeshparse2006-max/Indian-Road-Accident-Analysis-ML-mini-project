import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ZAxis,
} from "recharts";
import { api, formatNumber } from "../services/api";
import { ChartCard } from "../components/ChartCard";
import { LoadingState, ErrorState } from "../components/StatusBox";

export function FatalityAnalysisPage() {
  const [years, setYears] = useState([2019, 2020, 2021, 2022, 2023, 2024]);
  const [year, setYear] = useState(2024);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getYears().then((r) => setYears(r.years)).catch(() => {});
  }, []);

  const loadData = (yr) => {
    setLoading(true);
    setError("");
    api
      .getAccidents({ year: yr })
      .then((res) => setRecords(res.records || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData(year);
  }, [year]);

  if (loading && records.length === 0) return <LoadingState />;
  if (error && records.length === 0) return <ErrorState error={error} onRetry={() => loadData(year)} />;

  const byKilled = [...records].sort((a, b) => b.persons_killed - a.persons_killed);
  const byInjured = [...records].sort((a, b) => b.persons_injured - a.persons_injured);
  const bySeverity = [...records]
    .filter((r) => r.total_accidents >= 100)
    .sort((a, b) => b.fatality_rate_pct - a.fatality_rate_pct);

  const topFatalityState = byKilled[0];
  const topSeverityState = bySeverity[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Fatality & Injury Severity Analysis</h2>
          <p className="text-sm text-slate-500">
            Comparing state-wise deaths, injuries, fatality rates, and injury-to-accident ratios
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-600">Select Year:</label>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm"
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title={`State-Wise Fatalities — Top 15 (${year})`}
          subtitle="States with the highest total persons killed in road accidents"
          caption={
            topFatalityState
              ? `${topFatalityState.state} recorded the highest number of fatalities (${formatNumber(topFatalityState.persons_killed)}) in ${year}.`
              : undefined
          }
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byKilled.slice(0, 15)} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="state" width={125} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Bar dataKey="persons_killed" name="Persons Killed" fill="#dc2626" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title={`Accidents vs Fatalities (${year})`}
          subtitle="Each point represents one State/UT; states above the trend have higher deaths per crash"
          caption="Notice that some states like Bihar and Uttar Pradesh record fewer total crashes than Kerala or Tamil Nadu but a much higher fatality-to-accident ratio."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, left: 25, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="total_accidents"
                  name="Accidents"
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11 }}
                  label={{ value: "Total Accidents", position: "insideBottom", offset: -14, fontSize: 12, fill: "#475569" }}
                />
                <YAxis
                  width={55}
                  type="number"
                  dataKey="persons_killed"
                  name="Fatalities"
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11 }}
                  label={{ value: "Persons Killed", angle: -90, position: "insideLeft", dx: -15, style: { textAnchor: "middle" }, fontSize: 12, fill: "#475569" }}
                />
                <ZAxis range={[50, 50]} />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const p = payload[0].payload;
                    return (
                      <div className="bg-white border border-slate-300 rounded p-2.5 text-xs shadow-sm">
                        <p className="font-bold text-slate-900">{p.state}</p>
                        <p>Accidents: {formatNumber(p.total_accidents)}</p>
                        <p className="text-red-600">Killed: {formatNumber(p.persons_killed)}</p>
                        <p>Fatality Rate: {p.fatality_rate_pct}%</p>
                      </div>
                    );
                  }}
                />
                <Scatter data={records} fill="#dc2626" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title={`State-Wise Injury Comparison — Top 15 (${year})`}
          subtitle="States with the highest number of injured persons in road accidents"
          caption="Injury counts broadly follow total accident volume, with Tamil Nadu, Madhya Pradesh, Kerala, and Karnataka leading."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byInjured.slice(0, 15)} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="state" width={125} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Bar dataKey="persons_injured" name="Persons Injured" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title={`States with Highest Fatality Rates (${year})`}
          subtitle="Deaths per 100 accidents (MoRTH Accident Severity) for states with >= 100 accidents"
          caption={
            topSeverityState
              ? `In ${year}, ${topSeverityState.state} had the highest fatality rate (${topSeverityState.fatality_rate_pct} deaths per 100 accidents), meaning a higher share of reported crashes were fatal.`
              : undefined
          }
        >
          <div className="overflow-x-auto max-h-80 border border-slate-200 rounded-md">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-100 text-slate-700 sticky top-0">
                <tr>
                  <th className="px-3 py-2 font-semibold border-b">State / UT</th>
                  <th className="px-3 py-2 font-semibold border-b text-right">Accidents</th>
                  <th className="px-3 py-2 font-semibold border-b text-right">Killed</th>
                  <th className="px-3 py-2 font-semibold border-b text-right">Fatality Rate (%)</th>
                  <th className="px-3 py-2 font-semibold border-b text-right">Injured / Accident</th>
                </tr>
              </thead>
              <tbody>
                {bySeverity.slice(0, 18).map((r) => (
                  <tr key={r.state} className="border-b border-slate-100">
                    <td className="px-3 py-1.5 font-medium text-slate-900">{r.state}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatNumber(r.total_accidents)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums text-red-600">{formatNumber(r.persons_killed)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums font-semibold text-red-700">{r.fatality_rate_pct}%</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{r.injury_to_accident_ratio}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
