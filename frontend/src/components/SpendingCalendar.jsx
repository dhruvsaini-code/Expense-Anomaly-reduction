import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';

const SpendingCalendar = ({ transactions }) => {
  const dateMap = useMemo(() => {
    const map = {};
    if (!transactions) return map;
    
    transactions.forEach(t => {
      if (!t.Date) return;
      if (!map[t.Date]) {
        map[t.Date] = { total: 0, count: 0, items: [], hasAnomaly: false };
      }
      map[t.Date].total += parseFloat(t.Amount) || 0;
      map[t.Date].count += 1;
      map[t.Date].items.push(t);
      if (t.Anomaly === 'Anomaly') {
        map[t.Date].hasAnomaly = true;
      }
    });
    return map;
  }, [transactions]);

  // Find unique Year-Month combinations in transactions to navigate
  const availableMonths = useMemo(() => {
    if (!transactions || transactions.length === 0) return [];
    
    const months = new Set();
    transactions.forEach(t => {
      if (!t.Date) return;
      const [year, month] = t.Date.split('-');
      months.add(`${year}-${month}`);
    });
    
    return Array.from(months).sort();
  }, [transactions]);

  const [activeMonthIdx, setActiveMonthIdx] = useState(0);

  // Set initial month once months are loaded
  React.useEffect(() => {
    if (availableMonths.length > 0) {
      // Find the month with anomalies or default to the last month
      const lastMonthIdx = availableMonths.length - 1;
      setActiveMonthIdx(lastMonthIdx);
    }
  }, [availableMonths]);

  const activeMonthStr = availableMonths[activeMonthIdx] || '';
  const [activeYear, activeMonth] = useMemo(() => {
    if (!activeMonthStr) return [2026, 0];
    const [y, m] = activeMonthStr.split('-');
    return [parseInt(y), parseInt(m) - 1]; // 0-indexed month
  }, [activeMonthStr]);

  const monthName = useMemo(() => {
    return new Date(activeYear, activeMonth, 1).toLocaleString('default', { month: 'long', year: 'numeric' });
  }, [activeYear, activeMonth]);

  // Generate calendar days
  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(activeYear, activeMonth + 1, 0).getDate();
    const firstDayIndex = new Date(activeYear, activeMonth, 1).getDay(); // Day of week (0-6)
    
    const days = [];
    
    // Empty prefix cells
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ isPadding: true });
    }
    
    // Actual month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayData = dateMap[dateStr] || { total: 0, count: 0, items: [], hasAnomaly: false };
      
      days.push({
        isPadding: false,
        dayNum: d,
        date: dateStr,
        ...dayData
      });
    }
    
    return days;
  }, [activeYear, activeMonth, dateMap]);

  const handlePrevMonth = () => {
    if (activeMonthIdx > 0) {
      setActiveMonthIdx(activeMonthIdx - 1);
    }
  };

  const handleNextMonth = () => {
    if (activeMonthIdx < availableMonths.length - 1) {
      setActiveMonthIdx(activeMonthIdx + 1);
    }
  };

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  if (availableMonths.length === 0) {
    return (
      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
        No calendar dates found.
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      {/* Month Navigator Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
        <h4 style={{ fontSize: '0.9rem', color: '#ffffff', fontFamily: 'Orbitron, sans-serif' }}>
          {monthName}
        </h4>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            onClick={handlePrevMonth} 
            disabled={activeMonthIdx === 0}
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              color: activeMonthIdx === 0 ? 'var(--text-muted)' : '#ffffff',
              borderRadius: '6px',
              padding: '4px 8px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button 
            onClick={handleNextMonth} 
            disabled={activeMonthIdx === availableMonths.length - 1}
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-glass)',
              color: activeMonthIdx === availableMonths.length - 1 ? 'var(--text-muted)' : '#ffffff',
              borderRadius: '6px',
              padding: '4px 8px',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Weekday Labels Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px', marginBottom: '6px', textAlign: 'center' }}>
        {weekdays.map(d => (
          <div key={d} style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            {d}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '6px' }}>
        {calendarDays.map((day, idx) => {
          if (day.isPadding) {
            return (
              <div 
                key={`padding-${idx}`} 
                style={{ 
                  aspectRatio: '1', 
                  backgroundColor: 'rgba(255,255,255,0.005)', 
                  borderRadius: '6px',
                  border: '1px solid transparent'
                }} 
              />
            );
          }

          const hasSpend = day.total > 0;
          return (
            <div
              key={day.date}
              title={hasSpend ? `${day.count} transaction(s), Total: ₹${Math.round(day.total).toLocaleString()}` : 'No activity'}
              style={{
                aspectRatio: '1',
                backgroundColor: day.hasAnomaly ? 'rgba(255, 59, 105, 0.08)' : 'rgba(255, 255, 255, 0.015)',
                border: day.hasAnomaly 
                  ? '1px solid var(--anomaly-color)' 
                  : '1px solid var(--border-glass)',
                borderRadius: '6px',
                padding: '4px 6px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.2s ease',
                position: 'relative'
              }}
              className="clickable"
            >
              {/* Day Number */}
              <span style={{ 
                fontSize: '0.75rem', 
                fontWeight: 600, 
                color: day.hasAnomaly ? 'var(--anomaly-color)' : 'var(--text-secondary)'
              }}>
                {day.dayNum}
              </span>

              {/* Spend Aggregate */}
              {hasSpend && (
                <span style={{ 
                  fontSize: '0.65rem', 
                  fontWeight: 700, 
                  color: day.hasAnomaly ? '#f87171' : 'var(--accent-cyan)',
                  textAlign: 'right',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}>
                  ₹{Math.round(day.total) >= 1000 ? `${(day.total / 1000).toFixed(1)}k` : Math.round(day.total)}
                </span>
              )}

              {/* Anomaly Flag Corner Alert */}
              {day.hasAnomaly && (
                <AlertTriangle 
                  size={10} 
                  style={{ 
                    position: 'absolute', 
                    top: '4px', 
                    right: '4px', 
                    color: 'var(--anomaly-color)',
                    filter: 'drop-shadow(0 0 3px var(--anomaly-color))'
                  }} 
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default SpendingCalendar;
