import React from "react";

export function StatCard({ label, value, subtext, tone = "neutral" }) {
  const valueColors = {
    neutral: "text-slate-900",
    danger: "text-red-600",
    warning: "text-orange-600",
    success: "text-green-600",
    navy: "text-slate-900",
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1.5 text-2xl font-bold ${valueColors[tone] || valueColors.neutral}`}>
        {value}
      </p>
      {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
    </div>
  );
}
