import React from "react";
import {
  LayoutDashboard,
  MapPin,
  TrendingUp,
  AlertTriangle,
  Calculator,
  ShieldAlert,
  Layers,
  BarChart3,
  BookOpen,
  X,
} from "lucide-react";

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "state-analysis", label: "India State Analysis", icon: MapPin },
  { id: "trends", label: "Accident Trends", icon: TrendingUp },
  { id: "fatalities", label: "Fatality Analysis", icon: AlertTriangle },
  { id: "predict", label: "ML Prediction", icon: Calculator },
  { id: "classify", label: "Risk Classification", icon: ShieldAlert },
  { id: "clustering", label: "State Clustering", icon: Layers },
  { id: "comparison", label: "Model Comparison", icon: BarChart3 },
  { id: "about", label: "About Project", icon: BookOpen },
];

export function Sidebar({ activePage, onSelect, mobileOpen, onClose }) {
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-slate-200 text-slate-800 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-slate-900">
              RoadSafe <span className="text-orange-600">India</span>
            </h1>
            <p className="text-xs text-slate-500">Accident Analysis & ML</p>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-left transition-colors ${
                  active
                    ? "bg-orange-50 text-slate-900 font-semibold border-l-4 border-orange-600"
                    : "text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? "text-orange-600" : "text-slate-400"}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 text-[11px] text-slate-500">
          <p className="font-medium text-slate-700">Source: MoRTH India (2019–2024)</p>
          <p className="mt-0.5">B.Tech / Sem 5 ML Mini-Project</p>
        </div>
      </aside>
    </>
  );
}
