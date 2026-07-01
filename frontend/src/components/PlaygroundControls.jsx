import React, { useState } from 'react';
import { Activity, ShieldAlert, RotateCcw, Plus, Sparkles, Sliders } from 'lucide-react';

function PlaygroundControls({ onInjectSpike, onInjectBurst, onReset, hasInjected, onInjectCustom }) {
  const [isOpen, setIsOpen] = useState(false);
  const [amount, setAmount] = useState('15000');
  const [category, setCategory] = useState('Food');
  const [description, setDescription] = useState('Unusual Midnight Feast');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [time, setTime] = useState('02:30');
  const [paymentMethod, setPaymentMethod] = useState('Credit Card');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
      alert('Please enter a valid amount.');
      return;
    }
    
    onInjectCustom({
      amount: parseFloat(amount),
      category,
      description,
      date,
      time,
      paymentMethod
    });
  };

  return (
    <div className="glass-card" style={{ borderColor: 'rgba(0, 242, 254, 0.15)', background: 'rgba(0, 242, 254, 0.01)', marginBottom: '24px' }}>
      <span className="cyber-corner cyber-corner-tl" />
      <span className="cyber-corner cyber-corner-tr" />
      <span className="cyber-corner cyber-corner-bl" />
      <span className="cyber-corner cyber-corner-br" />
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '10px' }}>
        <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
          <Activity size={18} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} /> 🧪 Simulation & What-If Playground
        </h3>
        
        <button 
          className="btn-secondary" 
          onClick={() => setIsOpen(!isOpen)}
          style={{ padding: '6px 12px', fontSize: '0.75rem', gap: '6px' }}
        >
          <Sliders size={12} />
          <span>{isOpen ? 'Close Custom Form' : 'Configure Custom Anomaly'}</span>
        </button>
      </div>
      
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginBottom: '16px', lineHeight: 1.4 }}>
        Observe how the machine learning classifiers partition and flag anomalies instantly. Inject preset anomalies or define your own coordinates.
      </p>

      {/* Collapsible Form */}
      {isOpen && (
        <form onSubmit={handleSubmit} style={{ background: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-glass)', padding: '16px', borderRadius: '10px', marginBottom: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '12px', marginBottom: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Amount (₹)</label>
              <input 
                type="number" 
                className="form-input" 
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 5000"
                required
              />
            </div>
            
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Category</label>
              <select 
                className="form-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Food">Food</option>
                <option value="Travel">Travel</option>
                <option value="Shopping">Shopping</option>
                <option value="Subscriptions">Subscriptions</option>
                <option value="Utilities">Utilities</option>
                <option value="Entertainment">Entertainment</option>
                <option value="Healthcare">Healthcare</option>
                <option value="Education">Education</option>
                <option value="Miscellaneous">Miscellaneous</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Description / Merchant</label>
              <input 
                type="text" 
                className="form-input" 
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Merchant name"
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Date</label>
              <input 
                type="date" 
                className="form-input" 
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Time</label>
              <input 
                type="time" 
                className="form-input" 
                value={time}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Payment Method</label>
              <select 
                className="form-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="Credit Card">Credit Card</option>
                <option value="Debit Card">Debit Card</option>
                <option value="UPI">UPI</option>
                <option value="Net Banking">Net Banking</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ width: '100%', padding: '8px 16px', fontSize: '0.8rem', justifyContent: 'center' }}
          >
            <Plus size={14} style={{ strokeWidth: 3 }} />
            <span>Simulate & Inject Transaction</span>
          </button>
        </form>
      )}
      
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 700 }}>Quick Presets:</span>
        <button className="btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 12px' }} onClick={onInjectSpike}>
          💥 Food Spike (₹125,000)
        </button>
        <button className="btn-secondary" style={{ fontSize: '0.78rem', padding: '6px 12px' }} onClick={onInjectBurst}>
          <ShieldAlert size={12} style={{ color: 'var(--anomaly-color)' }} /> Fraud Burst
        </button>
        {hasInjected && (
          <button className="btn-primary" style={{ fontSize: '0.78rem', padding: '6px 12px', background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.25)', color: '#f87171', boxShadow: 'none' }} onClick={onReset}>
            <RotateCcw size={12} /> Clear Simulator
          </button>
        )}
      </div>
    </div>
  );
}

export default PlaygroundControls;
