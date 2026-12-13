import React, { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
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
import { StatCard } from "../components/StatCard";
import { ChartCard } from "../components/ChartCard";
import { LoadingState, ErrorState } from "../components/StatusBox";

export function DashboardPage() {
  const [years, setYears] = useState([2019, 2020, 2021, 2022, 2023, 2024]);
  const [selectedYear, setSelectedYear] = useState(2024);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getYears().then((res) => setYears(res.years)).catch(() => {});
  }, []);

  const loadData = (yr) => {
    setLoading(true);
    setError("");
    api
      .getDashboard(yr)
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData(selectedYear);
  }, [selectedYear]);

  if (loading && !data) return <LoadingState />;
  if (error && !data) return <ErrorState error={error} onRetry={() => loadData(selectedYear)} />;
  if (!data) return null;

  const { kpis, yearly_trend, top_10_states, state_comparison, road_categories_2024 } = data;
  const topState = kpis.highest_reporting_state;
  const secondState = top_10_states[1];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">India Road Accident Overview</h2>
          <p className="text-sm text-slate-500">
            Official statistics from MoRTH Road Accidents in India Reports ({selectedYear || "2019–2024"})
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="dash-year" className="text-xs font-medium text-slate-600">
            Select Year:
          </label>
          <select
            id="dash-year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="bg-white border border-slate-300 rounded-md px-3 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            {years.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label={`Total Accidents (${selectedYear})`}
          value={formatNumber(kpis.total_accidents)}
          subtext="Reported across India"
          tone="warning"
        />
        <StatCard
          label={`Total Fatalities (${selectedYear})`}
          value={formatNumber(kpis.total_fatalities)}
          subtext="Persons killed"
          tone="danger"
        />
        <StatCard
          label={`Total Injured (${selectedYear})`}
          value={formatNumber(kpis.total_injured)}
          subtext="Persons injured"
          tone="navy"
        />
        <StatCard
          label="States & UTs Covered"
          value={kpis.states_covered}
          subtext="Standardized MoRTH records"
        />
        <StatCard
          label={`Highest State (${selectedYear})`}
          value={topState.state}
          subtext={`${formatNumber(topState.accidents)} accidents`}
          tone="danger"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartCard
          title="Yearly Road Accident Trend (2019–2024)"
          subtitle="All-India annual counts of accidents, fatalities, and injuries"
          caption="Accidents dropped sharply in 2020 (3,72,181) due to COVID-19 mobility restrictions and rose to 4,87,707 in 2024."
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={yearly_trend} margin={{ top: 10, right: 20, left: 25, bottom: 25 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 12 }}
                  label={{ value: "Calendar Year", position: "insideBottom", offset: -12, fontSize: 12, fill: "#475569" }}
                />
                <YAxis
                  width={55}
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 12 }}
                  label={{ value: "Count", angle: -90, position: "insideLeft", dx: -15, style: { textAnchor: "middle" }, fontSize: 12, fill: "#475569" }}
                />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Legend verticalAlign="top" height={32} />
                <Line type="monotone" dataKey="total_accidents" name="Total Accidents" stroke="#ea580c" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="persons_injured" name="Persons Injured" stroke="#1d4ed8" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="persons_killed" name="Persons Killed" stroke="#dc2626" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title={`Top 10 States by Road Accidents (${selectedYear})`}
          subtitle="Horizontal bar ranking of states reporting the highest accident volume"
          caption={
            secondState
              ? `${topState.state} reported the highest number of accidents (${formatNumber(topState.accidents)}) in ${selectedYear}, ahead of ${secondState.state} (${formatNumber(secondState.total_accidents)}).`
              : undefined
          }
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top_10_states}
                layout="vertical"
                margin={{ top: 5, right: 25, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11 }}
                  label={{ value: "Number of Accidents", position: "insideBottom", offset: -10, fontSize: 12 }}
                />
                <YAxis type="category" dataKey="state" width={120} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatNumber(v)} />
                <Bar dataKey="total_accidents" name="Total Accidents" fill="#ea580c" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <ChartCard
            title={`State-wise Accident & Fatality Comparison (${selectedYear})`}
            subtitle="Top 15 states/UTs comparing total road accidents against fatalities"
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={state_comparison.slice(0, 15)} margin={{ top: 10, right: 20, left: 10, bottom: 60 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="state" angle={-35} textAnchor="end" interval={0} tick={{ fontSize: 10 }} height={70} />
                  <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatNumber(v)} />
                  <Legend verticalAlign="top" height={32} />
                  <Bar dataKey="total_accidents" name="Accidents" fill="#ea580c" />
                  <Bar dataKey="persons_killed" name="Fatalities" fill="#dc2626" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        <ChartCard
          title="2024 Road Category Breakdown"
          subtitle="MoRTH 2024 All-India accidents by road type"
          caption="National Highways account for just 2.1% of road length but 31.0% of accidents and 36.6% of deaths in 2024."
        >
          <div className="space-y-3 mt-2">
            {road_categories_2024
              .filter((r) => r.road_category !== "All roads")
              .map((row) => (
                <div key={row.road_category} className="border border-slate-200 rounded-md p-3 bg-slate-50">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-slate-800">{row.road_category}</span>
                    <span className="text-xs text-slate-500">
                      {formatNumber(row.road_length_km)} km
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
                    <div>
                      <span className="text-slate-500 block">Accidents</span>
                      <span className="font-semibold text-orange-600">{formatNumber(row.accidents)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Killed</span>
                      <span className="font-semibold text-red-600">{formatNumber(row.persons_killed)}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Injured</span>
                      <span className="font-semibold text-slate-800">{formatNumber(row.persons_injured)}</span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
