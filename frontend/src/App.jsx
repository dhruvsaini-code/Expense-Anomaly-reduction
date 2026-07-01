import React, { useState, useEffect } from 'react';
import { Shield, BarChart3, Search, Lightbulb, Settings, Database, Activity, RefreshCw } from 'lucide-react';
import DashboardTab from './tabs/DashboardTab';
import InspectorTab from './tabs/InspectorTab';
import LabTab from './tabs/LabTab';
import AuditTab from './tabs/AuditTab';

// Custom Enterprise & Interactive Components
import SubscriptionModal from './components/SubscriptionModal';
import YoyoChatbot from './components/YoyoChatbot';
import PlaygroundControls from './components/PlaygroundControls';
import ParticleBackground from './components/ParticleBackground';
import ErrorBoundary from './components/ErrorBoundary';
import { playHoverBlip, playClickSound, playSuccessSynth } from './utils/audio';
import { useAudit } from './hooks/useAudit';

const API_BASE = 'http://localhost:8000';

function App() {
  const {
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
    isEnterprise,
    isModalOpen,
    isExpertMode,
    simulationData,
    loading,
    error,
    changeDataSource,
    loadDemoData,
    changeModel,
    modifyModelParams,
    toggleFeatureSelection,
    changeTab,
    setEnterpriseStatus,
    setModalOpen,
    setExpertModeStatus,
    injectSimulation,
    clearSimulation,
    triggerAnalysis,
    updateTransactionsList
  } = useAudit();

  // Local state for CSV column mapper
  const [uploadedRaw, setUploadedRaw] = useState(null);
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

  // Initialize with demo data
  useEffect(() => {
    if (dataSource === 'demo') {
      loadDemoData();
    }
  }, [dataSource]);

  // Audio cursor hover bindings
  useEffect(() => {
    const handleMouseMove = (e) => {
      document.documentElement.style.setProperty('--mouse-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--mouse-y', `${e.clientY}px`);
    };
    
    const handleMouseOver = (e) => {
      const target = e.target;
      if (!target) return;
      
      const isClickable = 
        target.tagName === 'BUTTON' || 
        target.tagName === 'A' || 
        target.tagName === 'SELECT' || 
        target.tagName === 'INPUT' || 
        target.classList.contains('clickable') ||
        target.closest('.clickable') ||
        target.closest('.file-upload-container') ||
        target.closest('.recharts-sector') ||
        target.closest('.recharts-legend-item') ||
        target.closest('.chatbot-toggle') ||
        target.closest('.pricing-card');
        
      if (isClickable) {
        if (!document.documentElement.classList.contains('cursor-hover')) {
          playHoverBlip();
        }
        document.documentElement.classList.add('cursor-hover');
      } else {
        document.documentElement.classList.remove('cursor-hover');
      }
    };

    const handleGlobalClick = (e) => {
      const target = e.target;
      if (!target) return;

      const isClickable = 
        target.tagName === 'BUTTON' || 
        target.tagName === 'A' || 
        target.tagName === 'SELECT' || 
        target.tagName === 'INPUT' || 
        target.classList.contains('clickable') ||
        target.closest('.clickable') ||
        target.closest('.file-upload-container') ||
        target.closest('.recharts-sector') ||
        target.closest('.recharts-legend-item') ||
        target.closest('.chatbot-toggle') ||
        target.closest('.pricing-card');

      if (isClickable) {
        playClickSound();
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseover', handleMouseOver);
    window.addEventListener('click', handleGlobalClick);
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseover', handleMouseOver);
      window.removeEventListener('click', handleGlobalClick);
      document.documentElement.classList.remove('cursor-hover');
    };
  }, []);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await fetch(`${API_BASE}/api/upload-csv`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.status === 'success') {
        setUploadedRaw(data.data);
        setCsvColumns(data.columns);
        
        // Auto-guess column mappings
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
        alert('Failed to parse uploaded CSV.');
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
    
    updateTransactionsList(standardized);
    setShowMapper(false);
    triggerAnalysis();
  };

  const handleUpgradeSuccess = () => {
    setEnterpriseStatus(true);
    setModalOpen(false);
    changeModel('One-Class SVM');
    playSuccessSynth();
    setTimeout(() => {
      triggerAnalysis();
    }, 50);
  };

  // Interactive playground simulation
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
        <ParticleBackground />
        <div className="scanlines" />
        <div className="vignette" />

        {/* Custom GPU Cursor element */}
        <div className="custom-cursor-dot" />
        <div className="custom-cursor-ring" />

        {/* Sidebar settings panel */}
        <div className="sidebar">
          <div className="sidebar-logo">
            <Shield className="text-accent-cyan" size={24} style={{ filter: 'drop-shadow(0 0 5px var(--accent-cyan))' }} />
            <span>YOYO <span>ANOMALY DETECTION</span></span>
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
              DS Lab (Expert)
            </button>
          </div>
          
          {/* Data controls */}
          <div className="sidebar-title">📅 Ledger Feed</div>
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
            <div className="form-group">
              <input 
                type="file" 
                accept=".csv" 
                onChange={handleFileUpload} 
                style={{ display: 'none' }} 
                id="csv-file-input"
              />
              <label htmlFor="csv-file-input" className="file-upload-container" style={{ display: 'block' }}>
                <Database className="file-upload-icon" size={20} />
                <div style={{ fontSize: '0.78rem', fontWeight: 700 }}>Parse CSV Ledger</div>
              </label>
            </div>
          )}

          {/* Model selection */}
          <div className="sidebar-title">{isExpertMode ? "🤖 Outlier Estimator" : "🤖 Detection Engine"}</div>
          <div className="form-group">
            <select 
              className="form-select"
              value={selectedModel}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'One-Class SVM' && !isEnterprise) {
                  setModalOpen(true);
                } else {
                  changeModel(val);
                  setTimeout(() => triggerAnalysis(), 50);
                }
              }}
            >
              <option value="Ensemble">🛡️ Ensemble consensus</option>
              <option value="Isolation Forest">{isExpertMode ? "Isolation Forest" : "Smart AI Detector (IF)"}</option>
              <option value="Z-Score">{isExpertMode ? "Modified Z-Score" : "Deviation Analyzer (Z)"}</option>
              <option value="Local Outlier Factor">{isExpertMode ? "Local Outlier Factor" : "Pattern Matcher (LOF)"}</option>
              <option value="One-Class SVM">{isExpertMode ? "One-Class SVM" : "Boundary Guard (SVM)"} {!isEnterprise ? '🔒' : '(Unlocked)'}</option>
            </select>
          </div>
          
          {/* Model Sensitivity Hyperparameters */}
          <div className="sidebar-title">⚙️ Tuning Sensitivity</div>
          <div style={{ background: 'rgba(255,255,255,0.01)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border-glass)' }}>
            
            {selectedModel === 'Ensemble' && (
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                Running <b>IF + LOF + SVM + Z</b> voting. Flagged when at least 2 models identify outlier traits.
              </div>
            )}

            {selectedModel === 'Isolation Forest' && (
              <>
                <div className="form-group">
                  <label className="form-label">{isExpertMode ? `Contamination: ${modelParams.contamination}` : `Flag Density: ${Math.round(modelParams.contamination * 1000) / 10}%`}</label>
                  <input 
                    type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                    value={modelParams.contamination}
                    onChange={(e) => {
                      modifyModelParams({ contamination: parseFloat(e.target.value) });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">{isExpertMode ? `Estimators: ${modelParams.n_estimators}` : `Audit Depth: ${modelParams.n_estimators} Trees`}</label>
                  <input 
                    type="range" min="50" max="200" step="25" className="form-range"
                    value={modelParams.n_estimators}
                    onChange={(e) => modifyModelParams({ n_estimators: parseInt(e.target.value) })}
                  />
                </div>
              </>
            )}
            
            {selectedModel === 'Z-Score' && (
              <>
                <div className="form-group">
                  <label className="form-label">{isExpertMode ? `Threshold: ${modelParams.threshold}` : `Strictness Cutoff: ${modelParams.threshold}`}</label>
                  <input 
                    type="range" min="1.5" max="5.0" step="0.1" className="form-range"
                    value={modelParams.threshold}
                    onChange={(e) => modifyModelParams({ threshold: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                <div className="form-group">
                  <label className="form-label">{isExpertMode ? `Contamination: ${modelParams.contamination}` : `Flag Density: ${Math.round(modelParams.contamination * 1000) / 10}%`}</label>
                  <input 
                    type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                    value={modelParams.contamination}
                    onChange={(e) => modifyModelParams({ contamination: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group">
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
              <div className={`locked-container ${isEnterprise ? 'unlocked' : ''}`}>
                {!isEnterprise && <span className="locked-badge">Enterprise</span>}
                <div className="form-group">
                  <label className="form-label">{isExpertMode ? `Nu: ${modelParams.nu}` : `Nu Outlier Limit: ${Math.round(modelParams.nu * 1000) / 10}%`}</label>
                  <input 
                    type="range" min="0.005" max="0.10" step="0.005" className="form-range"
                    value={modelParams.nu}
                    onChange={(e) => modifyModelParams({ nu: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="form-group">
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
              </div>
            )}
          </div>

          {/* Feature Inputs checklist */}
          <div className="sidebar-title">📊 Audited Feature Space</div>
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
            style={{ width: '100%', marginTop: '16px', justifyContent: 'center' }}
            disabled={loading}
          >
            {loading ? <RefreshCw className="animate-spin" size={16} /> : <Activity size={16} />}
            <span>{loading ? 'Analyzing...' : 'Execute Audit'}</span>
          </button>

          {/* Sidebar subscription trigger */}
          {!isEnterprise ? (
            <button 
              className="btn-primary" 
              style={{ width: '100%', marginTop: '12px', background: 'linear-gradient(135deg, var(--warning-color) 0%, #ca8a04 100%)', color: '#000', boxShadow: '0 4px 14px rgba(234, 179, 8, 0.3)' }}
              onClick={() => setModalOpen(true)}
            >
              ⭐ Unlock Enterprise
            </button>
          ) : (
            <div style={{ textAlign: 'center', color: 'var(--normal-color)', background: 'rgba(16, 185, 129, 0.08)', padding: '10px', borderRadius: '8px', border: '1px solid rgba(16, 185, 129, 0.2)', fontSize: '0.82rem', fontWeight: 700, marginTop: '12px' }}>
              👑 Enterprise Guard Active
            </div>
          )}
        </div>

        {/* Main Content Pane */}
        <div className="main-content">
          <div className="app-header">
            <div className="glow-title">YOYO ANOMALY DETECTION</div>
            <div className="subtitle">AI Financial Intelligence & Decoupled Machine Learning Anomaly Detection Dashboard</div>
          </div>

          {/* Error notifications */}
          {error && (
            <div style={{ background: 'rgba(239, 68, 68, 0.12)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '16px', borderRadius: '12px', marginBottom: '24px', fontSize: '0.88rem' }}>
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
              <BarChart3 size={15} />
              <span>Executive Dashboard</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'inspector' ? 'active' : ''}`}
              onClick={() => changeTab('inspector')}
            >
              <Search size={15} />
              <span>Anomaly Inspector</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'lab' ? 'active' : ''}`}
              onClick={() => changeTab('lab')}
            >
              <Activity size={15} />
              <span>Diagnostics Laboratory</span>
            </button>
            <button 
              className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
              onClick={() => changeTab('reports')}
            >
              <Lightbulb size={15} />
              <span>Financial Intelligence</span>
            </button>
          </div>

          {/* Tab Views rendering */}
          {loading && analyzedData.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '300px', gap: '20px' }}>
              <RefreshCw className="animate-spin text-accent-cyan" size={40} style={{ color: 'var(--accent-cyan)' }} />
              <span style={{ color: 'var(--text-secondary)', fontWeight: 700 }}>Extracting feature coordinates...</span>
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
            </>
          )}
        </div>

        {/* AI Chatbot Floating Agent */}
        <YoyoChatbot />

        {/* Sub modal */}
        <SubscriptionModal 
          isOpen={isModalOpen} 
          onClose={() => setModalOpen(false)} 
          onUpgradeSuccess={handleUpgradeSuccess}
        />
      </div>
    </ErrorBoundary>
  );
}

export default App;
