import React from 'react';
import { X, Check } from 'lucide-react';

function SubscriptionModal({ isOpen, onClose, onUpgradeSuccess }) {
  if (!isOpen) return null;

  return (
    <div className="pricing-modal-overlay">
      <div className="pricing-modal-container">
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <button className="pricing-close-btn" onClick={onClose}>
          <X size={16} />
        </button>
        
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Upgrade Your Financial Auditing Suite
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '6px' }}>
            Choose a licensing tier to unlock advanced machine learning detectors, automatic integrations, and secure bank pipelines.
          </p>
        </div>

        <div className="pricing-grid">
          {/* Free Tier */}
          <div className="pricing-card">
            <span className="cyber-corner cyber-corner-tl" />
            <span className="cyber-corner cyber-corner-tr" />
            <span className="cyber-corner cyber-corner-bl" />
            <span className="cyber-corner cyber-corner-br" />
            <div className="pricing-title">Auditor Free</div>
            <div className="pricing-price">₹0<span>/month</span></div>
            <ul className="pricing-features-list">
              <li>Category Z-Score Analysis</li>
              <li>Basic Metric Indicators</li>
              <li className="unsupported">Isolation Forest Model</li>
              <li className="unsupported">Local Outlier Factor (LOF)</li>
              <li className="unsupported">One-Class SVM Model</li>
              <li className="unsupported">CSV Data Export</li>
            </ul>
            <button className="btn-secondary" style={{ width: '100%', fontSize: '0.82rem', marginTop: '16px' }} disabled>
              Current Plan
            </button>
          </div>

          {/* Pro Tier (Active) */}
          <div className="pricing-card premium-tier">
            <span className="cyber-corner cyber-corner-tl" />
            <span className="cyber-corner cyber-corner-tr" />
            <span className="cyber-corner cyber-corner-bl" />
            <span className="cyber-corner cyber-corner-br" />
            <div className="pricing-title" style={{ color: 'var(--accent-cyan)' }}>Auditor Pro</div>
            <div className="pricing-price">₹3,999<span>/month</span></div>
            <ul className="pricing-features-list">
              <li>Category Z-Score Analysis</li>
              <li>Isolation Forest Model</li>
              <li>Local Outlier Factor (LOF)</li>
              <li>Detailed Explainability Engine</li>
              <li>CSV Report Exporting</li>
              <li className="unsupported">One-Class SVM Model</li>
            </ul>
            <button className="btn-secondary" style={{ width: '100%', fontSize: '0.82rem', marginTop: '16px', borderColor: 'var(--border-glass-glow)' }} disabled>
              Active Trial
            </button>
          </div>

          {/* Enterprise Tier */}
          <div className="pricing-card" style={{ borderColor: 'rgba(234, 179, 8, 0.25)' }}>
            <span className="cyber-corner cyber-corner-tl" />
            <span className="cyber-corner cyber-corner-tr" />
            <span className="cyber-corner cyber-corner-bl" />
            <span className="cyber-corner cyber-corner-br" />
            <div className="pricing-title" style={{ color: 'var(--warning-color)' }}>Enterprise Suite</div>
            <div className="pricing-price">₹24,999<span>/month</span></div>
            <ul className="pricing-features-list">
              <li>All Pro Tier Features</li>
              <li>One-Class SVM Model</li>
              <li>Automated Bank Feed APIs</li>
              <li>Real-time SMS/Email Alerts</li>
              <li>Multi-User Organization Access</li>
              <li>24/7 Security Advisor support</li>
            </ul>
            <button 
              className="btn-primary" 
              style={{ width: '100%', fontSize: '0.82rem', marginTop: '16px', background: 'linear-gradient(135deg, var(--warning-color) 0%, #ca8a04 100%)', color: '#000', boxShadow: '0 4px 14px rgba(234, 179, 8, 0.3)' }}
              onClick={onUpgradeSuccess}
            >
              Unlock Enterprise
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default SubscriptionModal;
