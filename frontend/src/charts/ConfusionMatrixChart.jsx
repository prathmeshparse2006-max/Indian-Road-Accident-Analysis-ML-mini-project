import React from "react";

export function ConfusionMatrixChart({ matrix }) {
  if (!matrix || matrix.length !== 2) return null;
  const [[tn, fp], [fn, tp]] = matrix;
  const total = tn + fp + fn + tp;

  const cells = [
    { label: "True Low-Risk (TN)", count: tn, bg: "bg-green-50 border-green-300 text-green-900" },
    { label: "False High-Risk (FP)", count: fp, bg: "bg-orange-50 border-orange-300 text-orange-900" },
    { label: "False Low-Risk (FN)", count: fn, bg: "bg-red-50 border-red-300 text-red-900" },
    { label: "True High-Risk (TP)", count: tp, bg: "bg-green-50 border-green-300 text-green-900" },
  ];

  return (
    <div className="max-w-md mx-auto">
      <div className="grid grid-cols-[90px_1fr_1fr] gap-2 items-center text-xs">
        <div />
        <div className="text-center font-semibold text-slate-700 py-1">Predicted: Low-Risk</div>
        <div className="text-center font-semibold text-slate-700 py-1">Predicted: High-Risk</div>

        <div className="text-right pr-2 font-semibold text-slate-700">Actual: Low-Risk</div>
        <div className={`border rounded-lg p-4 text-center ${cells[0].bg}`}>
          <p className="text-2xl font-bold">{cells[0].count}</p>
          <p className="text-[11px] mt-0.5">{cells[0].label}</p>
          <p className="text-[10px] opacity-75">{total ? ((cells[0].count / total) * 100).toFixed(1) : 0}%</p>
        </div>
        <div className={`border rounded-lg p-4 text-center ${cells[1].bg}`}>
          <p className="text-2xl font-bold">{cells[1].count}</p>
          <p className="text-[11px] mt-0.5">{cells[1].label}</p>
          <p className="text-[10px] opacity-75">{total ? ((cells[1].count / total) * 100).toFixed(1) : 0}%</p>
        </div>

        <div className="text-right pr-2 font-semibold text-slate-700">Actual: High-Risk</div>
        <div className={`border rounded-lg p-4 text-center ${cells[2].bg}`}>
          <p className="text-2xl font-bold">{cells[2].count}</p>
          <p className="text-[11px] mt-0.5">{cells[2].label}</p>
          <p className="text-[10px] opacity-75">{total ? ((cells[2].count / total) * 100).toFixed(1) : 0}%</p>
        </div>
        <div className={`border rounded-lg p-4 text-center ${cells[3].bg}`}>
          <p className="text-2xl font-bold">{cells[3].count}</p>
          <p className="text-[11px] mt-0.5">{cells[3].label}</p>
          <p className="text-[10px] opacity-75">{total ? ((cells[3].count / total) * 100).toFixed(1) : 0}%</p>
        </div>
      </div>
    </div>
  );
}
