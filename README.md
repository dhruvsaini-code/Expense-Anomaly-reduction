# 🛡️ Yoyo Anomaly Detection: Enterprise Expense Anomaly Detection Platform

Yoyo Anomaly Detection is a high-level, production-grade financial auditing dashboard powered by machine learning to identify anomalous transactions, potential credit card fraud, and billing leaks (e.g. duplicate subscription charges).

Unlike basic scripts, this project is built using a modern decoupled architecture:
1. **🚀 FastAPI Backend**: A high-performance Python REST API that runs the machine learning pipelines, performs feature engineering, and calculates explainability metrics.
2. **💅 React/Vite Frontend**: An interactive, responsive client dashboard styled with a custom dark-mode glassmorphic theme, utilizing Lucide Icons and Recharts for interactive visualizations.

---

## 🌟 Key Features

* **💅 Premium UI/UX**: Custom glassmorphism layout, card components, smooth transitions, and visual risk indicators.
* **🤖 Multi-Model ML Suite**: Compare statistical baseline models with advanced density and tree-based machine learning classifiers:
  * **Modified Z-Score (Statistical)**: Robust category-wise outlier detection using Median Absolute Deviation (MAD) to prevent outlier-skewing.
  * **Isolation Forest (Ensemble)**: Isolates anomalies by building partition trees over high-dimensional transaction spaces.
  * **Local Outlier Factor (Density-based)**: Pinpoints outliers by checking density deviations relative to nearest neighbors.
  * **One-Class SVM (Boundary-based)**: Fits a non-linear boundary around normal spending density.
* **🛠️ Feature Engineering Pipeline**: Automatically transforms basic transaction fields (`Date`, `Category`, `Amount`) into advanced behavioral signals:
  * Temporal patterns (`Hour`, `DayOfWeek`, `DayOfMonth`, `IsWeekend`).
  * Velocity checks (`TimeDelta` - elapsed time in seconds since previous transaction).
  * Category frequency benchmarks (`Category_Freq`).
  * Relative scaling (`Amount_to_CategoryMedian_Ratio` and Category-Specific Z-Scores).
* **🔍 Explainable AI (XAI)**: A localized diagnostic engine translates abstract ML classifications into human-readable explanations (e.g., *"This transaction amount is 13.5x higher than your food median, and occurred at 3:14 AM on a Monday"*).
* **🌌 2D Dimensionality Reduction**: Real-time Principal Component Analysis (PCA) projection to visualize decision spaces and clustering boundaries.
* **📋 Auditor Reports & Export**: Flags duplicate monthly subscription errors and rapid credit card charge bursts. Export full audit logs with appended labels as CSV files.

---

## 📂 Project Structure

```
expense-anomaly-detector/ (workspace root)
│
├── backend/                            # Python FastAPI ML Server
│   ├── app/
│   │   ├── generator.py                # Synthetic dataset engine
│   │   ├── models.py                   # Preprocessing & Outlier algorithms
│   │   ├── explainer.py                # Anomaly local explainer
│   │   └── main.py                     # FastAPI routes & CORS
│   ├── requirements.txt                # Backend dependencies
│   └── run.py                          # Startup script (port 8000)
│
├── frontend/                           # React Frontend (Vite)
│   ├── src/
│   │   ├── components/                 # Shared UI elements
│   │   ├── tabs/                       # Dashboard, Inspector, Lab, Audit tabs
│   │   ├── App.jsx                     # State manager and API client
│   │   └── index.css                   # Custom global CSS design tokens
│   ├── package.json                    # Frontend dependencies (Recharts, Lucide)
│   └── vite.config.js
│
├── data/
│   └── expenses.csv                    # Locally saved transaction dataset
│
└── README.md                           # This document
```

---

## 🚀 Getting Started

### 📋 Prerequisites
Ensure you have Python 3.9+ and Node.js (with npm) installed.

### 1. Boot up the FastAPI Backend

1. Navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install Python packages:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the server:
   ```bash
   python3 run.py
   ```
   The backend API will run at `http://localhost:8000`. You can inspect the interactive OpenAPI docs at `http://localhost:8000/docs`.

### 2. Boot up the React Frontend

1. Open a new terminal shell and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install Node packages:
   ```bash
   npm install
   ```
3. Launch the development server:
   ```bash
   npm run dev
   ```
   Open your browser to `http://localhost:5173` to explore the interactive auditing platform.

---

## 🗃️ CSV Upload Schema
If uploading custom statements, Yoyo Anomaly Detection supports a flexible mapper. It requires at least:
* **Date**: Format `YYYY-MM-DD`
* **Category**: e.g., Food, Travel, Subscriptions
* **Amount**: Numeric value

Optional columns like `Time` (HH:MM), `Description` (merchant), and `Payment_Method` will automatically be detected or mapped, and fallbacks will be generated if missing.
