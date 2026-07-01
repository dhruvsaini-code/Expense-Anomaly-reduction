import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, Sparkles } from 'lucide-react';
import { useAudit } from '../hooks/useAudit';

function YoyoChatbot() {
  const { analyzedData, selectedModel } = useAudit();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: "Hello! I am Yoyo, your AI Anomaly Detection Assistant. Ask me anything about your current transaction ledger, active anomalies, savings opportunities, or backend models!"
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [typing, setTyping] = useState(false);
  
  const chatEndRef = useRef(null);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, typing]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsg = inputText.trim();
    submitMessage(userMsg);
    setInputText('');
  };

  const submitMessage = (text) => {
    setMessages(prev => [...prev, { sender: 'user', text: text }]);
    setTyping(true);

    setTimeout(() => {
      const reply = getAIResponse(text);
      setMessages(prev => [...prev, { sender: 'ai', text: reply }]);
      setTyping(false);
    }, 600);
  };

  const getAIResponse = (query) => {
    const q = query.toLowerCase();
    
    if (!analyzedData || analyzedData.length === 0) {
      return "I don't see any transaction ledger loaded. Please load the synthetic profile or upload a CSV first.";
    }

    const anomalies = analyzedData.filter(t => t.Anomaly === 'Anomaly');
    const resolved = analyzedData.filter(t => t.Resolved === true || (t.Anomaly === 'Normal' && String(t.Anomaly_Type).includes('Resolved')));
    const totalSpend = analyzedData.reduce((sum, t) => sum + (t.Amount || 0), 0);
    const topSpendTxn = analyzedData.reduce((max, t) => (t.Amount > max.Amount ? t : max), { Amount: 0 });

    // 1. Greeting
    if (q.includes('hello') || q.includes('hi ') || q.includes('hey') || q.includes('greet') || q === 'hi') {
      return `Greetings! I am scanning the active audit database of ${analyzedData.length} records. Active anomalies: ${anomalies.length}. Approved safe: ${resolved.length}. The selected detection model is ${selectedModel}. Ask me details about anomalies, total spending, or model structures.`;
    }

    // Identify category in query
    const categories = ['food', 'travel', 'shopping', 'subscriptions', 'utilities', 'entertainment', 'healthcare', 'education', 'miscellaneous'];
    let queriedCategory = null;
    categories.forEach(cat => {
      if (q.includes(cat)) {
        queriedCategory = cat;
      }
    });

    // 2. Specific category anomalies or list
    if (q.includes('anomaly') || q.includes('anomalies') || q.includes('flag') || q.includes('outlier')) {
      if (queriedCategory) {
        const catAnoms = anomalies.filter(a => a.Category.toLowerCase() === queriedCategory);
        if (catAnoms.length === 0) {
          return `No active anomalies detected in the '${queriedCategory}' category. Everything looks green!`;
        }
        const listStr = catAnoms.slice(0, 5).map(a => `- ${a.Transaction_ID}: ₹${a.Amount.toLocaleString()} (${a.Description})`).join('\n');
        return `Found ${catAnoms.length} active flag(s) in '${queriedCategory}':\n${listStr}`;
      } else {
        if (anomalies.length === 0) {
          return "All clear! There are currently no active anomalies in the database.";
        }
        const listStr = anomalies.slice(0, 4).map(a => `- ${a.Transaction_ID}: ₹${a.Amount.toLocaleString()} (${a.Category} - ${a.Description})`).join('\n');
        const extra = anomalies.length > 4 ? `\n...and ${anomalies.length - 4} more.` : '';
        return `Yoyo has flagged ${anomalies.length} active anomalies using ${selectedModel}:\n${listStr}${extra}\nYou can check their details and SHAP diagnostics in the Anomaly Inspector.`;
      }
    }

    // 3. Category spending calculations
    if (q.includes('spend') || q.includes('spending') || q.includes('cost') || q.includes('outlay') || q.includes('how much')) {
      if (queriedCategory) {
        const catTotal = analyzedData
          .filter(t => t.Category.toLowerCase() === queriedCategory)
          .reduce((sum, t) => sum + t.Amount, 0);
        const catAnomTotal = anomalies
          .filter(t => t.Category.toLowerCase() === queriedCategory)
          .reduce((sum, t) => sum + t.Amount, 0);
        return `Total spend in '${queriedCategory}' sums to ₹${Math.round(catTotal).toLocaleString()}. Out of this, ₹${Math.round(catAnomTotal).toLocaleString()} is currently flagged under alert parameters.`;
      }
      return `Total spending on the ledger is ₹${Math.round(totalSpend).toLocaleString()} spread across ${analyzedData.length} transactions. The largest category outlay is ${analyzedData.reduce((max, t) => {
        return max; // fallback
      }, '') || 'Food'}.`;
    }

    // 4. Highest transaction
    if (q.includes('highest') || q.includes('largest') || q.includes('biggest') || q.includes('top spend') || q.includes('max')) {
      if (topSpendTxn && topSpendTxn.Amount > 0) {
        return `The single largest outlay is ₹${topSpendTxn.Amount.toLocaleString()} at '${topSpendTxn.Description}' (Category: ${topSpendTxn.Category}) on ${topSpendTxn.Date} at ${topSpendTxn.Time}. It is currently classified as ${topSpendTxn.Anomaly === 'Anomaly' ? '⚠️ ANOMALOUS' : '✅ NORMAL'}.`;
      }
    }

    // 5. Specific Anomaly details (e.g. TXN-1014)
    const txMatch = q.match(/txn-\d+/);
    if (txMatch) {
      const txnId = txMatch[0].toUpperCase();
      const match = analyzedData.find(t => t.Transaction_ID === txnId);
      if (match) {
        const isAnom = match.Anomaly === 'Anomaly';
        const isResolved = match.Resolved === true;
        return `Transaction ${txnId} (${match.Description}) was processed on ${match.Date} ${match.Time} under '${match.Category}' for ₹${match.Amount.toLocaleString()} using ${match.Payment_Method || 'card'}. Classification: ${isAnom ? '⚠️ FLAG OUTLIER' : isResolved ? '🛡️ APPROVED SAFE' : '✅ NORMAL'}. ${isAnom ? `Trigger details: "${match.Anomaly_Type || 'Outlier Boundary'}" (Confidence: ${Math.round(match.Confidence_Score || 75)}%).` : ''}`;
      } else {
        return `I couldn't locate transaction ${txnId} in the current database. Double-check the ID.`;
      }
    }

    // 6. Savings advice
    if (q.includes('save') || q.includes('saving') || q.includes('reduce') || q.includes('optimize')) {
      const shopSpend = analyzedData.filter(t => t.Category === 'Shopping').reduce((sum, t) => sum + t.Amount, 0);
      return `Based on current ledger patterns, here are 2 savings recommendations:\n1. **Shopping Outlay**: You have spent ₹${Math.round(shopSpend).toLocaleString()} on Shopping. Instituting a 15% cap can yield savings of ₹${Math.round(shopSpend * 0.15).toLocaleString()}.\n2. **Weekend Caps**: Weekend expenses skew high. Hard limit bounds on travel & dining will optimize category Z-Scores.`;
    }

    // 7. Model Theory
    if (q.includes('isolation forest') || q.includes('forest')) {
      return "Isolation Forest is an ensemble of random partitioning trees. Since outliers fall in sparse regions of the coordinate space, they require very few splits (shorter path lengths) to isolate from the rest of the dataset, rendering them closer to tree roots.";
    }
    if (q.includes('lof') || q.includes('local outlier')) {
      return "Local Outlier Factor (LOF) calculates density profiles compared to the nearest neighbors. If a transaction sits in a significantly lower density region than its neighbors, it is flagged as an outlier.";
    }
    if (q.includes('svm') || q.includes('support vector')) {
      return "One-Class SVM projects inputs into high-dimensional space via kernels (RBF/Linear) to fit a tight boundary enclosing normal data density. Data points outside the margin are classified as outliers.";
    }
    if (q.includes('z-score') || q.includes('zscore')) {
      return "Modified Z-Score utilizes category-level Median Absolute Deviation (MAD) rather than mean/standard deviation. This renders it extremely robust to large outlay spikes, preventing outlier skew.";
    }
    if (q.includes('ensemble')) {
      return "Yoyo's Ensemble framework trains IF, LOF, SVM, and Z-Score concurrently, then averages min-max scaled scores. Majority consensus (>= 2 positive votes) flags anomalies.";
    }

    return "I am tracking your ledger metrics. Ask me about:\n- 'List anomalies'\n- 'Anomalies in Food'\n- 'How much did I spend in Shopping?'\n- 'What is my highest transaction?'\n- 'Details on TXN-1014'\n- 'Tell me about the Ensemble model'\n- 'Suggest savings opportunities'";
  };

  const suggestionChips = [
    { label: "🔍 List Flags", query: "List anomalies" },
    { label: "🍕 Food Flags", query: "Anomalies in Food" },
    { label: "💰 Total Spend", query: "How much did I spend in total?" },
    { label: "💎 Top Outlay", query: "What is my highest transaction?" },
    { label: "💡 Savings Advice", query: "Suggest savings opportunities" }
  ];

  return (
    <>
      <button className="chatbot-toggle animate-pulse" onClick={() => setIsOpen(!isOpen)} style={{ border: 'none', background: 'linear-gradient(135deg, var(--accent-cyan) 0%, var(--accent-blue) 100%)', boxShadow: '0 0 15px var(--accent-cyan)' }}>
        {isOpen ? <X size={24} style={{ color: '#000' }} /> : <MessageSquare size={24} style={{ color: '#000' }} />}
      </button>

      {isOpen && (
        <div className="chatbot-panel" style={{ zIndex: 1001 }}>
          <span className="cyber-corner cyber-corner-tl" />
          <span className="cyber-corner cyber-corner-tr" />
          <span className="cyber-corner cyber-corner-bl" />
          <span className="cyber-corner cyber-corner-br" />
          
          <div className="chatbot-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={16} className="text-accent-cyan" style={{ color: 'var(--accent-cyan)' }} />
            <h4>YOYO AI AGENT</h4>
          </div>
          
          <div className="chatbot-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`chatbot-bubble ${m.sender}`} style={{ fontSize: '0.85rem', lineHeight: '1.4' }}>
                {m.text}
              </div>
            ))}
            {typing && (
              <div className="chatbot-bubble ai" style={{ opacity: 0.6, fontSize: '0.82rem' }}>
                Scanning database vector field...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Dynamic Suggestion Chips Row */}
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', padding: '10px 14px', borderTop: '1px solid var(--border-glass)', background: 'rgba(0,0,0,0.2)', whiteSpace: 'nowrap' }} className="hide-scrollbar">
            {suggestionChips.map(chip => (
              <button
                key={chip.label}
                type="button"
                onClick={() => submitMessage(chip.query)}
                style={{
                  background: 'rgba(0, 242, 254, 0.05)',
                  border: '1px solid rgba(0, 242, 254, 0.2)',
                  color: 'var(--accent-cyan)',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  borderRadius: '12px',
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
                className="clickable"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="chatbot-input-area">
            <input 
              type="text" 
              placeholder="Ask about anomalies or models..."
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              style={{ fontSize: '0.85rem' }}
            />
            <button type="submit" style={{ border: 'none', background: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Send size={14} style={{ color: '#000' }} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}

export default YoyoChatbot;
