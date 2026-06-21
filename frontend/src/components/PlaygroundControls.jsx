import React from 'react';
import { Activity, ShieldAlert, RotateCcw } from 'lucide-react';

function PlaygroundControls({ onInjectSpike, onInjectBurst, onReset, hasInjected }) {
  return (
    <div className="glass-card" style={{ borderColor: 'rgba(0, 242, 254, 0.15)', background: 'rgba(0, 242, 254, 0.01)' }}>
      <span className="cyber-corner cyber-corner-tl" />
      <span className="cyber-corner cyber-corner-tr" />
      <span className="cyber-corner cyber-corner-bl" />
      <span className="cyber-corner cyber-corner-br" />
      <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
        <Activity size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} /> 🧪 Simulation & What-If Playground
      </h3>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginBottom: '18px', lineHeight: 1.4 }}>
        Interact directly with the system. Click below to inject mock anomalies into your active ledger and observe how the machine learning classifiers partition and flag them instantly.
      </p>
      
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
        <button className="btn-secondary" style={{ fontSize: '0.8rem', padding: '8px 16px' }} onClick={onInjectSpike}>
          💥 Inject Food Spike (₹125,000)
        </button>
        <button className="btn-secondary" style={{ fontSize: '0.8rem', padding: '8px 16px' }} onClick={onInjectBurst}>
          <ShieldAlert size={14} className="text-anomaly-color" style={{ color: 'var(--anomaly-color)' }} /> Inject Card Cloning Burst
        </button>
        {hasInjected && (
          <button className="btn-primary" style={{ fontSize: '0.8rem', padding: '8px 16px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#f87171', boxShadow: 'none' }} onClick={onReset}>
            <RotateCcw size={14} /> Clear Simulation Data
          </button>
        )}
      </div>
    </div>
  );
}

export default PlaygroundControls;
