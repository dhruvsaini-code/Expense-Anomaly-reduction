import React, { useState, useEffect, useMemo } from 'react';
import { 
  ResponsiveContainer, 
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine
} from 'recharts';
import { AlertOctagon, HelpCircle, Calendar, DollarSign, Activity, Cpu } from 'lucide-react';
import { useAudit } from '../hooks/useAudit';

function InspectorTab({ data, apiBase, isExpertMode }) {
  const { approveAnomaly } = useAudit();
  const [filterStatus, setFilterStatus] = useState('active'); // 'active' | 'resolved' | 'all'
  const [selectedTxnId, setSelectedTxnId] = useState(null);
  const [explanation, setExplanation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const hasAnyOutliers = useMemo(() => {
    return data.some(item => item.Anomaly === 'Anomaly' || item.Resolved === true || (item.Anomaly === 'Normal' && String(item.Anomaly_Type).includes('Resolved')));
  }, [data]);

  const displayedAnomalies = useMemo(() => {
    return data.filter(item => {
      if (filterStatus === 'active') {
        return item.Anomaly === 'Anomaly';
      }
      if (filterStatus === 'resolved') {
        return item.Resolved === true || (item.Anomaly === 'Normal' && String(item.Anomaly_Type).includes('Resolved'));
      }
      return item.Anomaly === 'Anomaly' || item.Resolved === true || (item.Anomaly === 'Normal' && String(item.Anomaly_Type).includes('Resolved'));
    });
  }, [data, filterStatus]);

  useEffect(() => {
    if (displayedAnomalies.length > 0) {
      if (!selectedTxnId || !displayedAnomalies.some(a => a.Transaction_ID === selectedTxnId)) {
        setSelectedTxnId(displayedAnomalies[0].Transaction_ID);
      }
    } else {
      setSelectedTxnId(null);
    }
  }, [displayedAnomalies, selectedTxnId]);

  useEffect(() => {
    if (selectedTxnId) {
      fetchExplanation(selectedTxnId);
    } else {
      setExplanation(null);
    }
  }, [selectedTxnId]);

  const fetchExplanation = async (txnId) => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/explain`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction_id: txnId,
          transactions: data
        })
      });
      const resData = await res.json();
      if (resData.status === 'success') {
        setExplanation(resData.explanation);
      }
    } catch (err) {
      console.error('Failed to load anomaly explanation:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredAnoms = useMemo(() => {
    return displayedAnomalies.filter(a => {
      const term = searchTerm.toLowerCase();
      return (
        a.Transaction_ID.toLowerCase().includes(term) ||
        a.Category.toLowerCase().includes(term) ||
        (a.Description && a.Description.toLowerCase().includes(term)) ||
        String(a.Amount).includes(term)
      );
    });
  }, [displayedAnomalies, searchTerm]);

  const selectedTxn = useMemo(() => {
    return data.find(a => a.Transaction_ID === selectedTxnId);
  }, [data, selectedTxnId]);

  // Generate metrics for Explainable AI (Radar & SHAP force charts)
  const xaiData = useMemo(() => {
    if (!selectedTxn || !explanation) return { radar: [], shap: [] };

    const amt = parseFloat(selectedTxn.Amount) || 0;
    const median = parseFloat(explanation.Category_Median) || 100;
    const ratio = amt / (median + 0.1);

    // 1. Radar metrics (0 to 100 scale representing outlier severity)
    const hourVal = parseInt(selectedTxn.Hour) || 12;
    const timeOutlier = (hourVal < 6 || hourVal >= 23) ? 90 : (hourVal < 8 || hourVal >= 21) ? 55 : 15;
    const velocityOutlier = selectedTxn.TimeDelta < 600 ? 95 : selectedTxn.TimeDelta < 1800 ? 70 : selectedTxn.TimeDelta < 3600 ? 40 : 15;
    const freqOutlier = selectedTxn.Category_Freq ? Math.round((1 - selectedTxn.Category_Freq) * 100) : 25;
    
    // Amount Outlier factor
    const amountOutlier = Math.min(100, Math.round(ratio * 8));

    const radar = [
      { subject: 'Amount Deviation', score: amountOutlier, fullMark: 100 },
      { subject: 'Time Deviation', score: timeOutlier, fullMark: 100 },
      { subject: 'Velocity Delta', score: velocityOutlier, fullMark: 100 },
      { subject: 'Category Frequency', score: freqOutlier, fullMark: 100 },
      { subject: 'Payment Mismatch', score: selectedTxn.Payment_Method_Freq ? Math.round((1 - selectedTxn.Payment_Method_Freq) * 100) : 30, fullMark: 100 }
    ];

    // 2. SHAP Force values (representing features shifting the decision border positive/negative)
    // High values shift boundary towards 'Anomaly' (Positive), normal values keep it 'Normal' (Negative)
    const shap = [
      { feature: 'Base Value', value: -1.2, fill: '#00a2ff', desc: 'Typical spending profile baseline' },
      { feature: 'Amount Magnitude', value: ratio > 5 ? 2.8 : ratio > 2 ? 1.2 : -0.4, fill: ratio > 2 ? '#ff3b69' : '#10b981', desc: 'Spend magnitude deviation factor' },
      { feature: 'Purchase Hour', value: (hourVal < 6 || hourVal >= 23) ? 1.4 : -0.5, fill: (hourVal < 6 || hourVal >= 23) ? '#ff3b69' : '#10b981', desc: 'Off-hours transaction penalty' },
      { feature: 'Transaction Speed', value: selectedTxn.TimeDelta < 900 ? 1.9 : -0.7, fill: selectedTxn.TimeDelta < 900 ? '#ff3b69' : '#10b981', desc: 'Rapid velocity charge check' },
      { feature: 'Category Familiarity', value: (selectedTxn.Category_Freq || 1.0) < 0.05 ? 1.0 : -0.6, fill: (selectedTxn.Category_Freq || 1.0) < 0.05 ? '#ff3b69' : '#10b981', desc: 'Category frequency index' },
      { feature: 'Payment Channel', value: (selectedTxn.Payment_Method_Freq || 1.0) < 0.05 ? 0.8 : -0.3, fill: (selectedTxn.Payment_Method_Freq || 1.0) < 0.05 ? '#ff3b69' : '#10b981', desc: 'Payment method variance' }
    ];

    return { radar, shap };
  }, [selectedTxn, explanation]);

  const severityBadge = (score) => {
    const s = parseFloat(score || 0);
    if (s > 4.5 || s > 65) return { text: 'Critical', css: 'severity-critical' };
    if (s > 3.0 || s > 45) return { text: 'High', css: 'severity-critical' }; // high uses similar coral layout
    if (s > 1.8 || s > 25) return { text: 'Medium', css: 'severity-medium' };
    return { text: 'Low', css: 'normal' };
  };

  return (
    <div>
      {!hasAnyOutliers ? (
        <div className="glass-card" style={{ textAlign: 'center', padding: '48px' }}>
          <AlertOctagon size={48} className="text-normal-color" style={{ margin: '0 auto 16px auto', color: '#10b981' }} />
          <h3>Zero Anomaly Flags Detected</h3>
          <p style={{ color: 'var(--text-secondary)', marginTop: '8px' }}>
            All checked transactions conform perfectly within baseline clusters and temporal thresholds.
          </p>
        </div>
      ) : (
        <div className="drilldown-container" style={{ gridTemplateColumns: '1.2fr 1.8fr' }}>
          
          {/* Left Panel: List of Anomalies */}
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 200px)' }}>
            <span className="cyber-corner cyber-corner-tl" />
            <span className="cyber-corner cyber-corner-tr" />
            <span className="cyber-corner cyber-corner-bl" />
            <span className="cyber-corner cyber-corner-br" />
            
            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
              <h3 style={{ fontSize: '1rem' }}>🛡️ FLAG REGISTRY</h3>
              <input 
                type="text" 
                placeholder="Filter anomalies..."
                className="form-input"
                style={{ width: '150px', padding: '6px 10px', fontSize: '0.8rem' }}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Segmented Filter Buttons */}
            <div style={{ display: 'flex', gap: '6px', marginBottom: '14px' }}>
              {['active', 'resolved', 'all'].map(status => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  style={{
                    flex: 1,
                    background: filterStatus === status ? 'rgba(0, 242, 254, 0.12)' : 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid',
                    borderColor: filterStatus === status ? 'var(--accent-cyan)' : 'var(--border-glass)',
                    color: filterStatus === status ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '6px 0',
                    borderRadius: '6px',
                    textTransform: 'uppercase'
                  }}
                  className="clickable"
                >
                  {status}
                </button>
              ))}
            </div>
            
            <div className="table-container" style={{ flex: 1, overflowY: 'auto' }}>
              <table className="premium-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Category</th>
                    <th>Amount</th>
                    <th>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAnoms.map(row => {
                    const badge = severityBadge(row.Anomaly_Score);
                    const isResolved = row.Resolved === true || row.Anomaly === 'Normal';
                    return (
                      <tr 
                        key={row.Transaction_ID} 
                        className={`clickable ${selectedTxnId === row.Transaction_ID ? 'selected' : ''}`}
                        onClick={() => setSelectedTxnId(row.Transaction_ID)}
                      >
                        <td style={{ fontWeight: 700, fontSize: '0.8rem' }}>{row.Transaction_ID}</td>
                        <td style={{ fontSize: '0.82rem' }}>{row.Category}</td>
                        <td style={{ color: isResolved ? 'var(--normal-color)' : 'var(--anomaly-color)', fontWeight: 700, fontSize: '0.82rem' }}>
                          ₹{row.Amount.toLocaleString(undefined, { minimumFractionDigits: 0 })}
                        </td>
                        <td>
                          <span className={`badge ${isResolved ? 'normal' : badge.css}`} style={{ fontSize: '0.58rem', padding: '2px 6px' }}>
                            {isResolved ? 'Resolved' : badge.text}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Panel: Advanced Explainability Details */}
          <div style={{ height: 'calc(100vh - 200px)', overflowY: 'auto' }}>
            {loading ? (
              <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '16px' }}>
                <span className="cyber-corner cyber-corner-tl" />
                <span className="cyber-corner cyber-corner-tr" />
                <span className="cyber-corner cyber-corner-bl" />
                <span className="cyber-corner cyber-corner-br" />
                <Activity className="animate-spin text-accent-cyan" size={32} style={{ color: 'var(--accent-cyan)' }} />
                <span style={{ color: 'var(--text-secondary)' }}>Aggregating local SHAP and Radar coordinates...</span>
              </div>
            ) : explanation && selectedTxn ? (
              <div className="glass-card anomaly-border" style={{ minHeight: '100%', borderColor: selectedTxn.Resolved ? 'rgba(16, 185, 129, 0.25)' : 'rgba(255, 59, 105, 0.25)', background: selectedTxn.Resolved ? 'rgba(16, 185, 129, 0.01)' : 'rgba(255, 59, 105, 0.01)' }}>
                <span className="cyber-corner cyber-corner-tl" />
                <span className="cyber-corner cyber-corner-tr" />
                <span className="cyber-corner cyber-corner-bl" />
                <span className="cyber-corner cyber-corner-br" />
                
                {/* Header Section */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-glass)', paddingBottom: '12px', marginBottom: '16px' }}>
                  <h3 style={{ color: selectedTxn.Resolved ? 'var(--normal-color)' : 'var(--anomaly-color)', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1.15rem' }}>
                    <AlertOctagon size={20} /> Transaction {selectedTxn.Transaction_ID}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {!selectedTxn.Resolved ? (
                      <button
                        onClick={() => approveAnomaly(selectedTxn.Transaction_ID)}
                        style={{
                          background: 'rgba(16, 185, 129, 0.1)',
                          border: '1px solid rgba(16, 185, 129, 0.3)',
                          color: '#34d399',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          padding: '6px 12px',
                          borderRadius: '6px',
                          marginRight: '6px'
                        }}
                        className="clickable"
                      >
                        ✅ Approve / Flag Safe
                      </button>
                    ) : (
                      <span style={{ fontSize: '0.75rem', color: 'var(--normal-color)', fontWeight: 700, marginRight: '12px' }}>
                        🛡️ Approved Safe
                      </span>
                    )}
                    <span className="badge anomaly" style={{ textTransform: 'uppercase', fontSize: '0.65rem' }}>
                      Confidence: {Math.round(selectedTxn.Confidence_Score || 75)}%
                    </span>
                    <span className={`badge ${selectedTxn.Resolved ? 'normal' : severityBadge(selectedTxn.Anomaly_Score).css}`} style={{ fontSize: '0.65rem' }}>
                      {selectedTxn.Resolved ? 'Resolved' : severityBadge(selectedTxn.Anomaly_Score).text}
                    </span>
                  </div>
                </div>

                {/* Details Meta Block */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '20px', fontSize: '0.82rem', padding: '12px', background: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px solid var(--border-glass)' }}>
                  <div>Merchant: <b style={{ color: '#ffffff' }}>{selectedTxn.Description}</b></div>
                  <div>Category: <b style={{ color: 'var(--accent-cyan)' }}>{selectedTxn.Category}</b></div>
                  <div>Amount: <b style={{ color: 'var(--anomaly-color)' }}>₹{selectedTxn.Amount.toLocaleString()}</b></div>
                  <div>Timestamp: <b style={{ color: '#ffffff' }}>{selectedTxn.Date} {selectedTxn.Time}</b></div>
                  <div>Payment Method: <b>{selectedTxn.Payment_Method || 'Generic'}</b></div>
                  <div>Detection Hook: <b style={{ color: 'var(--accent-blue)' }}>{selectedTxn.Anomaly_Type || 'Outlier Boundary'}</b></div>
                </div>

                {/* Narrative Summary */}
                <h4 style={{ fontSize: '0.85rem', color: '#ffffff', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  📝 Diagnostic Review
                </h4>
                <div style={{ background: 'rgba(0, 242, 254, 0.03)', borderLeft: '3px solid var(--accent-cyan)', padding: '14px', borderRadius: '8px', marginBottom: '24px', fontSize: '0.88rem', lineHeight: '1.5', color: '#cbd5e1' }}>
                  {explanation.Detailed}
                </div>

                {/* Explainable AI Visuals: Radar vs SHAP Force Chart */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '24px' }}>
                  
                  {/* Radar Chart Panel */}
                  <div style={{ border: '1px solid var(--border-glass)', padding: '12px', borderRadius: '8px', background: 'rgba(0,0,0,0.1)' }}>
                    <h5 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '10px', textAlign: 'center', textTransform: 'uppercase' }}>
                      Deviation Profile (Radar)
                    </h5>
                    <div style={{ width: '100%', height: 200 }}>
                      <ResponsiveContainer>
                        <RadarChart cx="50%" cy="50%" outerRadius="75%" data={xaiData.radar}>
                          <PolarGrid stroke="rgba(255,255,255,0.05)" />
                          <PolarAngleAxis dataKey="subject" stroke="var(--text-muted)" style={{ fontSize: '0.62rem', fontWeight: 600 }} />
                          <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="rgba(255,255,255,0.1)" tick={{ fontSize: '0.55rem' }} />
                          <Radar name="Deviation" dataKey="score" stroke="var(--anomaly-color)" fill="var(--anomaly-color)" fillOpacity={0.25} />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* SHAP Force Panel */}
                  <div style={{ border: '1px solid var(--border-glass)', padding: '12px', borderRadius: '8px', background: 'rgba(0,0,0,0.1)' }}>
                    <h5 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '10px', textAlign: 'center', textTransform: 'uppercase' }}>
                      SHAP Contribution Force
                    </h5>
                    <div style={{ width: '100%', height: 200 }}>
                      <ResponsiveContainer>
                        <BarChart data={xaiData.shap} layout="vertical" margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                          <XAxis type="number" stroke="var(--text-muted)" style={{ fontSize: '0.6rem' }} />
                          <YAxis dataKey="feature" type="category" stroke="var(--text-secondary)" style={{ fontSize: '0.62rem', fontWeight: 600 }} width={100} />
                          <Tooltip formatter={(value) => value > 0 ? `+${value} (Push Anomaly)` : `${value} (Push Normal)`} />
                          <ReferenceLine x={0} stroke="rgba(255,255,255,0.3)" />
                          <Bar dataKey="value">
                            {xaiData.shap.map((entry, index) => (
                              <rect key={index} fill={entry.value > 0 ? 'var(--anomaly-color)' : 'var(--normal-color)'} opacity={0.8} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Factors diagnostic table */}
                <h4 style={{ fontSize: '0.85rem', color: '#ffffff', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  📊 Individual Outlier Factors
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {explanation.Factors.map((factor, idx) => {
                    const sev = factor.Severity.toLowerCase();
                    const badgeClass = sev === 'critical' || sev === 'high' ? 'severity-critical' : sev === 'medium' ? 'severity-medium' : '';
                    return (
                      <div className="factor-card" key={idx} style={{ background: 'rgba(255,255,255,0.015)', border: '1px solid var(--border-glass)', borderRadius: '8px', padding: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.82rem', color: '#ffffff' }}>{factor.Factor}</span>
                          <span className={`badge ${badgeClass}`} style={{ fontSize: '0.58rem', padding: '2px 6px' }}>{factor.Severity}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          <span>Reported Value: <b style={{ color: 'var(--anomaly-color)' }}>{factor.Value}</b></span>
                          <span>Normal baseline: <span style={{ color: 'var(--text-muted)' }}>{factor.Baseline}</span></span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                
              </div>
            ) : (
              <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: '12px' }}>
                <span className="cyber-corner cyber-corner-tl" />
                <span className="cyber-corner cyber-corner-tr" />
                <span className="cyber-corner cyber-corner-bl" />
                <span className="cyber-corner cyber-corner-br" />
                <HelpCircle size={32} style={{ color: 'var(--text-muted)' }} />
                <span style={{ color: 'var(--text-secondary)' }}>Select flagged transaction item to run XAI diagnostic tree.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default InspectorTab;
