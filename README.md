# RoadSafe India – Indian Road Accident Analysis & Prediction System

A full-stack college Machine Learning mini-project that analyzes official Indian road accident statistics across all 36 States and Union Territories (2019–2024 and 1970–2024) and demonstrates **all 12 Machine Learning algorithms** from the semester ML practical portfolio.

---

## 1. Project Introduction & Problem Statement

India reports more than **4.8 lakh road accidents** and **1.77 lakh fatalities** every year, with wide differences across states in crash frequency, fatality severity, and injury ratios. Raw government PDF reports contain dense tables that are difficult for students, researchers, and citizens to compare interactively.

**RoadSafe India** extracts, cleans, and visualizes official Ministry of Road Transport and Highways (MoRTH) data and applies supervised and unsupervised ML models to predict accident counts, classify data-driven risk categories, and cluster states with similar road-safety profiles.

---

## 2. Project Objectives

- Analyze state-wise road accidents, fatalities, and persons injured across India (2019–2024).
- Compare accident volume, fatality rate (deaths per 100 accidents), and injury ratios across states.
- Visualize yearly national trends (1970–2024 and 2019–2024) and state-by-year heatmaps.
- Predict annual state road accident numbers using trained regression models without data leakage.
- Classify state-year records into data-driven High-Risk and Low-Risk categories using a training-set threshold.
- Group all 36 States and UTs into pattern clusters using K-Means (implemented from scratch in NumPy and with the Elbow Method).
- Compare the performance of all **12 ML algorithms** using task-appropriate metrics.

---

## 3. Dataset Source & Preprocessing

### Official Sources
- **Ministry of Road Transport and Highways (MoRTH), Government of India** (`https://morth.gov.in/`)
  - *Road Accidents in India – 2022* (`MoRTH_Road_Accidents_2022.pdf`)
  - *Road Accidents in India – 2024* (`MoRTH_Road_Accidents_2024.pdf`)
- **Open Government Data Platform India** (`https://data.gov.in/`) for cross-checking official MoRTH releases.

### Dataset Coverage
- **State-Year Dataset (`2019–2024`):** 214 verified records across 36 standardized States/UTs (178 lag-1 rows for supervised ML from 2020–2024).
- **National Historical Dataset (`1970–2024`):** 34 national observations from MoRTH Annexure 1.
- **Road Category, Violation & Road-User Tables (`2019–2024`):** National Highways, State Highways, Other Roads, traffic rule violations, and road-user fatalities.

### Data Preprocessing (`backend/src/extract_morth_data.py` & `backend/src/data_cleaning.py`)
1. Raw PDF files and extracted raw CSVs in `backend/data/raw/` are preserved unchanged.
2. Standardized inconsistent state spellings (`Jammu & Kashmir` → `Jammu and Kashmir`, `A & N Islands` → `Andaman and Nicobar Islands`, etc.).
3. Handled the January 2020 merger of *Daman & Diu* and *Dadra & Nagar Haveli* by combining their 2019 figures into `Dadra and Nagar Haveli and Daman and Diu`.
4. Handled *Ladakh*'s pre-2021 `NA` rows honestly (MoRTH reported Ladakh combined inside Jammu & Kashmir in 2019–2020) without fabricating values.
5. Verified every year's All-India sums against published MoRTH totals (`4,56,959` in 2019; `3,72,181` in 2020; `4,12,432` in 2021; `4,61,312` in 2022; `4,80,583` in 2023; `4,87,707` in 2024).
6. Prevented data leakage using a time-aware split (**Train: 2020–2022**, **Test: 2023–2024**) with strictly prior-year (`t-1`) lag features and `Pipeline`-scoped preprocessing.

---

## 4. All 12 Machine Learning Algorithms

| # | Algorithm | Task | Evaluation Result (Unseen Test / Clustering) |
|---|---|---|---|
| 1 | **Linear Regression** | Regression (State-Year) | **R² = 0.9944**, MAE = 797.21, RMSE = 1,342.67 |
| 2 | **Polynomial Regression** (Degrees 1–4) | Regression (1970–2024 Trend) | Best Degree 3: Train R² = 0.9883, Test MAE = 39,027.03, Test R² = -0.8118 *(2020 COVID-19 dip)* |
| 3 | **Support Vector Regression (SVR)** | Regression (State-Year) | R² = 0.8729, MAE = 2,374.71, RMSE = 6,386.45 |
| 4 | **Logistic Regression** | Classification | Accuracy = 93.06%, F1 = 0.9315 |
| 5 | **Logistic Regression with PCA** | Classification | Accuracy = 93.06%, F1 = 0.9315 (2 PCs explain 81.82% variance) |
| 6 | **KNN without Scaling** (`k=5`) | Classification | **Accuracy = 97.22%**, F1 = 0.9730 |
| 7 | **KNN with Scaling** (`StandardScaler`, `k=5`) | Classification | Accuracy = 91.67%, F1 = 0.9143 |
| 8 | **SVM Classification** (`RBF`) | Classification | Accuracy = 94.44%, F1 = 0.9444 |
| 9 | **Naive Bayes** (`GaussianNB`) | Classification | Accuracy = 94.44%, F1 = 0.9474 |
| 10 | **Decision Tree** (`max_depth=3`) | Classification | Accuracy = 95.83%, F1 = 0.9610 |
| 11 | **K-Means from Scratch** (`NumPy`) | Clustering (`K=3`) | Inertia = 74.79, Silhouette = 0.2698 |
| 12 | **K-Means with Elbow Method** | Clustering (`K=1..10`, chosen `K=3`) | Inertia = 71.77, **Silhouette = 0.3445** |

*Classification threshold:* High-Risk if `total_accidents >= 5,328` (strictly the 2020–2022 training median). This is a data-driven statistical label, not an official government safety rating.

---

## 5. Technology Stack

- **Frontend:** React.js, Vite, Tailwind CSS, Recharts, Lucide React
- **Backend:** Python 3.12, FastAPI, Uvicorn, Pydantic
- **ML & Data:** Pandas, NumPy, Scikit-learn 1.5.2, Joblib, PyMuPDF (PDF extraction)
- **Storage:** Cleaned CSV files and `.joblib` serialized models (no external database required)

---

## 6. How to Run Locally

### Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
# Optional: regenerate cleaned data and retrain models
python src/data_cleaning.py
python src/train_models.py
# Start API server
uvicorn src.main:app --reload --port 8000
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### Frontend (React + Vite)
```bash
cd frontend
npm install
# Create .env from .env.example if needed
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 7. Deployment (GitHub + Render)

The included [`render.yaml`](render.yaml) Render Blueprint configures **both** the FastAPI backend (`roadsafe-india-api`) and the React frontend static site (`roadsafe-india-web`) on Render.

### Option A: Deploy Both Frontend & Backend on Render via Blueprint
1. Push the `RoadSafe-India` folder to a GitHub repository.
2. Open [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint** and connect your GitHub repository.
3. Render will detect `render.yaml` and create two services:
   - **`roadsafe-india-api`** (Python Web Service, `rootDir: backend`)
   - **`roadsafe-india-web`** (Static Site, `rootDir: frontend`)
4. When prompted for `VITE_API_BASE_URL` on `roadsafe-india-web` (or after `roadsafe-india-api` finishes deploying), set `VITE_API_BASE_URL` to your backend URL (e.g., `https://roadsafe-india-api.onrender.com`) and trigger a redeploy of `roadsafe-india-web` so Vite embeds the live API URL.
5. Optionally restrict `ALLOWED_ORIGINS` on `roadsafe-india-api` to your Render static site URL (e.g., `https://roadsafe-india-web.onrender.com`).

### Option B: Manual Render Setup (or Vercel Frontend)
- **Backend on Render:** Web Service, Root Directory `backend`, Build Command `pip install -r requirements.txt`, Start Command `uvicorn src.main:app --host 0.0.0.0 --port $PORT`, Health Check `/api/health`.
- **Frontend on Render Static Site:** Root Directory `frontend`, Build Command `npm install && npm run build`, Publish Directory `dist`, Rewrite `/* -> /index.html`, Env Var `VITE_API_BASE_URL=<your-backend-url>`.
- **Frontend on Vercel (alternative):** Root Directory `frontend`, Framework `Vite`, Env Var `VITE_API_BASE_URL=<your-backend-url>`. (`frontend/vercel.json` handles SPA routing.)

---

## 8. Screenshots

> Add screenshots of your running dashboard here before submitting your project report:
> - Dashboard Overview (`screenshots/dashboard.png`)
> - India State Analysis & Map (`screenshots/state-analysis.png`)
> - ML Prediction & Polynomial Trend (`screenshots/ml-prediction.png`)
> - Risk Classification & Decision Tree (`screenshots/classification.png`)
> - State Clustering & Elbow Graph (`screenshots/clustering.png`)

---

## 9. Limitations & Future Scope

- **Limitations:**
  - State-level annual aggregation provides a small sample size (214 records, 178 lag-1 supervised ML rows).
  - 2020–2021 counts reflect COVID-19 lockdown anomalies, which affect linear/polynomial extrapolation.
  - Annual state totals do not include road-segment geometry, weather, or hour-of-day crash details.
- **Future Scope:**
  - Integrate district-level and city-level eDAR (electronic Detailed Accident Report) datasets.
  - Include state vehicle registration growth and national highway length time-series as dynamic predictors.
  - Add black-spot geospatial clustering using latitude/longitude crash coordinates.
