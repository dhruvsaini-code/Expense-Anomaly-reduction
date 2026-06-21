import React from 'react';
import { AlertOctagon, RefreshCw } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an uncaught rendering error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          backgroundColor: '#000000',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          color: '#ffffff',
          fontFamily: 'system-ui, sans-serif'
        }}>
          <div className="glass-card anomaly-border" style={{
            maxWidth: '550px',
            width: '100%',
            padding: '36px',
            textAlign: 'center',
            background: 'rgba(5, 7, 12, 0.9)',
            border: '1px solid rgba(255, 59, 105, 0.25)',
            boxShadow: '0 20px 50px rgba(255, 59, 105, 0.1)',
            borderRadius: '16px',
            position: 'relative'
          }}>
            <span className="cyber-corner cyber-corner-tl" style={{ borderColor: 'var(--anomaly-color)' }} />
            <span className="cyber-corner cyber-corner-tr" style={{ borderColor: 'var(--anomaly-color)' }} />
            <span className="cyber-corner cyber-corner-bl" style={{ borderColor: 'var(--anomaly-color)' }} />
            <span className="cyber-corner cyber-corner-br" style={{ borderColor: 'var(--anomaly-color)' }} />
            
            <AlertOctagon size={48} style={{ color: 'var(--anomaly-color)', marginBottom: '20px' }} />
            
            <h3 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '12px', letterSpacing: '-0.02em', color: '#ffffff', fontFamily: 'Orbitron, sans-serif' }}>
              SYSTEM DIAGNOSTIC EXCEPTION
            </h3>
            
            <p style={{ color: '#94a3b8', fontSize: '0.9rem', lineHeight: '1.6', marginBottom: '24px' }}>
              An unexpected exception occurred inside the client dashboard rendering process. The execution state was halted to protect memory leakages.
            </p>
            
            {this.state.error && (
              <div style={{
                backgroundColor: 'rgba(255,59,105,0.06)',
                border: '1px solid rgba(255,59,105,0.15)',
                padding: '12px 16px',
                borderRadius: '8px',
                fontSize: '0.8rem',
                color: '#fca5a5',
                fontFamily: 'monospace',
                textAlign: 'left',
                overflowX: 'auto',
                marginBottom: '28px',
                maxHeight: '120px'
              }}>
                {this.state.error.toString()}
              </div>
            )}
            
            <button
              onClick={this.handleReset}
              className="btn-primary"
              style={{
                background: 'linear-gradient(135deg, var(--anomaly-color) 0%, #ff6b8b 100%)',
                color: '#ffffff',
                boxShadow: '0 4px 14px rgba(255, 59, 105, 0.35)',
                margin: '0 auto',
                display: 'inline-flex',
                gap: '8px'
              }}
            >
              <RefreshCw size={16} />
              <span>Restore Core Engine</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
