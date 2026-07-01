import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const API_BASE = 'http://localhost:8000';

const initialState = {
  dataSource: 'demo', // 'demo' | 'upload'
  transactions: [],
  analyzedData: [],
  pcaData: [],
  featuresUsed: [],
  featureShift: [],
  comparisonMetrics: [],
  forecastData: null,
  
  selectedModel: 'Isolation Forest',
  modelParams: {
    contamination: 0.03,
    n_estimators: 100,
    threshold: 2.5,
    group_by_category: true,
    n_neighbors: 20,
    nu: 0.03,
    kernel: 'rbf'
  },
  selectedFeatures: [
    'Amount', 'Hour', 'DayOfWeek', 'TimeDelta', 'Amount_to_CategoryMedian_Ratio'
  ],
  
  activeTab: 'overview',
  isEnterprise: false,
  isModalOpen: false,
  isExpertMode: false,
  simulationData: [],
  
  loading: false,
  forecastLoading: false,
  compareLoading: false,
  error: null,
  resolvedTxnIds: []
};

// Async Thunks
export const runAnalysis = createAsyncThunk(
  'audit/runAnalysis',
  async (_, { getState, rejectWithValue }) => {
    const { transactions, selectedModel, selectedFeatures, modelParams } = getState().audit;
    if (!transactions || transactions.length === 0) {
      return { data: [], pca: [], features_used: [], feature_shift: [] };
    }
    try {
      const res = await fetch(`${API_BASE}/api/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactions,
          model_name: selectedModel,
          selected_features: selectedFeatures,
          params: modelParams
        })
      });
      const data = await res.json();
      if (data.status === 'success') {
        return data;
      } else {
        return rejectWithValue(data.detail || 'Analysis pipeline returned an error.');
      }
    } catch (err) {
      return rejectWithValue('Connection to the backend failed during data analysis.');
    }
  }
);

export const fetchDemoData = createAsyncThunk(
  'audit/fetchDemoData',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/demo-data`);
      const data = await res.json();
      if (data.status === 'success') {
        dispatch(setTransactions(data.data));
        const analysisResult = await dispatch(runAnalysis()).unwrap();
        // Fire comparison and forecast immediately to warm up the cache
        dispatch(runModelComparison());
        dispatch(runForecasting());
        return data.data;
      } else {
        return rejectWithValue('Failed to fetch demo data.');
      }
    } catch (err) {
      return rejectWithValue('Backend offline. Make sure the FastAPI server is running on port 8000.');
    }
  }
);

export const runModelComparison = createAsyncThunk(
  'audit/runModelComparison',
  async (_, { getState, rejectWithValue }) => {
    const { transactions, selectedFeatures, modelParams } = getState().audit;
    if (!transactions || transactions.length === 0) return [];
    try {
      const res = await fetch(`${API_BASE}/api/compare-models`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactions,
          selected_features: selectedFeatures,
          params: modelParams
        })
      });
      const data = await res.json();
      if (data.status === 'success') {
        return data.metrics;
      } else {
        return rejectWithValue(data.detail || 'Model comparison failed.');
      }
    } catch (err) {
      return rejectWithValue('Connection failed during model comparison.');
    }
  }
);

export const runForecasting = createAsyncThunk(
  'audit/runForecasting',
  async (_, { getState, rejectWithValue }) => {
    const { transactions } = getState().audit;
    if (!transactions || transactions.length === 0) return null;
    try {
      const res = await fetch(`${API_BASE}/api/forecast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactions,
          forecast_days: 30
        })
      });
      const data = await res.json();
      if (data.status === 'success') {
        return data;
      } else {
        return rejectWithValue('Spending forecasting failed.');
      }
    } catch (err) {
      return rejectWithValue('Connection failed during forecasting calculations.');
    }
  }
);

const auditSlice = createSlice({
  name: 'audit',
  initialState,
  reducers: {
    setDataSource: (state, action) => {
      state.dataSource = action.payload;
      state.simulationData = [];
      state.resolvedTxnIds = [];
      if (action.payload === 'demo') {
        state.error = null;
      }
    },
    setTransactions: (state, action) => {
      state.transactions = action.payload;
    },
    setSelectedModel: (state, action) => {
      state.selectedModel = action.payload;
    },
    updateModelParams: (state, action) => {
      state.modelParams = { ...state.modelParams, ...action.payload };
    },
    setSelectedFeatures: (state, action) => {
      state.selectedFeatures = action.payload;
    },
    toggleFeature: (state, action) => {
      const feat = action.payload;
      if (state.selectedFeatures.includes(feat)) {
        if (state.selectedFeatures.length > 1) {
          state.selectedFeatures = state.selectedFeatures.filter(f => f !== feat);
        }
      } else {
        state.selectedFeatures.push(feat);
      }
    },
    setActiveTab: (state, action) => {
      state.activeTab = action.payload;
    },
    setIsEnterprise: (state, action) => {
      state.isEnterprise = action.payload;
    },
    setIsModalOpen: (state, action) => {
      state.isModalOpen = action.payload;
    },
    setIsExpertMode: (state, action) => {
      state.isExpertMode = action.payload;
    },
    addSimulationData: (state, action) => {
      const items = Array.isArray(action.payload) ? action.payload : [action.payload];
      state.transactions = [...state.transactions, ...items];
      state.simulationData = [...state.simulationData, ...items];
    },
    resetSimulation: (state) => {
      state.transactions = state.transactions.filter(
        t => !t.Transaction_ID.startsWith('TXN-SIM')
      );
      state.simulationData = [];
      state.resolvedTxnIds = [];
    },
    clearError: (state) => {
      state.error = null;
    },
    resolveAnomaly: (state, action) => {
      const txnId = action.payload;
      if (!state.resolvedTxnIds.includes(txnId)) {
        state.resolvedTxnIds.push(txnId);
      }
      
      const mapper = t => t.Transaction_ID === txnId 
        ? { ...t, Anomaly: 'Normal', Is_Anomaly: false, Anomaly_Type: 'Normal (Resolved)', Resolved: true } 
        : t;
      
      state.transactions = state.transactions.map(mapper);
      state.analyzedData = state.analyzedData.map(mapper);
      state.simulationData = state.simulationData.map(mapper);
    }
  },
  extraReducers: (builder) => {
    builder
      // Run Analysis
      .addCase(runAnalysis.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(runAnalysis.fulfilled, (state, action) => {
        state.loading = false;
        state.analyzedData = action.payload.data.map(item => 
          state.resolvedTxnIds.includes(item.Transaction_ID)
            ? { ...item, Anomaly: 'Normal', Is_Anomaly: false, Anomaly_Type: 'Normal (Resolved)', Resolved: true }
            : item
        );
        state.pcaData = action.payload.pca;
        state.featuresUsed = action.payload.features_used;
        state.featureShift = action.payload.feature_shift;
      })
      .addCase(runAnalysis.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      
      // Fetch Demo Data
      .addCase(fetchDemoData.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDemoData.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(fetchDemoData.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      
      // Compare Models
      .addCase(runModelComparison.pending, (state) => {
        state.compareLoading = true;
      })
      .addCase(runModelComparison.fulfilled, (state, action) => {
        state.compareLoading = false;
        state.comparisonMetrics = action.payload;
      })
      .addCase(runModelComparison.rejected, (state) => {
        state.compareLoading = false;
      })
      
      // Forecasting
      .addCase(runForecasting.pending, (state) => {
        state.forecastLoading = true;
      })
      .addCase(runForecasting.fulfilled, (state, action) => {
        state.forecastLoading = false;
        state.forecastData = action.payload;
      })
      .addCase(runForecasting.rejected, (state) => {
        state.forecastLoading = false;
      });
  }
});

export const {
  setDataSource,
  setTransactions,
  setSelectedModel,
  updateModelParams,
  setSelectedFeatures,
  toggleFeature,
  setActiveTab,
  setIsEnterprise,
  setIsModalOpen,
  setIsExpertMode,
  addSimulationData,
  resetSimulation,
  clearError,
  resolveAnomaly
} = auditSlice.actions;

export default auditSlice.reducer;
