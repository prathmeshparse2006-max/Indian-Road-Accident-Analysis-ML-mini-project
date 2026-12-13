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
import { IndiaMapChart } from "../charts/IndiaMapChart";
import { LoadingState, ErrorState } from "../components/StatusBox";

export function StateAnalysisPage() {
  const [states, setStates] = useState([]);
  const [years, setYears] = useState([2019, 2020, 2021, 2022, 2023, 2024]);
  const [year, setYear] = useState(2024);
  const [state1, setState1] = useState("Maharashtra");
  const [state2, setState2] = useState("Karnataka");
  const [mapMetric, setMapMetric] = useState("total_accidents");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    api.getStates().then((r) => setStates(r.states)).catch(() => {});
    api.getYears().then((r) => setYears(r.years)).catch(() => {});
  }, []);

  const loadData = () => {
    setLoading(true);
    setError("");
    api
      .getStateAnalysis(year, state1, state2)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, [year, state1, state2]);

  if (loading && !data) return <LoadingState />;
  if (error && !data) return <ErrorState error={error} onRetry={loadData} />;
  if (!data) return null;

  const s1 = data.selected_state_year;
  const s2 = data.compare_state_year;

  const sameState = state1 === state2;
  const key1 = sameState ? `${state1} (Primary)` : state1;
  const key2 = sameState ? `${state2} (Compare)` : state2;

  const comparisonData =
    s1 && s2
      ? [
          { metric: "Total Accidents", [key1]: s1.total_accidents, [key2]: s2.total_accidents },
          { metric: "Persons Injured", [key1]: s1.persons_injured, [key2]: s2.persons_injured },
          { metric: "Persons Killed", [key1]: s1.persons_killed, [key2]: s2.persons_killed },
        ]
      : [];

  let comparisonSentence = "";
  if (s1 && s2) {
    if (s1.total_accidents > s2.total_accidents) {
      comparisonSentence = `${state1} reported more accidents (${formatNumber(s1.total_accidents)}) than ${state2} (${formatNumber(s2.total_accidents)}) in ${year}.`;
    } else if (s1.total_accidents < s2.total_accidents) {
      comparisonSentence = `${state2} reported more accidents (${formatNumber(s2.total_accidents)}) than ${state1} (${formatNumber(s1.total_accidents)}) in ${year}.`;
    } else {
      comparisonSentence = `${state1} and ${state2} reported the same number of accidents (${formatNumber(s1.total_accidents)}) in ${year}.`;
    }
  }

  const filteredRanking = (data.ranking || []).filter((r) =>
    r.state.toLowerCase().includes(search.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">India State-Wise Analysis</h2>
          <p className="text-sm text-slate-500">
            Compare states on accidents, fatalities, injuries, and national ranking
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Year</label>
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
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Primary State</label>
            <select
              value={state1}
              onChange={(e) => setState1(e.target.value)}
              className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm"
            >
              {states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Compare With</label>
            <select
              value={state2}
              onChange={(e) => setState2(e.target.value)}
              className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm"
            >
              {states.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {s1 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label={`${state1} Rank (${year})`}
            value={`#${s1.rank_accidents}`}
            subtext={`Out of ${data.ranking.length} States/UTs`}
          />
          <StatCard
            label={`${state1} Accidents`}
            value={formatNumber(s1.total_accidents)}
            subtext={`${s1.accidents_per_lakh_pop} per lakh pop`}
            tone="warning"
          />
          <StatCard
            label={`${state1} Fatalities`}
            value={formatNumber(s1.persons_killed)}
            subtext={`${s1.fatality_rate_pct} deaths per 100 accidents`}
            tone="danger"
          />
          <StatCard
            label={`${state1} Injuries`}
            value={formatNumber(s1.persons_injured)}
            subtext={`${s1.injury_to_accident_ratio} injured per accident`}
            tone="navy"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title={`Interactive India Map (${year})`}
          subtitle="Click any state on the map to inspect its statistics"
          rightSlot={
            <select
              value={mapMetric}
              onChange={(e) => setMapMetric(e.target.value)}
              className="bg-white border border-slate-300 rounded px-2 py-1 text-xs"
            >
              <option value="total_accidents">Accidents</option>
              <option value="persons_killed">Fatalities</option>
              <option value="persons_injured">Injuries</option>
            </select>
          }
          caption="Note: Map polygons come from an open-source India GeoJSON (pre-2019 Ladakh boundary shown with Jammu & Kashmir; Ladakh's 2021–2024 figures appear separately in the table)."
        >
          <IndiaMapChart
            ranking={data.ranking}
            selectedState={state1}
            metric={mapMetric}
            onSelectState={(name) => {
              if (states.includes(name)) setState1(name);
            }}
          />
        </ChartCard>

        <ChartCard
          title={`${state1} vs ${state2} (${year})`}
          subtitle="Direct comparison of accidents, injuries, and fatalities"
          caption={comparisonSentence}
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 10, right: 20, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                <YAxis tickFormatter={(v) => formatNumber(v)} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Legend verticalAlign="top" height={32} />
                <Bar dataKey={key1} fill="#ea580c" radius={[4, 4, 0, 0]} />
                <Bar dataKey={key2} fill="#1d4ed8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <ChartCard
        title={`State-Wise Accident Ranking Table (${year})`}
        subtitle="Complete MoRTH ranking across all reporting Indian States and Union Territories"
        rightSlot={
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter state..."
            className="border border-slate-300 rounded-md px-3 py-1 text-xs w-48"
          />
        }
      >
        <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700 sticky top-0">
              <tr>
                <th className="px-3 py-2 font-semibold border-b">Rank</th>
                <th className="px-3 py-2 font-semibold border-b">State / UT</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Accidents</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Killed</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Injured</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Acc / Lakh Pop</th>
                <th className="px-3 py-2 font-semibold border-b text-right">Fatality Rate (%)</th>
              </tr>
            </thead>
            <tbody>
              {filteredRanking.map((r) => (
                <tr
                  key={r.state}
                  onClick={() => setState1(r.state)}
                  className={`border-b border-slate-100 cursor-pointer hover:bg-slate-50 ${
                    r.state === state1 ? "bg-orange-50/60 font-semibold" : ""
                  }`}
                >
                  <td className="px-3 py-2">{r.rank_accidents}</td>
                  <td className="px-3 py-2 text-slate-900">{r.state}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(r.total_accidents)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-red-600">{formatNumber(r.persons_killed)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{formatNumber(r.persons_injured)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.accidents_per_lakh_pop}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{r.fatality_rate_pct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
}
