import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

const API_BASE = 'http://localhost:8000';

const getHeaders = (state) => {
  const token = state.audit.token;
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const initialState = {
  dataSource: 'demo', // 'demo' | 'upload'
  datasetId: null, // Currently active dataset database ID
  datasetsList: [], // List of datasets uploaded
  transactions: [],
  analyzedData: [],
  pcaData: [],
  featuresUsed: [],
  featureShift: [],
  comparisonMetrics: [],
  forecastData: null,
  
  // Auth state
  token: localStorage.getItem('token') || null,
  user: localStorage.getItem('username') || null,
  role: localStorage.getItem('role') || null,
  authLoading: false,
  authError: null,
  usersList: [],
  activityLogs: [],
  
  selectedModel: 'Ensemble', // default to ensemble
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
  isModalOpen: false,
  isExpertMode: false,
  simulationData: [],
  
  loading: false,
  forecastLoading: false,
  compareLoading: false,
  error: null,
  resolvedTxnIds: []
};

// Async Thunks - Auth
export const loginUser = createAsyncThunk(
  'audit/loginUser',
  async (credentials, { rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('username', data.username);
        localStorage.setItem('role', data.role);
        return data;
      } else {
        return rejectWithValue(data.detail || 'Login failed.');
      }
    } catch (err) {
      return rejectWithValue('Connection to authorization server failed.');
    }
  }
);

export const registerUser = createAsyncThunk(
  'audit/registerUser',
  async (details, { rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(details)
      });
      const data = await res.json();
      if (res.ok) {
        localStorage.setItem('token', data.access_token);
        localStorage.setItem('username', data.username);
        localStorage.setItem('role', data.role);
        return data;
      } else {
        return rejectWithValue(data.detail || 'Registration failed.');
      }
    } catch (err) {
      return rejectWithValue('Connection to authorization server failed.');
    }
  }
);

export const fetchUsers = createAsyncThunk(
  'audit/fetchUsers',
  async (_, { getState, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/admin/users`, {
        headers: getHeaders(getState())
      });
      const data = await res.json();
      if (res.ok) return data;
      return rejectWithValue(data.detail || 'Failed to fetch users list');
    } catch (err) {
      return rejectWithValue('Network error fetching users list');
    }
  }
);

export const changeUserRole = createAsyncThunk(
  'audit/changeUserRole',
  async ({ userId, role }, { getState, dispatch, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/admin/users/${userId}/role`, {
        method: 'PUT',
        headers: getHeaders(getState()),
        body: JSON.stringify({ role })
      });
      const data = await res.json();
      if (res.ok) {
        dispatch(fetchUsers());
        dispatch(fetchActivityLogs());
        return data;
      }
      return rejectWithValue(data.detail || 'Failed to update user role');
    } catch (err) {
      return rejectWithValue('Network error updating user role');
    }
  }
);

export const fetchActivityLogs = createAsyncThunk(
  'audit/fetchActivityLogs',
  async (_, { getState, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/activity-logs`, {
        headers: getHeaders(getState())
      });
      const data = await res.json();
      if (res.ok) return data;
      return rejectWithValue(data.detail || 'Failed to fetch activity logs');
    } catch (err) {
      return rejectWithValue('Network error fetching activity logs');
    }
  }
);

// Async Thunks - Dataset Operations
export const fetchDemoData = createAsyncThunk(
  'audit/fetchDemoData',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/demo-data`);
      const data = await res.json();
      if (data.status === 'success') {
        dispatch(setDatasetId(data.dataset_id));
        dispatch(setTransactions(data.data));
        
        // Trigger calculations
        dispatch(runAnalysis());
        dispatch(runModelComparison());
        dispatch(runForecasting());
        dispatch(fetchActivityLogs());
        return { data: data.data, dataset_id: data.dataset_id };
      } else {
        return rejectWithValue('Failed to seed/fetch synthetic demo data.');
      }
    } catch (err) {
      return rejectWithValue('Backend offline. Make sure the FastAPI server is running on port 8000.');
    }
  }
);

export const uploadCsvDataset = createAsyncThunk(
  'audit/uploadCsvDataset',
  async (file, { getState, rejectWithValue }) => {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const token = getState().audit.token;
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
      const res = await fetch(`${API_BASE}/api/datasets/upload-csv`, {
        method: 'POST',
        headers,
        body: formData
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        return data;
      } else {
        return rejectWithValue(data.detail || 'Failed to parse uploaded statement.');
      }
    } catch (err) {
      return rejectWithValue('Network error uploading CSV file.');
    }
  }
);

export const saveDatasetTransactions = createAsyncThunk(
  'audit/saveDatasetTransactions',
  async ({ datasetId, transactions }, { getState, dispatch, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/${datasetId}/save-transactions`, {
        method: 'POST',
        headers: getHeaders(getState()),
        body: JSON.stringify({ transactions })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        dispatch(setDatasetId(datasetId));
        dispatch(setTransactions(transactions));
        dispatch(runAnalysis());
        dispatch(runModelComparison());
        dispatch(runForecasting());
        return datasetId;
      } else {
        return rejectWithValue(data.detail || 'Failed to save mapped transactions.');
      }
    } catch (err) {
      return rejectWithValue('Network error saving mapped transactions.');
    }
  }
);

export const runAnalysis = createAsyncThunk(
  'audit/runAnalysis',
  async (_, { getState, rejectWithValue }) => {
    const { datasetId, selectedModel, selectedFeatures, modelParams } = getState().audit;
    if (!datasetId) {
      return { data: [], pca: [], features_used: [], feature_shift: [] };
    }
    try {
      const res = await fetch(`${API_BASE}/api/datasets/${datasetId}/analyze`, {
        method: 'POST',
        headers: getHeaders(getState()),
        body: JSON.stringify({
          model_name: selectedModel,
          selected_features: selectedFeatures,
          params: modelParams
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        return data;
      } else {
        return rejectWithValue(data.detail || 'Analysis pipeline returned an error.');
      }
    } catch (err) {
      return rejectWithValue('Connection to the backend failed during data analysis.');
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
        headers: getHeaders(getState()),
        body: JSON.stringify({
          transactions,
          selected_features: selectedFeatures,
          params: modelParams
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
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
        headers: getHeaders(getState()),
        body: JSON.stringify({
          transactions,
          forecast_days: 30
        })
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        return data;
      } else {
        return rejectWithValue('Spending forecasting failed.');
      }
    } catch (err) {
      return rejectWithValue('Connection failed during forecasting calculations.');
    }
  }
);

export const resolveAnomaly = createAsyncThunk(
  'audit/resolveAnomaly',
  async (txnId, { getState, dispatch, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/resolve/${txnId}`, {
        method: 'POST',
        headers: getHeaders(getState())
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        dispatch(runAnalysis());
        dispatch(fetchActivityLogs());
        return txnId;
      } else {
        return rejectWithValue(data.detail || 'Failed to resolve anomaly.');
      }
    } catch (err) {
      return rejectWithValue('Connection failed during anomaly resolution.');
    }
  }
);

export const fetchDatasets = createAsyncThunk(
  'audit/fetchDatasets',
  async (_, { getState, rejectWithValue }) => {
    try {
      const res = await fetch(`${API_BASE}/api/datasets/list`, {
        headers: getHeaders(getState())
      });
      const data = await res.json();
      if (res.ok) return data;
      return rejectWithValue(data.detail || 'Failed to fetch datasets list');
    } catch (err) {
      return rejectWithValue('Network error fetching datasets list');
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
    setDatasetId: (state, action) => {
      state.datasetId = action.payload;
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
    logoutUser: (state) => {
      state.token = null;
      state.user = null;
      state.role = null;
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      localStorage.removeItem('role');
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
        state.analyzedData = action.payload.data;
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
      .addCase(fetchDemoData.fulfilled, (state, action) => {
        state.loading = false;
        state.datasetId = action.payload.dataset_id;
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
      })
      
      // Auth Login
      .addCase(loginUser.pending, (state) => {
        state.authLoading = true;
        state.authError = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.authLoading = false;
        state.token = action.payload.access_token;
        state.user = action.payload.username;
        state.role = action.payload.role;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.authLoading = false;
        state.authError = action.payload;
      })
      
      // Auth Register
      .addCase(registerUser.pending, (state) => {
        state.authLoading = true;
        state.authError = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.authLoading = false;
        state.token = action.payload.access_token;
        state.user = action.payload.username;
        state.role = action.payload.role;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.authLoading = false;
        state.authError = action.payload;
      })
      
      // Fetch users list
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.usersList = action.payload;
      })
      
      // Fetch activity logs
      .addCase(fetchActivityLogs.fulfilled, (state, action) => {
        state.activityLogs = action.payload;
      })
      
      // Fetch datasets list
      .addCase(fetchDatasets.fulfilled, (state, action) => {
        state.datasetsList = action.payload;
      });
  }
});

export const {
  setDataSource,
  setDatasetId,
  setTransactions,
  setSelectedModel,
  updateModelParams,
  setSelectedFeatures,
  toggleFeature,
  setActiveTab,
  setIsExpertMode,
  addSimulationData,
  resetSimulation,
  clearError,
  logoutUser
} = auditSlice.actions;

export default auditSlice.reducer;
