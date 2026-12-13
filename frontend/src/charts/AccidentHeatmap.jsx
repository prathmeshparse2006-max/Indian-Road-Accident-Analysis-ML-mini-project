import React, { useMemo, useState } from "react";
import { formatNumber } from "../services/api";

function cellStyle(value, maxVal) {
  if (value === null || value === undefined) return { backgroundColor: "#f1f5f9", color: "#64748b" };
  const r = maxVal > 0 ? value / maxVal : 0;
  if (r >= 0.75) return { backgroundColor: "#dc2626", color: "#ffffff" };
  if (r >= 0.5) return { backgroundColor: "#ea580c", color: "#ffffff" };
  if (r >= 0.3) return { backgroundColor: "#fb923c", color: "#0f172a" };
  if (r >= 0.15) return { backgroundColor: "#fed7aa", color: "#0f172a" };
  return { backgroundColor: "#fff7ed", color: "#0f172a" };
}

export function AccidentHeatmap({ records, years = [2019, 2020, 2021, 2022, 2023, 2024] }) {
  const [showAll, setShowAll] = useState(false);

  const { rows, maxVal } = useMemo(() => {
    const byState = {};
    let mx = 0;
    for (const r of records || []) {
      if (!byState[r.state]) byState[r.state] = { state: r.state, values: {}, total: 0 };
      byState[r.state].values[r.year] = r.total_accidents;
      byState[r.state].total += r.total_accidents || 0;
      if ((r.total_accidents || 0) > mx) mx = r.total_accidents;
    }
    const sorted = Object.values(byState).sort((a, b) => b.total - a.total);
    return { rows: sorted, maxVal: mx };
  }, [records]);

  const visibleRows = showAll ? rows : rows.slice(0, 15);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-slate-500">
          Showing {visibleRows.length} of {rows.length} States/UTs sorted by cumulative accidents (darker orange/red = higher reported accidents)
        </p>
        <button
          onClick={() => setShowAll(!showAll)}
          className="text-xs font-medium text-slate-700 px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-100"
        >
          {showAll ? "Show Top 15" : `Show All ${rows.length} States/UTs`}
        </button>
      </div>

      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700">
              <th className="text-left px-3 py-2 font-semibold border-b border-slate-200 sticky left-0 bg-slate-100">
                State / UT
              </th>
              {years.map((yr) => (
                <th key={yr} className="text-right px-3 py-2 font-semibold border-b border-slate-200">
                  {yr}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => (
              <tr key={r.state} className="border-b border-slate-100 last:border-b-0">
                <td className="px-3 py-1.5 font-medium text-slate-800 whitespace-nowrap sticky left-0 bg-white">
                  {r.state}
                </td>
                {years.map((yr) => {
                  const val = r.values[yr];
                  return (
                    <td
                      key={yr}
                      style={cellStyle(val, maxVal)}
                      className="px-3 py-1.5 text-right tabular-nums border-l border-white/50"
                      title={`${r.state} (${yr}): ${val !== undefined ? formatNumber(val) : "N/A"} accidents`}
                    >
                      {val !== undefined ? formatNumber(val) : "N/A"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
