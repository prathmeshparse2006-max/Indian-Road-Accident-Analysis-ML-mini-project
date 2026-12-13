import React, { useState } from "react";
import { Menu } from "lucide-react";
import { Sidebar, NAV_ITEMS } from "./components/Sidebar";
import { DashboardPage } from "./pages/DashboardPage";
import { StateAnalysisPage } from "./pages/StateAnalysisPage";
import { TrendsPage } from "./pages/TrendsPage";
import { FatalityAnalysisPage } from "./pages/FatalityAnalysisPage";
import { PredictionPage } from "./pages/PredictionPage";
import { ClassificationPage } from "./pages/ClassificationPage";
import { ClusteringPage } from "./pages/ClusteringPage";
import { ModelComparisonPage } from "./pages/ModelComparisonPage";
import { AboutPage } from "./pages/AboutPage";

export default function App() {
  const [activePage, setActivePage] = useState("dashboard");
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentNav = NAV_ITEMS.find((n) => n.id === activePage) || NAV_ITEMS[0];

  const renderPage = () => {
    switch (activePage) {
      case "dashboard":
        return <DashboardPage />;
      case "state-analysis":
        return <StateAnalysisPage />;
      case "trends":
        return <TrendsPage />;
      case "fatalities":
        return <FatalityAnalysisPage />;
      case "predict":
        return <PredictionPage />;
      case "classify":
        return <ClassificationPage />;
      case "clustering":
        return <ClusteringPage />;
      case "comparison":
        return <ModelComparisonPage />;
      case "about":
        return <AboutPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-800">
      <Sidebar
        activePage={activePage}
        onSelect={setActivePage}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                RoadSafe India
              </span>
              <h1 className="text-base font-semibold text-slate-900">{currentNav.label}</h1>
            </div>
          </div>

          <span className="hidden sm:inline-block text-xs text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded">
            Data: MoRTH Official Reports (2019–2024)
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
