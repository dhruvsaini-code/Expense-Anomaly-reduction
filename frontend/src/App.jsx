import React, { useState, useEffect } from 'react';
import { Shield, BarChart3, Search, Lightbulb, Settings, Database, Activity, RefreshCw, LogOut } from 'lucide-react';
import DashboardTab from './tabs/DashboardTab';
import InspectorTab from './tabs/InspectorTab';
import LabTab from './tabs/LabTab';
import AuditTab from './tabs/AuditTab';
import AdminTab from './tabs/AdminTab';

// Custom Enterprise & Interactive Components
import LoginScreen from './components/LoginScreen';
import YoyoChatbot from './components/YoyoChatbot';
import PlaygroundControls from './components/PlaygroundControls';
import ErrorBoundary from './components/ErrorBoundary';
import { useAudit } from './hooks/useAudit';

const API_BASE = 'http://localhost:8000';

function App() {
  const {
    token,
    user,
    role,
    datasetId,
    dataSource,
    transactions,
    analyzedData,
    pcaData,
    featuresUsed,
    featureShift,
    comparisonMetrics,
    forecastData,
    selectedModel,
    modelParams,
    selectedFeatures,
    activeTab,
    simulationData,
    loading,
    error,
    changeDataSource,
    loadDemoData,
    changeModel,
    modifyModelParams,
    toggleFeatureSelection,
    changeTab,
    injectSimulation,
    clearSimulation,
    triggerAnalysis,
    updateTransactionsList,
    handleLogout,
    uploadDatasetFile,
    saveMappedTransactions
  } = useAudit();

  // Local state for CSV column mapper
  const [uploadedRaw, setUploadedRaw] = useState(null);
  const [tempDatasetId, setTempDatasetId] = useState(null);
  const [csvColumns, setCsvColumns] = useState([]);
  const [mapping, setMapping] = useState({
    Date: '',
    Category: '',
    Amount: '',
    Time: '',
    Description: '',
    Payment_Method: ''
  });
  const [showMapper, setShowMapper] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Initialize with demo data if logged in
  useEffect(() => {
    if (token && dataSource === 'demo') {
      loadDemoData();
    }
  }, [token, dataSource]);

  // If not logged in, render the login screen
  if (!token) {
    return (
      <ErrorBoundary>
        <LoginScreen />
      </ErrorBoundary>
    );
  }

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await processUploadedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = async (e) => {
    if (e.target.files && e.target.files[0]) {
      await processUploadedFile(e.target.files[0]);
    }
  };

  const processUploadedFile = async (file) => {
    try {
      const resultAction = await uploadDatasetFile(file);
      if (uploadDatasetFile.fulfilled.match(resultAction)) {
        const data = resultAction.payload;
        setUploadedRaw(data.data);
        setTempDatasetId(data.dataset_id);
        setCsvColumns(data.columns);
        
        // Guess column mappings
        const guess = { ...mapping };
        data.columns.forEach((col) => {
          const lCol = col.toLowerCase();
          if (lCol.includes('date') || lCol.includes('txn_date')) guess.Date = col;
          else if (lCol.includes('category') || lCol.includes('tag') || lCol.includes('type')) guess.Category = col;
          else if (lCol.includes('amount') || lCol.includes('value') || lCol.includes('price') || lCol.includes('cost')) guess.Amount = col;
          else if (lCol.includes('time') || lCol.includes('hour')) guess.Time = col;
          else if (lCol.includes('desc') || lCol.includes('merchant') || lCol.includes('detail') || lCol.includes('item')) guess.Description = col;
          else if (lCol.includes('pay') || lCol.includes('method') || lCol.includes('card')) guess.Payment_Method = col;
        });
        
        if (!guess.Date) guess.Date = data.columns[0] || '';
        if (!guess.Category) guess.Category = data.columns[1] || '';
        if (!guess.Amount) guess.Amount = data.columns[2] || '';
        
        setMapping(guess);
        setShowMapper(true);
      } else {
        alert(resultAction.payload || 'Failed to upload and parse CSV.');
      }
    } catch (err) {
      alert('Connection to backend failed during file upload.');
    }
  };

  const applyMapping = async () => {
    if (!mapping.Date || !mapping.Category || !mapping.Amount) {
      alert('Please map the minimum required columns: Date, Category, and Amount.');
      return;
    }
    
    const standardized = uploadedRaw.map((row, index) => {
      return {
        Transaction_ID: `TXN-${1000 + index}`,
        Date: row[mapping.Date],
        Category: String(row[mapping.Category]),
        Amount: parseFloat(row[mapping.Amount]) || 0.0,
        Time: mapping.Time ? String(row[mapping.Time]) : '12:00',
        Description: mapping.Description ? String(row[mapping.Description]) : 'Transaction',
        Payment_Method: mapping.Payment_Method ? String(row[mapping.Payment_Method]) : 'Generic',
        Is_Anomaly: false,
        Anomaly_Type: 'Normal'
      };
    });
    
    const resultAction = await saveMappedTransactions(tempDatasetId, standardized);
    if (saveMappedTransactions.fulfilled.match(resultAction)) {
      setShowMapper(false);
    } else {
      alert(resultAction.payload || 'Failed to save transactions to database.');
    }
  };

  // Interactive playground simulation injections
  const injectSpike = () => {
    const spikeTxn = {
      Transaction_ID: `TXN-SIM-SPIKE`,
      Date: new Date().toISOString().split('T')[0],
      Time: '19:45',
      Category: 'Food',
      Amount: 125000.0,
      Description: 'Catering Spike Anomaly (Simulated)',
      Payment_Method: 'Credit Card',
      Is_Anomaly: true,
      Anomaly_Type: 'Global Outlier (High Amount)'
    };
    injectSimulation(spikeTxn);
  };

  const injectBurst = () => {
    const burstTxns = [];
    const todayStr = new Date().toISOString().split('T')[0];
    for (let i = 0; i < 4; i++) {
      burstTxns.push({
        Transaction_ID: `TXN-SIM-BURST-${i}`,
        Date: todayStr,
        Time: `23:${40 + i * 2}`,
        Category: 'Shopping',
        Amount: 9500.0,
        Description: `Fraud burst card clone Txn #${i + 1}`,
        Payment_Method: 'Credit Card',
        Is_Anomaly: true,
        Anomaly_Type: 'Card Cloning / Fraud Burst'
      });
    }
    injectSimulation(burstTxns);
  };

  const injectCustom = (customTxn) => {
    const customId = `TXN-SIM-CUST-${Date.now().toString().slice(-4)}`;
    const formattedTxn = {
      Transaction_ID: customId,
      Date: customTxn.date,
      Time: customTxn.time,
      Category: customTxn.category,
      Amount: parseFloat(customTxn.amount),
      Description: customTxn.description,
      Payment_Method: customTxn.paymentMethod,
      Is_Anomaly: false,
      Anomaly_Type: 'Simulated Outlier'
    };
    injectSimulation(formattedTxn);
  };

  return (
    <ErrorBoundary>
      <div className="app-container">
        
        {/* Sidebar settings panel */}
        <div className="sidebar">
          <div className="sidebar-logo">
            <Shield className="text-accent-primary" size={22} style={{ color: '#6366f1' }} />
            <span>ExpenseGuardian <span>AI</span></span>
          </div>

          {/* User Session Block */}
          <div style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid var(--border-primary)',
            borderRadius: '6px',
            padding: '10px 12px',
            marginBottom: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}>
            <div>
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Active Auditor</div>
              <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)' }}>{user}</div>
              <span style={{ fontSize: '0.68rem', backgroundColor: 'rgba(99, 102, 241, 0.1)', color: '#818cf8', padding: '1px 6px', borderRadius: '4px', fontWeight: 700 }}>
                {role}
              </span>
            </div>
            <button 
              className="btn-secondary" 
              onClick={handleLogout}
              style={{ padding: '4px 8px', fontSize: '0.72rem', width: '100%', justifyContent: 'center', gap: '4px', border: '1px solid rgba(244, 63, 94, 0.2)', color: '#f43f5e' }}
            >
              <LogOut size={12} />
              <span>Log Out</span>
            </button>
          </div>
          
          {/* Segmented Mode Selector */}
          <div className="mode-toggle-container">
            <button 
              type="button"
              className={`mode-toggle-btn ${!isExpertMode ? 'active' : ''}`}
              onClick={() => setExpertModeStatus(false)}
            >
              Platform
            </button>
            <button 
              type="button"
              className={`mode-toggle-btn ${isExpertMode ? 'active' : ''}`}
              onClick={() => setExpertModeStatus(true)}
            >
              DS Lab
            </button>
          </div>
          
          {/* Data controls */}
          <div className="sidebar-title">Ledger Feed</div>
          <div className="sidebar-radio-group">
            <button 
              className={`sidebar-radio-btn ${dataSource === 'demo' ? 'active' : ''}`}
              onClick={() => { changeDataSource('demo'); setShowMapper(false); }}
            >
              Synthetic Profile
            </button>
            <button 
              className={`sidebar-radio-btn ${dataSource === 'upload' ? 'active' : ''}`}
              onClick={() => changeDataSource('upload')}
            >
              Upload CSV Statement
            </button>
          </div>
          
          {dataSource === 'upload' && !showMapper && (
            <div 
              className="form-group"
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
            >
              <input 
                type="file" 
                accept=".csv" 
                onChange={handleFileChange} 
                style={{ display: 'none' }} 
                id="csv-file-input"
              />
              <label 
                htmlFor="csv-file-input" 
                className="file-upload-container" 
                style={{ 
                  display: 'block', 
                  borderColor: dragActive ? '#6366f1' : 'var(--border-primary)',
                  backgroundColor: dragActive ? 'rgba(99,102,241,0.02)' : 'transparent'
                }}
              >
                <Database className="file-upload-icon" size={18} />
                <div style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                  {dragActive ? "Drop CSV here" : "Parse or Drag CSV"}
                </div>
              </label>
            </div>
          )}

          {/* Model selection */}
          <div className="sidebar-title">{isExpertMode ? "Outlier Estimator" : "Detection Engine"}</div>
          <div className="form-group">
            <select 
              className="form-select"
              value={selectedModel}
              onChange={(e) => {
                changeModel(e.target.value);
                setTimeout(() => triggerAnalysis(), 50);
              }}
            >
              <option value="Ensemble">🛡️ Ensemble consensus</option>
              <option value="Isolation Forest">{isExpertMode ? "Isolation Forest" : "Smart AI Detector (IF)"}</option>
              <option value="Autoencoder">{isExpertMode ? "Autoencoder (MLP)" : "Neural Net Auditor (AE)"}</option>
              <option value="Z-Score">{isExpertMode ? "Modified Z-Score" : "Deviation Analyzer (Z)"}</option>
              <option value="Local Outlier Factor">{isExpertMode ? "Local Outlier Factor" : "Pattern Matcher (LOF)"}</option>
              <option value="One-Class SVM">{isExpertMode ? "One-Class SVM" : "Boundary Guard (SVM)"}</option>
            </select>
          </div>
          
          {/* Model Sensitivity Hyperparameters */}
          <div className="sidebar-title">Tuning Sensitivity</div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '12px', borderRadius: '6px', border: '1px solid var(--border-primary)' }}>
            
            {selectedModel === 'Ensemble' && (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                Running <b>IF + AE + LOF + SVM + Z</b> voting. Flagged when at least 2 models identify outlier traits.
              </div>
            )}

            {selectedModel === 'Isolation Forest' && (
              <>
                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <label className="form-label">{isExpertMode ? `Contamination: ${modelParams.contamination}` : `Flag Density: ${Math.round(modelParams.contamination * 1000) / 10}%`}</label>
                  <input 
                    type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                    value={modelParams.contamination}
                    onChange={(e) => modifyModelParams({ contamination: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{isExpertMode ? `Estimators: ${modelParams.n_estimators}` : `Audit Depth: ${modelParams.n_estimators} Trees`}</label>
                  <input 
                    type="range" min="50" max="200" step="25" className="form-range"
                    value={modelParams.n_estimators}
                    onChange={(e) => modifyModelParams({ n_estimators: parseInt(e.target.value) })}
                  />
                </div>
              </>
            )}

            {selectedModel === 'Autoencoder' && (
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">{isExpertMode ? `Contamination: ${modelParams.contamination}` : `Flag Density: ${Math.round(modelParams.contamination * 1000) / 10}%`}</label>
                <input 
                  type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                  value={modelParams.contamination}
                  onChange={(e) => modifyModelParams({ contamination: parseFloat(e.target.value) })}
                />
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Bottleneck layer trains dynamic compression reconstruction</span>
              </div>
            )}
            
            {selectedModel === 'Z-Score' && (
              <>
                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <label className="form-label">{isExpertMode ? `Threshold: ${modelParams.threshold}` : `Strictness Cutoff: ${modelParams.threshold}`}</label>
                  <input 
                    type="range" min="1.5" max="5.0" step="0.1" className="form-range"
                    value={modelParams.threshold}
                    onChange={(e) => modifyModelParams({ threshold: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 0 }}>
                  <input 
                    type="checkbox" id="cat-zscore"
                    checked={modelParams.group_by_category}
                    onChange={(e) => modifyModelParams({ group_by_category: e.target.checked })}
                  />
                  <label htmlFor="cat-zscore" className="form-label" style={{ marginBottom: 0 }}>Category-specific</label>
                </div>
              </>
            )}

            {selectedModel === 'Local Outlier Factor' && (
              <>
                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <label className="form-label">{isExpertMode ? `Contamination: ${modelParams.contamination}` : `Flag Density: ${Math.round(modelParams.contamination * 1000) / 10}%`}</label>
                  <input 
                    type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                    value={modelParams.contamination}
                    onChange={(e) => modifyModelParams({ contamination: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">{isExpertMode ? `Neighbors: ${modelParams.n_neighbors}` : `Cluster Base: Last ${modelParams.n_neighbors} txns`}</label>
                  <input 
                    type="range" min="5" max="50" step="5" className="form-range"
                    value={modelParams.n_neighbors}
                    onChange={(e) => modifyModelParams({ n_neighbors: parseInt(e.target.value) })}
                  />
                </div>
              </>
            )}

            {selectedModel === 'One-Class SVM' && (
              <>
                <div className="form-group" style={{ marginBottom: '8px' }}>
                  <label className="form-label">{isExpertMode ? `Nu: ${modelParams.nu}` : `Nu Outlier Limit: ${Math.round(modelParams.nu * 1000) / 10}%`}</label>
                  <input 
                    type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                    value={modelParams.nu}
                    onChange={(e) => modifyModelParams({ nu: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Kernel Function</label>
                  <select 
                    className="form-select"
                    value={modelParams.kernel}
                    onChange={(e) => modifyModelParams({ kernel: e.target.value })}
                  >
                    <option value="rbf">Adaptive fit (RBF)</option>
                    <option value="linear">Flat shape (Linear)</option>
                    <option value="poly">Curved shape (Poly)</option>
                  </select>
                </div>
              </>
            )}
          </div>

          {/* Feature Inputs checklist */}
          <div className="sidebar-title">Audited Feature Space</div>
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: '4px' }}>
            {[
              { id: 'Amount', text: 'Amount Size (₹ value)' },
              { id: 'Hour', text: 'Time of Day (hour)' },
              { id: 'DayOfWeek', text: 'Day of Week' },
              { id: 'IsWeekend', text: 'Is Weekend Boolean' },
              { id: 'TimeDelta', text: 'Time delta since last charge' },
              { id: 'Category_Freq', text: 'Category Frequency index' },
              { id: 'Amount_to_CategoryMedian_Ratio', text: 'Outlay ratio to median' },
              { id: 'Amount_ZScore_Category', text: 'Budget Deviation Z-Score' }
            ].map(f => (
              <label className="feature-checkbox" key={f.id}>
                <input 
                  type="checkbox" 
                  checked={selectedFeatures.includes(f.id)}
                  onChange={() => {
                    toggleFeatureSelection(f.id);
                    setTimeout(() => triggerAnalysis(), 50);
                  }}
                />
                <span>{f.text}</span>
              </label>
            ))}
          </div>
          
          <button 
            className="btn-primary" 
            onClick={triggerAnalysis}
            style={{ width: '100%', marginTop: '16px', justifyContent: 'center', backgroundColor: '#6366f1', color: 'white' }}
            disabled={loading}
          >
            {loading ? <RefreshCw className="animate-spin" size={14} /> : <Activity size={14} />}
            <span style={{ marginLeft: '4px' }}>{loading ? 'Analyzing...' : 'Execute Audit'}</span>
          </button>
        </div>

        {/* Main Content Pane */}
        <div className="main-content">
          <div className="app-header">
            <div className="glow-title">ExpenseGuardian AI</div>
            <div className="subtitle">Enterprise Expense Anomaly Detection & Financial Loss Prevention Engine</div>
          </div>

          {/* Error notifications */}
          {error && (
            <div style={{ background: 'rgba(244, 63, 94, 0.1)', color: '#f43f5e', border: '1px solid rgba(244, 63, 94, 0.2)', padding: '12px 16px', borderRadius: '6px', marginBottom: '24px', fontSize: '0.85rem' }}>
              🔴 Exception: {error}
            </div>
          )}

          {/* Schema mapper layout */}
          {showMapper && (
            <div className="glass-card anomaly-border" style={{ marginBottom: '28px' }}>
              <h3 style={{ marginBottom: '12px', color: 'var(--anomaly-color)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Settings size={20} /> Column Mapping Configuration Required
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', marginBottom: '20px' }}>
                Map the column headers of your custom CSV ledger. Date, Category, and Amount are required fields.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '20px' }}>
                {['Date', 'Category', 'Amount', 'Time', 'Description', 'Payment_Method'].map(field => (
                  <div className="form-group" key={field}>
                    <label className="form-label">{field} {['Date', 'Category', 'Amount'].includes(field) && '*'}</label>
                    <select 
                      className="form-select" 
                      value={mapping[field]} 
                      onChange={(e) => setMapping({ ...mapping, [field]: e.target.value })}
                    >
                      <option value="">-- Choose --</option>
                      {csvColumns.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button className="btn-primary" onClick={applyMapping}>Apply Map & Analyze</button>
                <button className="btn-secondary" onClick={() => setShowMapper(false)}>Cancel</button>
              </div>
            </div>
          )}

          {/* Navigation Bar */}
          <div className="tabs-header">
            <button 
              className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => changeTab('overview')}
            >
              <BarChart3 size={14} />
              <span>Executive Dashboard</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'inspector' ? 'active' : ''}`}
              onClick={() => changeTab('inspector')}
            >
              <Search size={14} />
              <span>Anomaly Inspector</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'lab' ? 'active' : ''}`}
              onClick={() => changeTab('lab')}
            >
              <Activity size={14} />
              <span>Diagnostics Laboratory</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
              onClick={() => changeTab('reports')}
            >
              <Lightbulb size={14} />
              <span>Financial Intelligence</span>
            </button>
            
            {/* Show Admin Panel for Manager & Admin roles */}
            {(role === 'Admin' || role === 'Manager') && (
              <button 
                className={`tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
                onClick={() => changeTab('admin')}
              >
                <Settings size={14} />
                <span>Admin Settings</span>
              </button>
            )}
          </div>

          {/* Tab Views rendering */}
          {loading && analyzedData.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', gap: '20px' }}>
              <RefreshCw className="animate-spin text-accent-primary" size={32} style={{ color: '#6366f1' }} />
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600, fontSize: '0.9rem' }}>Extracting features & seeding database cache...</span>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <>
                  <PlaygroundControls 
                    onInjectSpike={injectSpike}
                    onInjectBurst={injectBurst}
                    onReset={clearSimulation}
                    hasInjected={simulationData.length > 0}
                    isExpertMode={isExpertMode}
                    onInjectCustom={injectCustom}
                  />
                  <DashboardTab 
                    data={analyzedData} 
                    model={selectedModel} 
                    isExpertMode={isExpertMode}
                    forecastData={forecastData}
                  />
                </>
              )}
              
              {activeTab === 'inspector' && (
                <InspectorTab 
                  data={analyzedData} 
                  apiBase={API_BASE}
                  isExpertMode={isExpertMode}
                />
              )}
              
              {activeTab === 'lab' && (
                <LabTab 
                  data={analyzedData} 
                  pcaData={pcaData} 
                  featuresUsed={featuresUsed}
                  featureShift={featureShift}
                  isExpertMode={isExpertMode}
                  comparisonMetrics={comparisonMetrics}
                  compareLoading={loading}
                />
              )}
              
              {activeTab === 'reports' && (
                <AuditTab 
                  data={analyzedData} 
                  model={selectedModel}
                  isExpertMode={isExpertMode}
                  forecastData={forecastData}
                />
              )}

              {activeTab === 'admin' && (role === 'Admin' || role === 'Manager') && (
                <AdminTab />
              )}
            </>
          )}
        </div>

        {/* AI Chatbot Floating Agent */}
        <YoyoChatbot />
      </div>
    </ErrorBoundary>
  );
}

export default App;
