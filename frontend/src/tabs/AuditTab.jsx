import React, { useMemo } from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, Area, 
  XAxis, YAxis, CartesianGrid, Tooltip, Legend 
} from 'recharts';
import { 
  AlertTriangle, AlertCircle, TrendingUp, CheckCircle, 
  Download, FileText, Printer, Award, Lightbulb, ShieldCheck 
} from 'lucide-react';

function AuditTab({ data, model, isExpertMode, forecastData }) {
  const anomalies = useMemo(() => data.filter(item => item.Anomaly === 'Anomaly'), [data]);
  
  // Custom Heuristic Analysis & Personal Finance Intelligence
  const financeStats = useMemo(() => {
    if (!data || data.length === 0) {
      return {
        insights: [],
        disciplineScore: 100,
        healthLevel: 'Novice Auditor',
        badges: [],
        weekendSpend: 0,
        weekendRatio: 0,
        nightSpend: 0,
        subLoad: 0
      };
    }

    const totalSpend = data.reduce((sum, item) => sum + (item.Amount || 0), 0);
    
    // 1. Weekend spend ratio
    const weekendTxns = data.filter(t => t.IsWeekend === 1 || t.DayOfWeek >= 5);
    const weekendSpend = weekendTxns.reduce((sum, item) => sum + item.Amount, 0);
    const weekendRatio = totalSpend > 0 ? (weekendSpend / totalSpend) * 100 : 0.0;

    // 2. Night spending (hour < 6 or >= 23)
    const nightTxns = data.filter(t => {
      const hr = parseInt(t.Hour) || 12;
      return hr < 6 || hr >= 23;
    });
    const nightSpend = nightTxns.reduce((sum, item) => sum + item.Amount, 0);

    // 3. Subscription Load
    const subTxns = data.filter(t => t.Category === 'Subscriptions');
    const subLoad = subTxns.reduce((sum, item) => sum + item.Amount, 0);

    const insights = [];

    // Duplicate Check
    const duplicatesMap = {};
    data.forEach(item => {
      const key = `${item.Date}_${item.Category}_${item.Amount}`;
      if (!duplicatesMap[key]) duplicatesMap[key] = [];
      duplicatesMap[key].push(item);
    });
    const duplicateSets = Object.values(duplicatesMap).filter(set => set.length > 1);
    if (duplicateSets.length > 0) {
      const totalDupAmount = duplicateSets.reduce((sum, set) => sum + (set[0].Amount * (set.length - 1)), 0);
      insights.push({
        type: 'billing',
        title: 'Billing Leakage Detected',
        severity: 'High',
        icon: <AlertTriangle className="text-warning-color" style={{ color: '#fbbf24' }} size={20} />,
        impact: `Extra charges totaling ₹${totalDupAmount.toLocaleString()}`,
        desc: `Detected duplicate transactions billed on identical dates. Likely subscription double-billing.`,
        action: 'Request refunds for duplicate line items.'
      });
    }

    // High velocity check
    const dateGroups = {};
    data.forEach(item => {
      if (!dateGroups[item.Date]) dateGroups[item.Date] = [];
      dateGroups[item.Date].push(item);
    });
    let velocityRisk = false;
    let burstAmt = 0;
    Object.entries(dateGroups).forEach(([date, list]) => {
      const sorted = [...list].sort((a, b) => String(a.Time).localeCompare(String(b.Time)));
      for (let i = 0; i < sorted.length; i++) {
        let count = 1;
        let sum = sorted[i].Amount;
        const timeA = parseTimeToMinutes(sorted[i].Time);
        for (let j = i + 1; j < sorted.length; j++) {
          const timeB = parseTimeToMinutes(sorted[j].Time);
          if (timeB - timeA <= 20) {
            count++;
            sum += sorted[j].Amount;
          } else break;
        }
        if (count >= 4) {
          velocityRisk = true;
          burstAmt = sum;
        }
      }
    });

    if (velocityRisk) {
      insights.push({
        type: 'security',
        title: 'High Velocity Card Trigger',
        severity: 'Critical',
        icon: <AlertCircle className="text-anomaly-color" style={{ color: '#ef4444' }} size={20} />,
        impact: `Exposure of ₹${burstAmt.toLocaleString()} in 20 mins`,
        desc: `Multiple charges processed in a brief time window, characteristic of credit card cloning.`,
        action: 'Freeze compromised card immediately.'
      });
    }

    // Savings suggestions
    const shopTxns = data.filter(t => t.Category === 'Shopping');
    const shopSpend = shopTxns.reduce((sum, item) => sum + item.Amount, 0);
    if (shopSpend > 15000) {
      insights.push({
        type: 'savings',
        title: 'Shopping Savings Optimization',
        severity: 'Medium',
        icon: <Lightbulb className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} size={20} />,
        impact: `Potential monthly savings: ₹${Math.round(shopSpend * 0.15).toLocaleString()}`,
        desc: `Your Shopping outlay is elevated. Implementing a 15% reduction can free up substantial capital.`,
        action: 'Enforce a monthly Shopping cap of 85% of previous baseline.'
      });
    }

    // Weekend spend habits
    if (weekendRatio > 40) {
      insights.push({
        type: 'habit',
        title: 'Weekend Spend Skew',
        severity: 'Medium',
        icon: <TrendingUp className="text-accent-blue" style={{ color: 'var(--accent-blue)' }} size={20} />,
        impact: `Weekend outlays represent ${weekendRatio.toFixed(1)}% of total budget`,
        desc: `You are spending disproportionately more on weekends (leisure travel, fine dining, and mall shopping).`,
        action: 'Set aside a specific fixed weekly cash pool for weekend activities.'
      });
    }

    // Discipline & Gamification
    const anomalyRatio = (anomalies.length / data.length) * 100;
    const disciplineScore = Math.max(30, Math.min(100, 100 - Math.round(anomalyRatio * 5.5) - Math.round(weekendRatio * 0.15)));
    
    let healthLevel = 'Copper Tier Auditor';
    if (disciplineScore > 85) healthLevel = 'Elite Intelligence Director';
    else if (disciplineScore > 70) healthLevel = 'Senior Financial Advisor';
    else if (disciplineScore > 50) healthLevel = 'Associate Auditor';

    const badges = [];
    if (disciplineScore > 75) badges.push({ name: 'Prudent Spender', desc: 'Discipline rating above 75%', icon: '💎' });
    if (duplicateSets.length === 0) badges.push({ name: 'Leak Free', desc: 'No billing duplicates detected', icon: '🛡️' });
    if (anomalies.length < 5) badges.push({ name: 'Consensus Standardized', desc: 'Clean record profile (low flags)', icon: '🟢' });
    if (model === 'Ensemble') badges.push({ name: 'Ensemble Guarded', desc: 'Verified using Multi-model consensus', icon: '👾' });

    return {
      insights,
      disciplineScore,
      healthLevel,
      badges,
      weekendSpend,
      weekendRatio,
      nightSpend,
      subLoad
    };
  }, [data, anomalies, model]);

  const { insights, disciplineScore, healthLevel, badges, weekendRatio, nightSpend, subLoad } = financeStats;

  const parseTimeToMinutes = (timeStr) => {
    if (!timeStr || !timeStr.includes(':')) return 720;
    const parts = timeStr.split(':');
    return parseInt(parts[0]) * 60 + parseInt(parts[1]);
  };

  const downloadCSVReport = () => {
    if (data.length === 0) return;
    const headers = [
      'Transaction_ID', 'Date', 'Time', 'Category', 'Amount', 
      'Description', 'Payment_Method', 'Anomaly_Classification', 'Anomaly_Score', 'Confidence_Score'
    ];
    const rows = data.map(item => [
      item.Transaction_ID,
      item.Date,
      item.Time,
      item.Category,
      item.Amount,
      `"${(item.Description || '').replace(/"/g, '""')}"`,
      item.Payment_Method || 'Generic',
      item.Anomaly,
      parseFloat(item.Anomaly_Score || 0).toFixed(4),
      parseFloat(item.Confidence_Score || 0).toFixed(2)
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Aegis_Audit_Ledger_${model.replace(/ /g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="audit-tab-container">
      
      {/* 2-Column Grid: Budget Tracker & Forecasting on Left, Gamification & Action Items on Right */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: '24px', marginBottom: '24px' }}>
        
        {/* Left Card: Budget Tracker & Forecasting */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          
          <h3 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
            PREDICTIVE BUDGET OVERVIEW
          </h3>

          {forecastData ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', flex: 1 }}>
              {/* Progress bar budget tracker */}
              <div style={{ padding: '14px', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-glass)', borderRadius: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Historical Monthly Avg:</span>
                  <b style={{ color: '#ffffff' }}>₹{forecastData.historical_monthly_avg.toLocaleString()}</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: '10px' }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Projected Next Month:</span>
                  <b style={{ color: 'var(--accent-cyan)' }}>₹{forecastData.projected_monthly.toLocaleString()}</b>
                </div>
                
                {/* Visual bar */}
                <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: '4px', overflow: 'hidden', position: 'relative', marginBottom: '10px' }}>
                  <div 
                    style={{ 
                      width: `${Math.min(100, (forecastData.projected_monthly / forecastData.budget_limit) * 100)}%`, 
                      height: '100%', 
                      background: 'linear-gradient(90deg, var(--accent-cyan) 0%, var(--accent-blue) 100%)',
                      borderRadius: '4px'
                    }} 
                  />
                </div>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Target Limit: ₹{forecastData.budget_limit.toLocaleString()}</span>
                  <span style={{ color: forecastData.budget_overrun_probability > 50 ? 'var(--anomaly-color)' : 'var(--normal-color)', fontWeight: 700 }}>
                    Overrun Risk: {forecastData.budget_overrun_probability}%
                  </span>
                </div>
              </div>

              {/* Forecasting chart with CI */}
              <h5 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>
                30-Day Budget Projection Curve
              </h5>
              <div style={{ width: '100%', height: 180 }}>
                <ResponsiveContainer>
                  <AreaChart data={forecastData.forecast} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
                    <defs>
                      <linearGradient id="colorForecast" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--accent-cyan)" stopOpacity={0.15}/>
                        <stop offset="95%" stopColor="var(--accent-cyan)" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                    <XAxis dataKey="Date" stroke="var(--text-muted)" style={{ fontSize: '0.6rem' }} tickLine={false} />
                    <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.6rem' }} tickLine={false} />
                    <Tooltip formatter={(val) => `₹${val.toLocaleString()}`} />
                    <Area 
                      type="monotone" 
                      dataKey="Forecast_Amount" 
                      stroke="var(--accent-cyan)" 
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorForecast)"
                      name="Forecast" 
                    />
                    <Area 
                      type="monotone" 
                      dataKey="Upper_CI" 
                      stroke="rgba(255, 255, 255, 0.05)" 
                      fill="rgba(0, 242, 254, 0.03)" 
                      name="Confidence Bound (95%)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', height: '220px', color: 'var(--text-muted)' }}>
              Calculating regression values...
            </div>
          )}
        </div>

        {/* Right Card: Gamification Panel */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Award size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
            FINANCIAL HEALTH GAMIFICATION
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '16px', lineHeight: 1.4 }}>
            Your spending discipline score and achievements based on historical aggregates.
          </p>

          <div style={{ display: 'flex', gap: '20px', alignItems: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-glass)', padding: '16px', borderRadius: '10px', marginBottom: '16px' }}>
            <div style={{ width: '80px', height: '80px', borderRadius: '50%', border: '4px solid var(--accent-cyan)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', filter: 'drop-shadow(0 0 5px rgba(0, 242, 254, 0.3))' }}>
              <span style={{ fontSize: '1.4rem', fontWeight: 800, color: '#ffffff', fontFamily: 'Orbitron, sans-serif' }}>
                {disciplineScore}
              </span>
              <span style={{ fontSize: '0.52rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Rating</span>
            </div>
            <div>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Security Cleared</span>
              <h4 style={{ color: '#ffffff', fontSize: '1.05rem', marginTop: '2px', fontFamily: 'Orbitron, sans-serif' }}>{healthLevel}</h4>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>Weekend spend ratio: <b>{weekendRatio.toFixed(0)}%</b> | Off-hour risk: <b>₹{nightSpend.toLocaleString()}</b></span>
            </div>
          </div>

          <h5 style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '10px' }}>
            Milestone Badges Earned
          </h5>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', flex: 1 }}>
            {badges.map(b => (
              <div 
                key={b.name} 
                style={{ 
                  padding: '10px', 
                  background: 'rgba(0, 242, 254, 0.02)', 
                  border: '1px solid rgba(0, 242, 254, 0.1)', 
                  borderRadius: '8px', 
                  display: 'flex', 
                  gap: '10px', 
                  alignItems: 'center' 
                }}
              >
                <span style={{ fontSize: '1.3rem' }}>{b.icon}</span>
                <div>
                  <h6 style={{ color: '#ffffff', fontSize: '0.78rem', fontWeight: 700 }}>{b.name}</h6>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.62rem', marginTop: '2px' }}>{b.desc}</p>
                </div>
              </div>
            ))}
            {badges.length === 0 && (
              <div style={{ gridColumn: 'span 2', textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                Increase spending discipline to unlock audit milestone badges.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Items List */}
      <div className="glass-card" style={{ marginBottom: '24px' }}>
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <h3 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Lightbulb size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
          AI-GENERATED SECURITY & SPENDING ADVISORIES
        </h3>

        {insights.map((ins, idx) => {
          let cardStyle = { marginBottom: '14px', borderLeft: '4px solid' };
          let badgeClass = '';
          if (ins.severity === 'Critical') {
            cardStyle.borderLeftColor = 'var(--anomaly-color)';
            badgeClass = 'severity-critical';
          } else if (ins.severity === 'High') {
            cardStyle.borderLeftColor = 'var(--warning-color)';
            badgeClass = 'severity-critical';
          } else if (ins.severity === 'Medium') {
            cardStyle.borderLeftColor = 'var(--accent-blue)';
            badgeClass = 'severity-medium';
          } else {
            cardStyle.borderLeftColor = 'var(--normal-color)';
            badgeClass = 'normal';
          }

          return (
            <div className="glass-card" style={cardStyle} key={idx}>
              <span className="cyber-corner cyber-corner-tl" />
              <span className="cyber-corner cyber-corner-tr" />
              <span className="cyber-corner cyber-corner-bl" />
              <span className="cyber-corner cyber-corner-br" />
              <div style={{ display: 'flex', gap: '14px' }}>
                <div style={{ marginTop: '2px' }}>{ins.icon}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#ffffff' }}>{ins.title}</h4>
                    <span className={`badge ${badgeClass}`} style={{ fontSize: '0.6rem' }}>{ins.severity} Risk</span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: ins.severity === 'Critical' ? '#ff85a0' : '#fbbf24', fontWeight: 600, marginBottom: '8px' }}>
                    Impact: {ins.impact}
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.4, marginBottom: '10px' }}>
                    {ins.desc}
                  </p>
                  <div style={{ background: 'rgba(255,255,255,0.015)', padding: '10px', borderRadius: '6px', fontSize: '0.8rem', border: '1px solid var(--border-glass)' }}>
                    💡 <b>Action Plan:</b> <span style={{ color: 'var(--text-secondary)' }}>{ins.action}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Export Options */}
      <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <div>
          <h4>Dossier Exports & Ledgers</h4>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: '4px' }}>
            Download the complete audited database (CSV) or compile a print-ready executive PDF dossier of current projections.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button className="btn-secondary" onClick={handlePrint}>
            <Printer size={16} />
            <span>Export Dossier (PDF)</span>
          </button>
          <button className="btn-primary" onClick={downloadCSVReport}>
            <Download size={16} />
            <span>Download Ledger (CSV)</span>
          </button>
        </div>
      </div>
      
    </div>
  );
}

export default AuditTab;
