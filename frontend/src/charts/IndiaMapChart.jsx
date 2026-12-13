import React, { useState } from "react";
import indiaMapData from "../data/indiaMapPaths.json";
import { formatNumber } from "../services/api";

function getHeatColor(value, maxVal) {
  if (!value || maxVal <= 0) return "#f1f5f9";
  const ratio = Math.min(1, value / maxVal);
  if (ratio > 0.75) return "#dc2626";
  if (ratio > 0.5) return "#ea580c";
  if (ratio > 0.25) return "#fb923c";
  if (ratio > 0.08) return "#fed7aa";
  return "#fff7ed";
}

export function IndiaMapChart({ ranking, selectedState, metric = "total_accidents", onSelectState }) {
  const [hovered, setHovered] = useState(null);

  const byState = {};
  let maxVal = 0;
  for (const r of ranking || []) {
    byState[r.state] = r;
    const val = Number(r[metric] || 0);
    if (val > maxVal) maxVal = val;
  }

  const metricLabel =
    metric === "persons_killed"
      ? "Persons Killed"
      : metric === "persons_injured"
      ? "Persons Injured"
      : "Total Accidents";

  return (
    <div className="relative flex flex-col items-center">
      <div className="w-full max-w-md relative">
        <svg viewBox={indiaMapData.viewBox} className="w-full h-auto select-none">
          {indiaMapData.states.map((st) => {
            const row = byState[st.name];
            const val = row ? Number(row[metric] || 0) : 0;
            const isSelected = st.name === selectedState;
            const isHovered = hovered && hovered.name === st.name;

            return (
              <path
                key={st.name}
                d={st.d}
                fill={getHeatColor(val, maxVal)}
                stroke={isSelected ? "#0f172a" : isHovered ? "#1e293b" : "#94a3b8"}
                strokeWidth={isSelected ? 2.2 : isHovered ? 1.5 : 0.7}
                className="cursor-pointer transition-colors"
                onMouseEnter={() => setHovered({ name: st.name, row })}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectState && onSelectState(st.name)}
              />
            );
          })}
        </svg>

        {hovered && (
          <div className="mt-2 p-2.5 bg-slate-900 text-white text-xs rounded shadow-sm flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold">{hovered.name}</span>
              {hovered.name === "Jammu and Kashmir" && (
                <span className="ml-1.5 text-[10px] text-slate-300">(GeoJSON includes Ladakh boundary)</span>
              )}
            </div>
            {hovered.row ? (
              <div className="flex gap-3 text-slate-200">
                <span>Accidents: <strong>{formatNumber(hovered.row.total_accidents)}</strong></span>
                <span>Killed: <strong>{formatNumber(hovered.row.persons_killed)}</strong></span>
                <span>Injured: <strong>{formatNumber(hovered.row.persons_injured)}</strong></span>
              </div>
            ) : (
              <span className="text-slate-300">No data</span>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-600">
        <span className="font-medium">{metricLabel}:</span>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-[#fff7ed] border border-slate-300 inline-block" /> Low
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-[#fed7aa] inline-block" /> Moderate
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-[#fb923c] inline-block" /> Elevated
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-[#ea580c] inline-block" /> High
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-3 h-3 rounded-sm bg-[#dc2626] inline-block" /> Highest
        </span>
      </div>
    </div>
  );
}
