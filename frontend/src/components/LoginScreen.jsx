import React, { useState } from 'react';
import { Shield, Lock, User, Mail, Activity } from 'lucide-react';
import { useAudit } from '../hooks/useAudit';

function LoginScreen() {
  const { handleLogin, handleRegister, authLoading, authError } = useAudit();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Auditor');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isRegister) {
      await handleRegister({ username, email, password, role });
    } else {
      await handleLogin({ username, password });
    }
  };

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      width: '100vw',
      backgroundColor: '#09090b',
      padding: '24px'
    }}>
      <div style={{
        width: '100%',
        maxWidth: '400px',
        backgroundColor: '#18181b',
        border: '1px solid #27272a',
        borderRadius: '8px',
        padding: '36px 32px',
        boxShadow: '0 4px 20px rgba(0,0,0,0.5)'
      }}>
        {/* Logo */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          marginBottom: '28px'
        }}>
          <Shield size={28} style={{ color: '#6366f1' }} />
          <span style={{
            fontSize: '1.25rem',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: '#f4f4f5'
          }}>
            ExpenseGuardian <span style={{ color: '#6366f1' }}>AI</span>
          </span>
        </div>

        <h3 style={{
          fontSize: '1.1rem',
          fontWeight: 600,
          color: '#f4f4f5',
          marginBottom: '6px',
          textAlign: 'center'
        }}>
          {isRegister ? 'Create your audit account' : 'Log in to the dashboard'}
        </h3>
        <p style={{
          fontSize: '0.85rem',
          color: '#a1a1aa',
          textAlign: 'center',
          marginBottom: '24px'
        }}>
          {isRegister ? 'Access advanced financial anomaly detection' : 'Enter credentials to start auditing ledger feeds'}
        </p>

        {authError && (
          <div style={{
            backgroundColor: 'rgba(244, 63, 94, 0.1)',
            border: '1px solid rgba(244, 63, 94, 0.2)',
            color: '#f43f5e',
            borderRadius: '6px',
            padding: '10px 12px',
            fontSize: '0.8rem',
            marginBottom: '16px',
            textAlign: 'center'
          }}>
            {authError}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label className="form-label">Username</label>
            <div style={{ position: 'relative' }}>
              <User size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#52525b' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: '38px' }}
                placeholder="e.g. auditor"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
              />
            </div>
          </div>

          {isRegister && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label className="form-label">Email Address</label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#52525b' }} />
                  <input
                    type="email"
                    className="form-input"
                    style={{ paddingLeft: '38px' }}
                    placeholder="e.g. auditor@corporate.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label className="form-label">Default Role</label>
                <select
                  className="form-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="Auditor">Auditor (View & Inspect)</option>
                  <option value="Manager">Manager (Approve & Resolve)</option>
                  <option value="Admin">Admin (Full System Access)</option>
                </select>
              </div>
            </>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#52525b' }} />
              <input
                type="password"
                className="form-input"
                style={{ paddingLeft: '38px' }}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary"
            style={{
              width: '100%',
              justifyContent: 'center',
              padding: '10px 0',
              marginTop: '8px',
              backgroundColor: '#6366f1',
              color: 'white'
            }}
            disabled={authLoading}
          >
            {authLoading ? (
              <span>Authenticating...</span>
            ) : (
              <span>{isRegister ? 'Register' : 'Log In'}</span>
            )}
          </button>
        </form>

        <div style={{
          marginTop: '20px',
          textAlign: 'center',
          fontSize: '0.82rem',
          color: '#a1a1aa'
        }}>
          {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            type="button"
            style={{
              background: 'none',
              border: 'none',
              color: '#6366f1',
              fontWeight: 600,
              cursor: 'pointer'
            }}
            onClick={() => {
              setIsRegister(!isRegister);
              setAuthError(null);
            }}
          >
            {isRegister ? 'Log in here' : 'Register here'}
          </button>
        </div>

        {/* Credentials Tip */}
        <div style={{
          marginTop: '24px',
          padding: '12px',
          border: '1px solid #27272a',
          borderRadius: '6px',
          backgroundColor: '#09090b',
          fontSize: '0.78rem',
          color: '#a1a1aa',
          lineHeight: '1.4'
        }}>
          💡 <b>Auditor Presets Seeded:</b>
          <div style={{ marginTop: '4px' }}>
            • Admin: <code>admin</code> / <code>admin123</code><br />
            • Manager: <code>manager</code> / <code>manager123</code><br />
            • Auditor: <code>auditor</code> / <code>auditor123</code>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginScreen;
