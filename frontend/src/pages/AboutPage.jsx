import React from "react";

export function AboutPage() {
  const algorithms = [
    ["1. Linear Regression", "Regression", "Predicts annual state road accidents from prior-year metrics and population."],
    ["2. Polynomial Regression", "Regression", "Models multi-decade nonlinear national accident trends (1970–2024, Degrees 1–4)."],
    ["3. Support Vector Regression (SVR)", "Regression", "RBF-kernel margin regressor with StandardScaler on features and target."],
    ["4. Logistic Regression", "Classification", "Linear probability classifier for High-Risk vs Low-Risk state-year records."],
    ["5. Logistic Regression with PCA", "Classification", "Applies StandardScaler + PCA (2 components) before Logistic Regression."],
    ["6. KNN without Scaling", "Classification", "K-Nearest Neighbors (k=5) on raw unscaled feature distances."],
    ["7. KNN with Scaling", "Classification", "K-Nearest Neighbors (k=5) with StandardScaler for scale-normalized distance."],
    ["8. SVM Classification", "Classification", "RBF-kernel Support Vector Classifier evaluated with confusion matrix and report."],
    ["9. Naive Bayes", "Classification", "Probabilistic Gaussian Naive Bayes classifier for risk categorization."],
    ["10. Decision Tree", "Classification", "Interpretable rule tree (max_depth=3) with feature importances."],
    ["11. K-Means from Scratch", "Clustering", "Custom NumPy K-Means implementation grouping all 36 States/UTs."],
    ["12. K-Means with Elbow Method", "Clustering", "Evaluates K=1..10 via WCSS Inertia & Silhouette Score to pick K=3."],
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">About RoadSafe India</h2>
        <p className="text-sm text-slate-500">
          College Machine Learning Mini-Project — Indian Road Accident Analysis & Prediction System
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <h3 className="text-base font-semibold text-slate-900">1. Project Introduction & Problem Statement</h3>
        <p className="text-sm text-slate-700 leading-relaxed">
          India records over 4.8 lakh road accidents and 1.77 lakh fatalities every year. Accident volume,
          fatality severity, and injury ratios vary widely across Indian States and Union Territories.{" "}
          <strong>RoadSafe India</strong> is an interactive full-stack analytics and machine learning web application
          built to analyze official government road accident data and demonstrate 12 core ML algorithms in practice.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h3 className="text-base font-semibold text-slate-900">2. Project Objectives</h3>
          <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
            <li>Analyze state-wise road accidents, fatalities, and injuries across all 36 States/UTs.</li>
            <li>Compare states side-by-side and inspect multi-year trends (2019–2024 & 1970–2024).</li>
            <li>Identify states with higher fatality rates (deaths per 100 accidents).</li>
            <li>Predict future state-level accident counts using regression models.</li>
            <li>Classify state-year records into data-driven risk categories without leakage.</li>
            <li>Group states with similar accident profiles using K-Means clustering.</li>
            <li>Compare all 12 ML algorithms from our semester practical portfolio.</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h3 className="text-base font-semibold text-slate-900">3. Dataset Information</h3>
          <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1.5">
            <li>
              <strong>Primary Source:</strong> Ministry of Road Transport and Highways (MoRTH), Government of India —{" "}
              <em>Road Accidents in India 2022</em> &amp; <em>Road Accidents in India 2024</em> reports (<code>morth.gov.in</code>).
            </li>
            <li>
              <strong>State-Year Coverage:</strong> 2019–2024 across 36 standardized States/UTs (214 verified records;
              178 lag-1 supervised ML rows).
            </li>
            <li>
              <strong>National Historical Coverage:</strong> 1970–2024 (34 observations from MoRTH Annexure 1).
            </li>
            <li>
              <strong>Preprocessing:</strong> Raw PDF tables preserved untouched; UT merger (Daman &amp; Diu into
              Dadra &amp; Nagar Haveli in 2020) standardized; Ladakh pre-2021 unseparated rows handled cleanly.
            </li>
          </ul>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">4. All 12 ML Algorithms Implemented</h3>
        <div className="overflow-x-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="px-3 py-2 border-b font-semibold">Algorithm</th>
                <th className="px-3 py-2 border-b font-semibold">Category</th>
                <th className="px-3 py-2 border-b font-semibold">Role in RoadSafe India</th>
              </tr>
            </thead>
            <tbody>
              {algorithms.map(([name, cat, desc]) => (
                <tr key={name} className="border-b border-slate-100 last:border-b-0">
                  <td className="px-3 py-2 font-medium text-slate-900">{name}</td>
                  <td className="px-3 py-2 text-slate-600">{cat}</td>
                  <td className="px-3 py-2 text-slate-700">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h3 className="text-base font-semibold text-slate-900">5. Technology Stack</h3>
          <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
            <li><strong>Frontend:</strong> React.js, Vite, Tailwind CSS, Recharts, Lucide React</li>
            <li><strong>Backend:</strong> Python 3.12, FastAPI, Uvicorn</li>
            <li><strong>Machine Learning:</strong> Pandas, NumPy, Scikit-learn (v1.5.2), Joblib</li>
            <li><strong>Data Storage:</strong> Cleaned CSV files &amp; serialized Joblib models</li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-2">
          <h3 className="text-base font-semibold text-slate-900">6. Limitations &amp; Future Scope</h3>
          <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
            <li><strong>Limitations:</strong> State-level annual aggregation provides a small sample size (178 ML rows) and does not capture road-segment geometry or weather at crash time; 2020–2021 figures reflect COVID-19 lockdowns.</li>
            <li><strong>Future Scope:</strong> Integrate district/city-level eDAR crash records, real-time weather/traffic density feeds, and black-spot geospatial mapping.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
