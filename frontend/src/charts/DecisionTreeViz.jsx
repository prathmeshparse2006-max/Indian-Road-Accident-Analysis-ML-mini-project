import React from "react";

function TreeNode({ node, branchLabel }) {
  if (!node) return null;

  const isHigh = node.prediction === "High-Risk";
  const badgeClass = isHigh
    ? "bg-red-100 text-red-800 border-red-200"
    : "bg-green-100 text-green-800 border-green-200";

  return (
    <div className="flex flex-col items-center">
      {branchLabel && (
        <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded mb-1 border border-slate-200">
          {branchLabel}
        </span>
      )}
      <div className="bg-white border border-slate-300 rounded-md px-3 py-2 text-center shadow-sm min-w-[155px]">
        {node.is_leaf ? (
          <p className="text-xs font-bold text-slate-900">Leaf: {node.prediction}</p>
        ) : (
          <p className="text-xs font-semibold text-slate-900">
            {node.feature} &le; {node.threshold}
          </p>
        )}
        <p className="text-[11px] text-slate-500 mt-0.5">
          samples: {node.samples} | gini: {node.gini}
        </p>
        <p className="text-[10px] text-slate-600 mt-0.5">
          Low: {node.counts["Low-Risk"]} / High: {node.counts["High-Risk"]}
        </p>
        <span className={`inline-block mt-1 px-2 py-0.5 text-[10px] font-semibold rounded border ${badgeClass}`}>
          {node.prediction}
        </span>
      </div>

      {!node.is_leaf && (
        <div className="flex gap-4 mt-3 pt-3 border-t border-slate-300">
          <TreeNode node={node.left} branchLabel="True (<=)" />
          <TreeNode node={node.right} branchLabel="False (>)" />
        </div>
      )}
    </div>
  );
}

export function DecisionTreeViz({ treeStructure }) {
  if (!treeStructure) return null;
  return (
    <div className="overflow-x-auto py-3">
      <div className="inline-block min-w-full">
        <TreeNode node={treeStructure} />
      </div>
    </div>
  );
}
