import React, { useMemo } from 'react';

const SpendingHeatmap = ({ transactions }) => {
  const { heatmapData, maxCount, startMonth, endMonth } = useMemo(() => {
    if (!transactions || transactions.length === 0) {
      return { heatmapData: [], maxCount: 0, startMonth: '', endMonth: '' };
    }

    // Group transaction counts by date
    const counts = {};
    const hasAnomaly = {};
    
    transactions.forEach(t => {
      if (!t.Date) return;
      counts[t.Date] = (counts[t.Date] || 0) + 1;
      if (t.Anomaly === 'Anomaly') {
        hasAnomaly[t.Date] = true;
      }
    });

    // Determine date range (past 20 weeks, ending at max date in transactions)
    const dates = transactions.map(t => new Date(t.Date)).filter(d => !isNaN(d));
    if (dates.length === 0) {
      return { heatmapData: [], maxCount: 0, startMonth: '', endMonth: '' };
    }
    
    const maxDate = new Date(Math.max(...dates));
    
    // Find the Sunday of 20 weeks ago
    const startLimit = new Date(maxDate);
    startLimit.setDate(startLimit.getDate() - 140); // 20 weeks
    
    // Align to Sunday
    const startSunday = new Date(startLimit);
    startSunday.setDate(startSunday.getDate() - startSunday.getDay());

    // Generate grid: 21 columns (weeks) * 7 rows (days)
    const grid = [];
    let current = new Date(startSunday);
    let maxVal = 0;

    for (let w = 0; w < 21; w++) {
      const week = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = current.toISOString().split('T')[0];
        const count = counts[dateStr] || 0;
        if (count > maxVal) maxVal = count;
        
        week.push({
          date: dateStr,
          count,
          hasAnomaly: hasAnomaly[dateStr] || false,
          dayOfWeek: d,
          monthLabel: current.toLocaleString('default', { month: 'short' })
        });
        
        // Increment date
        current.setDate(current.getDate() + 1);
      }
      grid.push(week);
    }

    const startMonth = grid[0][0].monthLabel;
    const endMonth = grid[grid.length - 1][0].monthLabel;

    return { heatmapData: grid, maxCount: maxVal, startMonth, endMonth };
  }, [transactions]);

  // Color mapper based on intensity of transaction volume
  const getSquareColor = (item) => {
    if (item.hasAnomaly) return 'var(--anomaly-color)';
    if (item.count === 0) return 'rgba(255, 255, 255, 0.02)';
    if (item.count === 1) return 'rgba(0, 242, 254, 0.15)';
    if (item.count === 2) return 'rgba(0, 242, 254, 0.35)';
    if (item.count <= 4) return 'rgba(0, 242, 254, 0.65)';
    return 'var(--accent-cyan)';
  };

  const getTooltipContent = (item) => {
    const parts = item.date.split('-');
    const labelDate = `${parts[2]}/${parts[1]}/${parts[0]}`;
    const anomalyText = item.hasAnomaly ? ' [!] Suspicious Activity' : '';
    return `${labelDate}: ${item.count} transaction(s)${anomalyText}`;
  };

  if (heatmapData.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
        No ledger data loaded for heatmap.
      </div>
    );
  }

  const daysLabels = ['Sun', '', 'Tue', '', 'Thu', '', 'Sat'];

  return (
    <div style={{ padding: '10px 0' }}>
      <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
        {/* Day of Week Label Column */}
        <div style={{ display: 'grid', gridTemplateRows: 'repeat(7, 12px)', gap: '4px', marginTop: '16px', fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'right', width: '24px' }}>
          {daysLabels.map((lbl, idx) => (
            <div key={idx} style={{ height: '12px', lineHeight: '12px' }}>{lbl}</div>
          ))}
        </div>
        
        {/* Grid Display */}
        <div style={{ flex: 1 }}>
          {/* Month labels header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: '6px', paddingLeft: '2px', paddingRight: '20px' }}>
            <span>{startMonth}</span>
            <span>Mid Range</span>
            <span>{endMonth}</span>
          </div>
          
          <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', paddingBottom: '8px' }}>
            {heatmapData.map((week, wIdx) => (
              <div key={wIdx} style={{ display: 'grid', gridTemplateRows: 'repeat(7, 12px)', gap: '4px' }}>
                {week.map((item, dIdx) => (
                  <div
                    key={dIdx}
                    title={getTooltipContent(item)}
                    style={{
                      width: '12px',
                      height: '12px',
                      borderRadius: '2px',
                      backgroundColor: getSquareColor(item),
                      boxShadow: item.hasAnomaly ? '0 0 4px var(--anomaly-color)' : 'none',
                      transition: 'all 0.2s ease',
                      border: item.hasAnomaly ? '1px solid rgba(255, 255, 255, 0.4)' : '1px solid transparent'
                    }}
                    className="clickable"
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Legend */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
        <span>Past 140 Days activity timeline</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span>Less</span>
          <div style={{ width: '10px', height: '10px', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '1px' }} />
          <div style={{ width: '10px', height: '10px', backgroundColor: 'rgba(0, 242, 254, 0.15)', borderRadius: '1px' }} />
          <div style={{ width: '10px', height: '10px', backgroundColor: 'rgba(0, 242, 254, 0.35)', borderRadius: '1px' }} />
          <div style={{ width: '10px', height: '10px', backgroundColor: 'rgba(0, 242, 254, 0.65)', borderRadius: '1px' }} />
          <div style={{ width: '10px', height: '10px', backgroundColor: 'var(--accent-cyan)', borderRadius: '1px' }} />
          <div style={{ width: '10px', height: '10px', backgroundColor: 'var(--anomaly-color)', borderRadius: '1px', boxShadow: '0 0 3px var(--anomaly-color)' }} />
          <span>Suspicious</span>
        </div>
      </div>
    </div>
  );
};

export default SpendingHeatmap;
