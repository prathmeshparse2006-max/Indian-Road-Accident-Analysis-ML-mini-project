import React from "react";

export function LoadingState({ message = "Loading road accident data..." }) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
      {message}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-5 text-sm text-red-800">
      <p className="font-semibold">Unable to load data from backend API</p>
      <p className="mt-1 text-xs text-red-700">{error}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 px-3 py-1.5 text-xs font-medium bg-white border border-red-300 rounded hover:bg-red-100"
        >
          Retry
        </button>
      )}
    </div>
  );
}
