import { useCallback, useEffect, useState } from 'react';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import LiveVoiceAgent from './pages/LiveVoiceAgent.jsx';
import ControlPanel from './pages/ControlPanel.jsx';
import OrderManagement from './pages/OrderManagement.jsx';
import CallHistory from './pages/CallHistory.jsx';
import HumanHandoff from './pages/HumanHandoff.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import { api } from './services/api.js';

const DEFAULT_SETTINGS = {
  speaking_speed: 1.0,
  tone: 'Friendly',
  voice: 'Hannah',
  language: 'Auto',
  reply_length: 'Short',
  custom_instructions: '',
};

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [callActive, setCallActive] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const { settings: data } = await api.settings();
      setSettings(data);
    } catch {
      // Keep defaults when backend is down; UI shows status on Settings page.
    }
  }, []);

  useEffect(() => { loadSettings(); }, [loadSettings]);

  // Keep sidebar call indicator synced with a live Groq voice call via DOM custom events
  useEffect(() => {
    const onStart = () => setCallActive(true);
    const onEnd = () => setCallActive(false);
    window.addEventListener('aria:call-start', onStart);
    window.addEventListener('aria:call-end', onEnd);
    return () => {
      window.removeEventListener('aria:call-start', onStart);
      window.removeEventListener('aria:call-end', onEnd);
    };
  }, []);

  return (
    <Layout page={page} setPage={setPage} callActive={callActive}>
      {page === 'dashboard' && <Dashboard onNavigate={setPage} />}
      {page === 'live' && <LiveVoiceAgent settings={settings} onNavigate={setPage} />}
      {page === 'control' && <ControlPanel settings={settings} setSettings={setSettings} callActive={callActive} onNavigate={setPage} />}
      {page === 'orders' && <OrderManagement />}
      {page === 'history' && <CallHistory />}
      {page === 'handoffs' && <HumanHandoff />}
      {page === 'settings' && <SettingsPage />}
    </Layout>
  );
}
