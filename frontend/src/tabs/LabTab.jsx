import React, { useMemo } from 'react';
import { 
  ResponsiveContainer, 
  ScatterChart, Scatter, 
  BarChart, Bar, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend 
} from 'recharts';
import { Info, Cpu, Network, BarChart3, Clock } from 'lucide-react';

function LabTab({ data, pcaData, featuresUsed, featureShift, isExpertMode, comparisonMetrics, compareLoading }) {
  
  // Format PCA Data for Recharts scatter plot
  const { pcaNormal, pcaAnom } = useMemo(() => {
    if (!pcaData || pcaData.length === 0 || pcaData.length !== data.length) {
      return { pcaNormal: [], pcaAnom: [] };
    }
    
    const normal = [];
    const anomalies = [];
    
    pcaData.forEach((coord, idx) => {
      const txn = data[idx];
      if (txn) {
        const point = {
          x: coord.pc1,
          y: coord.pc2,
          Transaction_ID: txn.Transaction_ID,
          Category: txn.Category,
          Amount: txn.Amount,
          Description: txn.Description,
          Anomaly: txn.Anomaly
        };
        if (txn.Anomaly === 'Anomaly') {
          anomalies.push(point);
        } else {
          normal.push(point);
        }
      }
    });
    
    return { pcaNormal: normal, pcaAnom: anomalies };
  }, [pcaData, data]);

  const CustomPcaTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const info = payload[0].payload;
      return (
        <div style={{ backgroundColor: 'rgba(5, 7, 12, 0.95)', border: '1px solid rgba(0, 242, 254, 0.15)', padding: '12px', borderRadius: '8px', fontSize: '0.8rem' }}>
          <div style={{ fontWeight: 'bold', color: info.Anomaly === 'Anomaly' ? 'var(--anomaly-color)' : 'var(--normal-color)', marginBottom: '4px' }}>
            {info.Transaction_ID}
          </div>
          <div>Merchant: {info.Description}</div>
          <div>Category: {info.Category}</div>
          <div>Amount: ₹{info.Amount.toLocaleString()}</div>
          <div>PC1: {info.x.toFixed(3)}</div>
          <div>PC2: {info.y.toFixed(3)}</div>
        </div>
      );
    }
    return null;
  };

  return (
    <div>
      {/* Informational Header */}
      <div className="glass-card" style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px', background: 'rgba(0, 242, 254, 0.03)', borderColor: 'rgba(0, 242, 254, 0.15)' }}>
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <Info className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} size={20} />
        <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          {isExpertMode 
            ? "MODEL LABORATORY: Audit and compare outlier mathematical metrics. Inspect decision tree partitions (Isolation Forest), density clusters (LOF), high-dimensional support vector margins, and standard deviations." 
            : "AI DIAGNOSTICS: Compare standard AI models, see which features stand out, and view a visual clusters map separating normal purchases from anomalies."
          }
        </span>
      </div>

      {/* Main Grid: Model Comparison on Left, PCA Cluster on Right */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        
        {/* Model Comparison Panel */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BarChart3 size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
            MODEL EVALUATION MATRIX
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '16px', lineHeight: 1.4 }}>
            Evaluates accuracy parameters against the ledger ground-truth (`Is_Anomaly` column).
          </p>

          {compareLoading ? (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: '200px', color: 'var(--text-muted)' }}>
              Benchmarking models...
            </div>
          ) : !comparisonMetrics || comparisonMetrics.length === 0 ? (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: '200px', color: 'var(--text-muted)' }}>
              No comparison metrics generated. Execute Audit to compile statistics.
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Comparison table */}
              <div className="table-container">
                <table className="premium-table" style={{ fontSize: '0.8rem' }}>
                  <thead>
                    <tr>
                      <th>Algorithm</th>
                      <th>Precision</th>
                      <th>Recall</th>
                      <th>F1-Score</th>
                      <th>Speed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonMetrics.map(metric => (
                      <tr key={metric.model}>
                        <td style={{ fontWeight: 700, color: metric.model === 'Ensemble' ? 'var(--accent-cyan)' : '#ffffff' }}>
                          {metric.model}
                        </td>
                        <td>{(metric.precision * 100).toFixed(1)}%</td>
                        <td>{(metric.recall * 100).toFixed(1)}%</td>
                        <td style={{ color: 'var(--normal-color)', fontWeight: 700 }}>
                          {metric.f1_score.toFixed(3)}
                        </td>
                        <td style={{ color: 'var(--text-muted)' }}>
                          {metric.runtime_ms.toFixed(1)} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* F1-Score Chart */}
              <div style={{ width: '100%', height: 160, background: 'rgba(0,0,0,0.1)', padding: '10px', borderRadius: '8px' }}>
                <ResponsiveContainer>
                  <BarChart data={comparisonMetrics} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                    <XAxis dataKey="model" stroke="var(--text-muted)" style={{ fontSize: '0.62rem' }} />
                    <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.62rem' }} domain={[0, 1.0]} />
                    <Tooltip formatter={(val) => val.toFixed(3)} />
                    <Bar dataKey="f1_score" fill="rgba(0, 242, 254, 0.75)" name="F1 Score" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* 2D PCA Dimensionality Projection */}
        <div className="glass-card">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Network size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
            2D DIMENSIONALITY SPACE (PCA)
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '16px', lineHeight: 1.4 }}>
            Reduces high-dimensional feature vectors into 2 major Principal Components.
          </p>

          {pcaData.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '280px', color: 'var(--text-muted)' }}>
              Select at least 2 feature columns in features side panel to compute PCA mapping.
            </div>
          ) : (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                  <XAxis type="number" dataKey="x" name="PC1" stroke="var(--text-muted)" style={{ fontSize: '0.68rem' }} />
                  <YAxis type="number" dataKey="y" name="PC2" stroke="var(--text-muted)" style={{ fontSize: '0.68rem' }} />
                  <Tooltip content={<CustomPcaTooltip />} />
                  <Legend verticalAlign="top" height={36} iconType="circle" />
                  <Scatter name="Normal COMM" data={pcaNormal} fill="rgba(16, 185, 129, 0.45)" shape="circle" />
                  <Scatter name="Outliers" data={pcaAnom} fill="var(--anomaly-color)" shape="wye" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Diverging Feature Shift Bar Chart */}
      <div className="glass-card">
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <h3 style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Cpu size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
          FEATURE DRIFT ANALYSIS (GLOBAL SHAP SENSITIVITY)
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '20px', lineHeight: 1.4 }}>
          Measures the difference of scaled feature averages (Anomaly Mean - Normal Mean). Positive shifts indicate characteristics heavily loaded inside anomaly records.
        </p>
        
        {featureShift.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '200px', color: 'var(--text-muted)' }}>
            No shift metrics calculated. Execute an audit to evaluate feature shifts.
          </div>
        ) : (
          <div style={{ width: '100%', height: 240 }}>
            <ResponsiveContainer>
              <BarChart data={featureShift} layout="vertical" margin={{ top: 5, right: 20, left: 30, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis type="number" stroke="var(--text-muted)" style={{ fontSize: '0.65rem' }} />
                <YAxis dataKey="feature" type="category" stroke="var(--text-secondary)" style={{ fontSize: '0.65rem', fontWeight: 600 }} width={140} />
                <Tooltip formatter={(val) => val.toFixed(3)} />
                <Bar 
                  dataKey="shift" 
                  fill="rgba(0, 242, 254, 0.75)"
                  opacity={0.8}
                >
                  {featureShift.map((entry, index) => (
                    <Cell key={index} fill={entry.shift > 0 ? 'var(--anomaly-color)' : 'var(--accent-blue)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

export default LabTab;
