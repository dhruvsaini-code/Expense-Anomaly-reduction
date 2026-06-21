import React from 'react';

const RiskGauge = ({ value, label, size = 120, strokeWidth = 8, color = 'var(--accent-cyan)' }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const clampedValue = Math.max(0, Math.min(100, value));
  // Stroke offset calculated to show the filled portion
  const strokeDashoffset = circumference - (clampedValue / 100) * circumference;

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        {/* SVG Circle Grid */}
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          {/* Background circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.03)"
            strokeWidth={strokeWidth}
          />
          {/* Animated active path circle */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 0.8s ease-out, stroke 0.5s ease',
              filter: `drop-shadow(0 0 4px ${color})`
            }}
          />
        </svg>
        {/* Center overlay label */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none'
        }}>
          <span style={{
            fontSize: `${size * 0.18}px`,
            fontWeight: 800,
            color: '#ffffff',
            fontFamily: 'Orbitron, sans-serif'
          }}>
            {Math.round(clampedValue)}%
          </span>
        </div>
      </div>
      {label && (
        <span style={{
          marginTop: '10px',
          fontSize: '0.78rem',
          fontWeight: 700,
          color: 'var(--text-secondary)',
          textTransform: 'uppercase',
          letterSpacing: '0.04em'
        }}>
          {label}
        </span>
      )}
    </div>
  );
};

export default RiskGauge;
