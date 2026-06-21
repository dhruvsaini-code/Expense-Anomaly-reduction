import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, Sparkles } from 'lucide-react';
import { useAudit } from '../hooks/useAudit';

function AegisChatbot() {
  const { analyzedData, selectedModel } = useAudit();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'ai',
      text: "Hello! I am Aegis, your AI Financial Intelligence Assistant. Ask me anything about your current transaction ledger, active anomalies, savings opportunities, or backend models!"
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
    setMessages(prev => [...prev, { sender: 'user', text: userMsg }]);
    setInputText('');
    setTyping(true);

    setTimeout(() => {
      const reply = getAIResponse(userMsg);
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
    const totalSpend = analyzedData.reduce((sum, t) => sum + (t.Amount || 0), 0);
    const topSpend = analyzedData.reduce((max, t) => Math.max(max, t.Amount || 0), 0);

    // 1. Greet
    if (q.includes('hello') || q.includes('hi ') || q.includes('hey') || q.includes('greet')) {
      return `Greetings! I am scanning the active audit database comprising ${analyzedData.length} records. There are currently ${anomalies.length} flagged anomalies using the ${selectedModel} algorithm. Ask me details about these flags, total spends, or model theory.`;
    }

    // 2. Explain anomalies list
    if (q.includes('list') || q.includes('show anomalies') || q.includes('what are the anomalies')) {
      if (anomalies.length === 0) {
        return "Excellent news: the active dataset contains zero anomalies! All transactions are normal.";
      }
      const listStr = anomalies.slice(0, 3).map(a => `- ${a.Transaction_ID}: ₹${a.Amount.toLocaleString()} (${a.Category})`).join('\n');
      const extra = anomalies.length > 3 ? `\n...and ${anomalies.length - 3} more.` : '';
      return `Here are the top flagged anomalies:\n${listStr}${extra}\nYou can inspect their SHAP charts in the Flagged Expense Inspector tab.`;
    }

    // 3. Specific Anomaly details
    const txMatch = q.match(/txn-\d+/);
    if (txMatch) {
      const txnId = txMatch[0].toUpperCase();
      const match = analyzedData.find(t => t.Transaction_ID === txnId);
      if (match) {
        const isAnom = match.Anomaly === 'Anomaly';
        return `Transaction ${txnId} (${match.Description}) was processed on ${match.Date} ${match.Time} under '${match.Category}' for ₹${match.Amount.toLocaleString()} using ${match.Payment_Method || 'card'}. Classification: ${isAnom ? '⚠️ FLAG OUTLIER' : '✅ NORMAL'}. ${isAnom ? `Detection trigger: "${match.Anomaly_Type || 'Outlier Boundary'}" with a confidence index of ${Math.round(match.Confidence_Score || 75)}%.` : ''}`;
      } else {
        return `I couldn't locate transaction ${txnId} in the current database. Double-check the ID.`;
      }
    }

    // 4. Summarize spending
    if (q.includes('spending') || q.includes('spend') || q.includes('total') || q.includes('summary')) {
      return `Total spending on this ledger sums to ₹${Math.round(totalSpend).toLocaleString()} spread across ${analyzedData.length} items. The largest single purchase is ₹${topSpend.toLocaleString()} (Merchant: ${analyzedData.find(t => t.Amount === topSpend)?.Description || 'N/A'}).`;
    }

    // 5. Savings advice
    if (q.includes('save') || q.includes('saving') || q.includes('reduce') || q.includes('optimize')) {
      const shopSpend = analyzedData.filter(t => t.Category === 'Shopping').reduce((sum, t) => sum + t.Amount, 0);
      const foodSpend = analyzedData.filter(t => t.Category === 'Food').reduce((sum, t) => sum + t.Amount, 0);
      
      return `Based on transaction trends, here are 2 key optimization opportunities:\n1. **Shopping Budget**: You spend ₹${Math.round(shopSpend).toLocaleString()} on Shopping. Cutting this by 15% saves ₹${Math.round(shopSpend * 0.15).toLocaleString()}.\n2. **Weekend Caps**: Weekend outlays are historically elevated. Setting rigid weekend limits will curb category exceptions.`;
    }

    // 6. Model Theory
    if (q.includes('isolation forest') || q.includes('forest')) {
      return "Isolation Forest is an unsupervised tree ensemble. It isolates anomalies by building random partition trees. Outliers are isolated closer to the root (requiring fewer splits) than normal clusters, yielding shorter path lengths.";
    }
    if (q.includes('lof') || q.includes('local outlier')) {
      return "Local Outlier Factor (LOF) is a density-based algorithm. It measures the density of a transaction relative to its 20 nearest neighbors. Sparse regions indicate anomalies, capturing joint deviations of amounts and hours.";
    }
    if (q.includes('svm') || q.includes('support vector')) {
      return "One-Class SVM projects inputs into high-dimensional space using kernels (RBF/Poly) to define a boundary around normal data density. Outliers fall outside this boundary. Simulated upgrade unlocks it.";
    }
    if (q.includes('z-score') || q.includes('zscore')) {
      return "Modified Z-Score checks deviation using Median Absolute Deviation (MAD). It is highly robust to extreme outliers, protecting the threshold from being skewed by single huge spend spikes.";
    }
    if (q.includes('ensemble')) {
      return "Aegis' Ensemble method trains and runs all 4 models. A unified anomaly score is calculated using min-max scaled averages. Classification is determined by majority vote (>= 2 flags).";
    }

    return "I am tracking your ledger metrics. Ask me about:\n- 'List anomalies'\n- 'How much did I spend?'\n- 'Details on TXN-1014'\n- 'Tell me about the Ensemble model'\n- 'Suggest savings opportunities'";
  };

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
            <h4>AEGIS AI AGENT</h4>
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

export default AegisChatbot;
