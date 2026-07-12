import React, { useEffect } from 'react';
import { Shield, Users, Activity, Sliders, RefreshCw } from 'lucide-react';
import { useAudit } from '../hooks/useAudit';

function AdminTab() {
  const {
    role,
    user,
    usersList,
    activityLogs,
    selectedModel,
    modelParams,
    modifyModelParams,
    getPlatformUsers,
    updateUserRole,
    getActivityLogsList
  } = useAudit();

  useEffect(() => {
    getActivityLogsList();
    if (role === 'Admin') {
      getPlatformUsers();
    }
  }, [role]);

  const handleRoleChange = (userId, newRole) => {
    updateUserRole(userId, newRole);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      
      {/* Configuration Settings Card */}
      <div className="glass-card">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
          <Sliders size={18} style={{ color: '#6366f1' }} />
          Model Configuration & Tuning Settings
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '20px' }}>
          Configure default threshold sensitivity bounds and kernels utilized during ledger evaluation tasks.
        </p>
        
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '20px',
          background: 'rgba(255,255,255,0.01)',
          border: '1px solid var(--border-primary)',
          borderRadius: '8px',
          padding: '20px'
        }}>
          <div className="form-group">
            <label className="form-label">Global Contamination Rate ({modelParams.contamination})</label>
            <input 
              type="range" min="0.005" max="0.10" step="0.005" className="form-range"
              value={modelParams.contamination}
              onChange={(e) => modifyModelParams({ contamination: parseFloat(e.target.value) })}
            />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Estimated percentage of anomalies in uploaded statements</span>
          </div>

          <div className="form-group">
            <label className="form-label">Z-Score Cutoff Limit ({modelParams.threshold})</label>
            <input 
              type="range" min="1.5" max="5.0" step="0.1" className="form-range"
              value={modelParams.threshold}
              onChange={(e) => modifyModelParams({ threshold: parseFloat(e.target.value) })}
            />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Standard deviations to isolate high-outlay transactions</span>
          </div>

          <div className="form-group">
            <label className="form-label">LOF Neighbors Base Count ({modelParams.n_neighbors})</label>
            <input 
              type="range" min="5" max="50" step="5" className="form-range"
              value={modelParams.n_neighbors}
              onChange={(e) => modifyModelParams({ n_neighbors: parseInt(e.target.value) })}
            />
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Nearest neighbors compared for local density checking</span>
          </div>

          <div className="form-group">
            <label className="form-label">SVM Kernel Function</label>
            <select 
              className="form-select"
              value={modelParams.kernel}
              onChange={(e) => modifyModelParams({ kernel: e.target.value })}
            >
              <option value="rbf">Radial Basis Function (RBF)</option>
              <option value="linear">Linear Kernel</option>
              <option value="poly">Polynomial Kernel</option>
            </select>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Mathematical mapping boundary shape for SVM clusters</span>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: role === 'Admin' ? '1.2fr 1fr' : '1fr', gap: '24px' }}>
        
        {/* Activity Logs View */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <Activity size={18} style={{ color: '#6366f1' }} />
              Platform Activity Logs
            </h3>
            <button 
              className="btn-secondary" 
              onClick={getActivityLogsList}
              style={{ padding: '4px 8px', fontSize: '0.75rem', gap: '4px' }}
            >
              <RefreshCw size={12} />
              <span>Refresh</span>
            </button>
          </div>
          
          <div className="table-container" style={{ flex: 1, maxHeight: '350px', overflowY: 'auto' }}>
            <table className="premium-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Uploader</th>
                  <th>Action</th>
                  <th>Details</th>
                </tr>
              </thead>
              <tbody>
                {activityLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{log.timestamp}</td>
                    <td style={{ fontWeight: 600 }}>{log.username}</td>
                    <td style={{ fontSize: '0.8rem' }}>
                      <span className="badge normal" style={{ fontSize: '0.62rem', backgroundColor: 'rgba(99, 102, 241, 0.08)', color: '#818cf8', borderColor: 'rgba(99, 102, 241, 0.15)' }}>
                        {log.action}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{log.details}</td>
                  </tr>
                ))}
                {activityLogs.length === 0 && (
                  <tr>
                    <td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No audit events logged yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* User Management View (Admins Only) */}
        {role === 'Admin' && (
          <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Users size={18} style={{ color: '#6366f1' }} />
              User Role Management
            </h3>
            
            <div className="table-container" style={{ flex: 1, maxHeight: '350px', overflowY: 'auto' }}>
              <table className="premium-table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Email</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {usersList.map((usr) => (
                    <tr key={usr.id}>
                      <td style={{ fontWeight: 600 }}>{usr.username} {usr.username === user && '(You)'}</td>
                      <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>{usr.email}</td>
                      <td>
                        <select
                          className="form-select"
                          style={{ padding: '4px 8px', fontSize: '0.78rem', width: '110px' }}
                          value={usr.role}
                          onChange={(e) => handleRoleChange(usr.id, e.target.value)}
                          disabled={usr.username === user} // Prevents locked admins lockouts
                        >
                          <option value="Auditor">Auditor</option>
                          <option value="Manager">Manager</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminTab;
