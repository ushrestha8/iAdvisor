import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../api';

// Shown only when the server runs with DEMO_MODE=true.
export default function DemoBanner() {
  const [config, setConfig] = useState(null);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE_URL}/config`)
      .then((res) => (res.ok ? res.json() : null))
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  if (!config?.demo_mode) return null;

  const handleReset = async () => {
    if (!window.confirm('Reset the demo to the original fictional roster? Changes made by anyone will be cleared.')) return;
    setIsResetting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/demo/reset`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) alert(data.error || 'Reset failed.');
      else window.location.assign('/');
    } catch {
      alert('Could not connect to the server.');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#eff6ff', borderBottom: '1px solid #bfdbfe', color: '#1e3a8a', fontSize: '0.85rem', padding: '0.6rem 1rem' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between' }}>
        <span>
          <strong>Live demo.</strong> Every student here is fictional, and the data resets whenever the server restarts.
          {' '}Try: open a High-risk student, draft an outreach email, or upload the{' '}
          <a href={`${API_BASE_URL}/demo/sample.csv`} download style={{ color: '#1d4ed8', fontWeight: 600 }}>sample CSV</a>.
          {!config.ai_email_enabled && ' (AI drafting is off, so emails use a template.)'}
        </span>
        <button
          onClick={handleReset}
          disabled={isResetting}
          style={{ background: 'white', border: '1px solid #93c5fd', color: '#1d4ed8', borderRadius: '6px', padding: '0.3rem 0.75rem', cursor: 'pointer', fontWeight: 600 }}
        >
          {isResetting ? 'Resetting...' : 'Reset demo data'}
        </button>
      </div>
    </div>
  );
}
