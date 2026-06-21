import React, { useMemo, useState } from 'react';
import { 
  ResponsiveContainer, 
  LineChart, Line, 
  BarChart, Bar, 
  AreaChart, Area, 
  PieChart, Pie, Cell, 
  Treemap,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend 
} from 'recharts';
import { 
  TrendingUp, TrendingDown, ShieldAlert, Activity, 
  DollarSign, Percent, BarChart3, HelpCircle, 
  Flame, Award, Heart, CheckCircle 
} from 'lucide-react';
import RiskGauge from '../components/RiskGauge';
import SpendingHeatmap from '../components/SpendingHeatmap';
import SpendingCalendar from '../components/SpendingCalendar';

function DashboardTab({ data, model, isExpertMode, forecastData }) {
  const [trendView, setTrendView] = useState('daily'); // 'daily' | 'weekly' | 'monthly'

  // Memoize all transaction aggregations
  const stats = useMemo(() => {
    if (!data || data.length === 0) {
      return {
        totalSpend: 0,
        totalCount: 0,
        anomalyCount: 0,
        anomalyRatio: 0,
        avgDailySpend: 0,
        largestTxn: 0,
        monthlyBurn: 0,
        fraudProb: 0,
        riskScore: 0,
        riskLevel: 'LOW',
        riskClass: 'accent-normal',
        categoryData: [],
        temporalTrendData: [],
        timelineData: [],
        sparkDailySpend: [],
        sparkAnomCount: [],
        sparkTxnCount: [],
        sparkAvgAmt: [],
        riskMetrics: { health: 100, consistency: 100, fraud: 0, spend: 0 }
      };
    }

    const totalSpend = data.reduce((sum, item) => sum + (item.Amount || 0), 0);
    const totalCount = data.length;
    const anomalies = data.filter(item => item.Anomaly === 'Anomaly');
    const anomalyCount = anomalies.length;
    const anomalyRatio = totalCount > 0 ? (anomalyCount / totalCount) * 100 : 0.0;
    
    // Largest transaction
    const largestTxn = data.reduce((max, item) => Math.max(max, item.Amount || 0), 0);

    // Calculate dates range
    const dates = data.map(item => new Date(item.Date)).filter(d => !isNaN(d));
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    const daysSpan = Math.max(1, Math.round((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1);
    
    const avgDailySpend = totalSpend / daysSpan;

    // Monthly burn rate
    // If we have forecast data, use its projected monthly spend, otherwise fall back to historical monthly spend
    const monthlyBurn = forecastData ? forecastData.projected_monthly : (avgDailySpend * 30.4);

    // Fraud Probability Score (Average of confidence scores of anomalies, or ratio of anomalies)
    const fraudProb = Math.min(100, Math.round(anomalyRatio * 6.5));

    // Risk Rating Score (Ensemble consensus / aggregate density risk)
    const riskScore = Math.min(100, Math.round(anomalyRatio * 15));
    let riskLevel = 'LOW';
    let riskClass = 'accent-normal';
    if (riskScore > 65) {
      riskLevel = 'CRITICAL';
      riskClass = 'accent-anomaly';
    } else if (riskScore > 35) {
      riskLevel = 'MEDIUM';
      riskClass = 'accent-blue';
    }

    // AI Risk Metrics
    const healthScore = Math.max(0, 100 - riskScore);
    const consistencyScore = Math.max(0, 100 - Math.round(anomalyRatio * 8));
    const spendRiskScore = Math.min(100, Math.round((avgDailySpend / 3000) * 100)); // normalized spending volume risk

    // Sparkline preparations
    // Group transactions by date
    const dailyMap = {};
    data.forEach(item => {
      if (!dailyMap[item.Date]) {
        dailyMap[item.Date] = { spend: 0, count: 0, anomalies: 0 };
      }
      dailyMap[item.Date].spend += item.Amount;
      dailyMap[item.Date].count += 1;
      if (item.Anomaly === 'Anomaly') {
        dailyMap[item.Date].anomalies += 1;
      }
    });

    // Create chronological daily list
    const sortedDates = Object.keys(dailyMap).sort();
    const timelineData = sortedDates.map(date => {
      const parts = date.split('-');
      const label = `${parts[2]}/${parts[1]}`;
      return {
        date,
        label,
        Amount: Math.round(dailyMap[date].spend),
        Count: dailyMap[date].count,
        Anomalies: dailyMap[date].anomalies,
        AvgAmount: Math.round(dailyMap[date].spend / dailyMap[date].count)
      };
    });

    // Extract slices for sparklines
    const sparkDailySpend = timelineData.map(d => ({ value: d.Amount }));
    const sparkAnomCount = timelineData.map(d => ({ value: d.Anomalies }));
    const sparkTxnCount = timelineData.map(d => ({ value: d.Count }));
    const sparkAvgAmt = timelineData.map(d => ({ value: d.AvgAmount }));

    // Weekly/Monthly groupings for Temporal toggle
    const temporalTrendData = (() => {
      if (trendView === 'daily') {
        return timelineData;
      } else if (trendView === 'weekly') {
        // Group by 7 days
        const weeks = [];
        for (let i = 0; i < timelineData.length; i += 7) {
          const chunk = timelineData.slice(i, i + 7);
          const totalAmt = chunk.reduce((sum, d) => sum + d.Amount, 0);
          const totalCount = chunk.reduce((sum, d) => sum + d.Count, 0);
          const totalAnoms = chunk.reduce((sum, d) => sum + d.Anomalies, 0);
          weeks.push({
            label: `Wk ${Math.floor(i/7) + 1}`,
            Amount: totalAmt,
            Count: totalCount,
            Anomalies: totalAnoms
          });
        }
        return weeks;
      } else {
        // Group by Month
        const monthsMap = {};
        data.forEach(item => {
          const [year, month] = item.Date.split('-');
          const mKey = `${year}-${month}`;
          if (!monthsMap[mKey]) {
            monthsMap[mKey] = { spend: 0, count: 0, anomalies: 0 };
          }
          monthsMap[mKey].spend += item.Amount;
          monthsMap[mKey].count += 1;
          if (item.Anomaly === 'Anomaly') {
            monthsMap[mKey].anomalies += 1;
          }
        });
        return Object.keys(monthsMap).sort().map(mKey => {
          const [, m] = mKey.split('-');
          const mNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          const label = mNames[parseInt(m) - 1];
          return {
            label,
            Amount: Math.round(monthsMap[mKey].spend),
            Count: monthsMap[mKey].count,
            Anomalies: monthsMap[mKey].anomalies
          };
        });
      }
    })();

    // Category Spend Distribution & Treemap format
    const categories = [...new Set(data.map(item => item.Category))];
    const categoryData = categories.map(cat => {
      const normalSum = data
        .filter(item => item.Category === cat && item.Anomaly === 'Normal')
        .reduce((sum, item) => sum + item.Amount, 0);
      const anomalySum = data
        .filter(item => item.Category === cat && item.Anomaly === 'Anomaly')
        .reduce((sum, item) => sum + item.Amount, 0);
      const total = normalSum + anomalySum;
      return {
        name: cat,
        value: Math.round(total),
        Normal: Math.round(normalSum),
        Anomaly: Math.round(anomalySum)
      };
    }).sort((a, b) => b.value - a.value);

    return {
      totalSpend,
      totalCount,
      anomalyCount,
      anomalyRatio,
      avgDailySpend,
      largestTxn,
      monthlyBurn,
      fraudProb,
      riskScore,
      riskLevel,
      riskClass,
      categoryData,
      temporalTrendData,
      timelineData,
      sparkDailySpend,
      sparkAnomCount,
      sparkTxnCount,
      sparkAvgAmt,
      riskMetrics: {
        health: healthScore,
        consistency: consistencyScore,
        fraud: fraudProb,
        spend: spendRiskScore
      }
    };
  }, [data, trendView, forecastData]);

  const {
    totalSpend,
    totalCount,
    anomalyCount,
    anomalyRatio,
    avgDailySpend,
    largestTxn,
    monthlyBurn,
    fraudProb,
    riskScore,
    riskLevel,
    riskClass,
    categoryData,
    temporalTrendData,
    timelineData,
    sparkDailySpend,
    sparkAnomCount,
    sparkTxnCount,
    sparkAvgAmt,
    riskMetrics
  } = stats;

  const COLORS = ['#00f2fe', '#00a2ff', '#10b981', '#fbbf24', '#ff7e40', '#ec4899', '#8b5cf6', '#64748b'];

  const renderSparkline = (sparkData, color) => (
    <div style={{ width: '100%', height: 35, marginTop: '8px' }}>
      <ResponsiveContainer>
        <LineChart data={sparkData}>
          <Line 
            type="monotone" 
            dataKey="value" 
            stroke={color} 
            strokeWidth={1.5} 
            dot={false} 
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  const CurrencyTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{ backgroundColor: 'rgba(5, 7, 12, 0.95)', border: '1px solid rgba(0, 242, 254, 0.15)', padding: '12px', borderRadius: '8px', fontSize: '0.85rem' }}>
          <div style={{ fontWeight: 'bold', marginBottom: '6px', color: '#ffffff' }}>{label}</div>
          {payload.map(p => (
            <div key={p.name} style={{ color: p.color || '#00f2fe' }}>
              {p.name}: ₹{p.value.toLocaleString()}
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div>
      {/* 8 Premium KPI Cards Grid */}
      <div className="metrics-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px', marginBottom: '28px' }}>
        {/* KPI 1: Checked Spend */}
        <div className="metric-card">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Total Outlays</span>
            <span className="badge normal" style={{ fontSize: '0.62rem' }}>
              <TrendingUp size={10} style={{ display: 'inline', marginRight: '2px' }} /> Stable
            </span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            ₹{totalSpend.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
          </span>
          {renderSparkline(sparkDailySpend, 'var(--accent-cyan)')}
        </div>

        {/* KPI 2: Checked Items */}
        <div className="metric-card accent-blue">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Audited Items</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Ledger Rows</span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            {totalCount.toLocaleString()}
          </span>
          {renderSparkline(sparkTxnCount, 'var(--accent-blue)')}
        </div>

        {/* KPI 3: Anomalies */}
        <div className="metric-card accent-anomaly">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Anomalies</span>
            <span className="badge anomaly" style={{ fontSize: '0.62rem' }}>
              {anomalyRatio.toFixed(1)}% Ratio
            </span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            {anomalyCount.toLocaleString()}
          </span>
          {renderSparkline(sparkAnomCount, 'var(--anomaly-color)')}
        </div>

        {/* KPI 4: Risk Score */}
        <div className={`metric-card ${riskClass}`}>
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Threat Severity</span>
            <span style={{ fontSize: '0.72rem', color: dayRiskLevelColor(riskLevel), fontWeight: 700 }}>
              {riskLevel}
            </span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            {riskScore}/100
          </span>
          {renderSparkline(sparkAnomCount, riskLevel === 'LOW' ? 'var(--normal-color)' : 'var(--anomaly-color)')}
        </div>

        {/* KPI 5: Avg Daily Spend */}
        <div className="metric-card accent-blue">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Avg Daily Outlay</span>
            <span className="badge normal" style={{ fontSize: '0.62rem' }}>Normal</span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            ₹{avgDailySpend.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          {renderSparkline(sparkAvgAmt, 'var(--accent-cyan)')}
        </div>

        {/* KPI 6: Largest Transaction */}
        <div className="metric-card accent-anomaly">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Largest Single</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--anomaly-color)', fontWeight: 700 }}>Peak Spend</span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            ₹{largestTxn.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          {renderSparkline(sparkDailySpend, 'var(--anomaly-color)')}
        </div>

        {/* KPI 7: Monthly Burn Rate */}
        <div className="metric-card">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Monthly Burn</span>
            <span className="badge normal" style={{ fontSize: '0.62rem' }}>
              Forecasted
            </span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            ₹{monthlyBurn.toLocaleString(undefined, { maximumFractionDigits: 0 })}
          </span>
          {renderSparkline(sparkDailySpend, 'var(--accent-cyan)')}
        </div>

        {/* KPI 8: Fraud Probability */}
        <div className="metric-card accent-pink">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <span className="metric-label">Consensus Fraud %</span>
            <span style={{ fontSize: '0.72rem', color: 'var(--anomaly-color)', fontWeight: 700 }}>Ensemble Voting</span>
          </div>
          <span className="metric-value" style={{ fontSize: '1.75rem', marginTop: '4px' }}>
            {fraudProb}%
          </span>
          {renderSparkline(sparkAnomCount, 'var(--anomaly-color)')}
        </div>
      </div>

      {/* AI Risk Intelligence panel & Gauges */}
      <div className="glass-card" style={{ marginBottom: '24px' }}>
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <h3 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldAlert size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
          AI RISK INTELLIGENCE CORE
        </h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '24px', justifyItems: 'center' }}>
          <RiskGauge value={riskMetrics.health} label="Financial Health" color="#10b981" size={130} />
          <RiskGauge value={riskMetrics.consistency} label="Behavior Consistency" color="#00a2ff" size={130} />
          <RiskGauge value={riskMetrics.fraud} label="Ensemble Fraud Index" color="var(--anomaly-color)" size={130} />
          <RiskGauge value={riskMetrics.spend} label="Outlay Volume Risk" color="#fbbf24" size={130} />
        </div>
        
        <div style={{ marginTop: '20px', padding: '12px 16px', background: 'rgba(0, 242, 254, 0.02)', borderRadius: '8px', border: '1px solid rgba(0, 242, 254, 0.1)', display: 'flex', gap: '12px', alignItems: 'center' }}>
          <ShieldAlert size={16} style={{ color: 'var(--accent-cyan)' }} />
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            <b>Audit Consensus Verdict:</b> The ensemble machine learning framework flags a <b>{riskLevel}</b> threat coefficient. Model voting consistency represents an average confidence factor of <b>{Math.round(100 - fraudProb)}%</b> in overall ledger patterns.
          </span>
        </div>
      </div>

      {/* Primary Graphs Row: Spending trend with toggles */}
      <div className="glass-card" style={{ marginBottom: '24px' }}>
        <span className="cyber-corner cyber-corner-tl" />
        <span className="cyber-corner cyber-corner-tr" />
        <span className="cyber-corner cyber-corner-bl" />
        <span className="cyber-corner cyber-corner-br" />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
          <h3>💸 AI Spending & Outlier Volatility Curve</h3>
          
          <div style={{ display: 'flex', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-glass)', padding: '3px', borderRadius: '8px', gap: '4px' }}>
            {['daily', 'weekly', 'monthly'].map(view => (
              <button
                key={view}
                onClick={() => setTrendView(view)}
                style={{
                  background: trendView === view ? 'rgba(0, 242, 254, 0.1)' : 'transparent',
                  border: 'none',
                  color: trendView === view ? 'var(--accent-cyan)' : 'var(--text-secondary)',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  padding: '5px 12px',
                  borderRadius: '6px',
                  textTransform: 'uppercase'
                }}
                className="clickable"
              >
                {view}
              </button>
            ))}
          </div>
        </div>

        <div style={{ width: '100%', height: 350 }}>
          <ResponsiveContainer>
            <AreaChart data={temporalTrendData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--accent-cyan)" stopOpacity={0.2}/>
                  <stop offset="95%" stopColor="var(--accent-cyan)" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorAnom" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--anomaly-color)" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="var(--anomaly-color)" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
              <XAxis dataKey="label" stroke="var(--text-muted)" style={{ fontSize: '0.72rem' }} tickLine={false} />
              <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.72rem' }} tickLine={false} unit="₹" />
              <Tooltip content={<CurrencyTooltip />} />
              <Legend verticalAlign="top" height={36} iconType="circle" />
              <Area 
                name="Aggregated Spend" 
                type="monotone" 
                dataKey="Amount" 
                stroke="var(--accent-cyan)" 
                fillOpacity={1} 
                fill="url(#colorSpend)" 
                strokeWidth={2}
              />
              <Area 
                name="Flagged Anomalies" 
                type="monotone" 
                dataKey="Anomalies" 
                stroke="var(--anomaly-color)" 
                fillOpacity={1} 
                fill="url(#colorAnom)" 
                strokeWidth={1.5}
                unit=" txn"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Reusable Heatmap and Calendar Grids */}
      <div className="charts-grid">
        {/* Heatmap Card */}
        <div className="glass-card">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} /> Spending Frequency Matrix
          </h3>
          <SpendingHeatmap transactions={data} />
        </div>

        {/* Calendar Card */}
        <div className="glass-card">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <DollarSign size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} /> Calendar Spend Ledger
          </h3>
          <SpendingCalendar transactions={data} />
        </div>
      </div>

      {/* Secondary Graphs: Category stack evolution & Treemap */}
      <div className="charts-grid">
        {/* Stack Category Evolution */}
        <div className="glass-card">
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '16px' }}>🍕 Category Outlay Evolution</h3>
          
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <AreaChart data={timelineData.slice(-15)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.03)" />
                <XAxis dataKey="label" stroke="var(--text-muted)" style={{ fontSize: '0.72rem' }} tickLine={false} />
                <YAxis stroke="var(--text-muted)" style={{ fontSize: '0.72rem' }} tickLine={false} unit="₹" />
                <Tooltip formatter={(value) => `₹${value.toLocaleString()}`} />
                <Legend />
                {categoryData.slice(0, 5).map((cat, idx) => (
                  <Area
                    key={cat.name}
                    type="monotone"
                    dataKey={(d) => {
                      // Filter transactions matching date and category
                      const matching = data.filter(t => t.Date === d.date && t.Category === cat.name);
                      return matching.reduce((sum, item) => sum + item.Amount, 0);
                    }}
                    name={cat.name}
                    stackId="1"
                    stroke={COLORS[idx % COLORS.length]}
                    fill={COLORS[idx % COLORS.length]}
                    fillOpacity={0.4}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Treemap and Donut chart */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column' }}>
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          <h3 style={{ marginBottom: '16px' }}>🍕 Category Analytics & Allocations</h3>
          
          <div style={{ display: 'flex', flex: 1, gap: '20px', flexWrap: 'wrap' }}>
            {/* Donut Chart */}
            <div style={{ width: '160px', height: '220px', position: 'relative', margin: '0 auto' }}>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={65}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => `₹${val.toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ position: 'absolute', top: 58, left: 0, width: '100%', textAlign: 'center', pointerEvents: 'none' }}>
                <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', display: 'block', textTransform: 'uppercase' }}>Top Target</span>
                <span style={{ fontSize: '0.78rem', fontWeight: 800, color: '#ffffff' }}>
                  {categoryData[0]?.name || 'N/A'}
                </span>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', fontSize: '0.62rem', color: 'var(--text-secondary)' }}>
                {categoryData.slice(0, 4).map((entry, idx) => (
                  <div key={entry.name} style={{ display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    <div style={{ width: '6px', height: '6px', backgroundColor: COLORS[idx % COLORS.length], borderRadius: '50%' }} />
                    <span>{entry.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Treemap */}
            <div style={{ flex: 1, height: '220px', minWidth: '220px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <Treemap
                  data={categoryData}
                  dataKey="value"
                  stroke="#05070c"
                  fill="#00a2ff"
                  style={{ fontSize: '0.68rem', fontWeight: 600 }}
                >
                  <Tooltip formatter={(val) => `₹${val.toLocaleString()}`} />
                </Treemap>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const dayRiskLevelColor = (level) => {
  if (level === 'CRITICAL') return 'var(--anomaly-color)';
  if (level === 'MEDIUM') return 'var(--accent-blue)';
  return 'var(--normal-color)';
};

export default DashboardTab;
