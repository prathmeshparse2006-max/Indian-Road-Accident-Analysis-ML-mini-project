const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").trim().replace(/\/$/, "");
const API_BASE_URL =
  rawBaseUrl && !/^https?:\/\//i.test(rawBaseUrl) ? `https://${rawBaseUrl}` : rawBaseUrl;

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options.headers || {}),
      },
      ...options,
    });
  } catch (err) {
    const isLocalFallback =
      typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1" &&
      API_BASE_URL.includes("127.0.0.1");
    if (isLocalFallback) {
      throw new Error(
        `VITE_API_BASE_URL is not configured for this deployed frontend (currently trying ${API_BASE_URL}). Set VITE_API_BASE_URL to your Render backend URL and redeploy.`
      );
    }
    throw new Error(
      `${err.message || "Failed to fetch"} (${API_BASE_URL}). If hosted on Render free tier, the backend may take ~30-50s to wake from sleep—wait and click Retry.`
    );
  }
  if (!res.ok) {
    let message = `API error (${res.status})`;
    try {
      const err = await res.json();
      if (err.detail) message = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  getStates: () => request("/api/states"),
  getYears: () => request("/api/years"),
  getDashboard: (year) => request(year ? `/api/dashboard?year=${year}` : "/api/dashboard"),
  getAccidents: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.year) qs.set("year", params.year);
    if (params.state) qs.set("state", params.state);
    const query = qs.toString();
    return request(`/api/accidents${query ? `?${query}` : ""}`);
  },
  getTrends: (states) => {
    const q = states && states.length ? `?states=${encodeURIComponent(states.join(","))}` : "";
    return request(`/api/trends${q}`);
  },
  getStateAnalysis: (year, state, compareState) =>
    request(
      `/api/state-analysis?year=${year}&state=${encodeURIComponent(state)}&compare_state=${encodeURIComponent(compareState)}`
    ),
  getPredictDefaults: (state) =>
    request(`/api/predict/defaults?state=${encodeURIComponent(state)}`),
  predictAccidents: (payload) =>
    request("/api/predict", { method: "POST", body: JSON.stringify(payload) }),
  classifyRisk: (payload) =>
    request("/api/classify", { method: "POST", body: JSON.stringify(payload) }),
  getClusters: () => request("/api/clusters"),
  getModelComparison: () => request("/api/model-comparison"),
};

export function formatNumber(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return Number(val).toLocaleString("en-IN");
}
