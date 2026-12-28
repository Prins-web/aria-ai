import { getSettings, saveSettings, resetSettings } from '../services/settingsService.js';

export async function get(_req, res) {
  res.json({ ok: true, settings: await getSettings() });
}

export async function save(req, res) {
  const settings = await saveSettings(req.body);
  res.json({ ok: true, settings });
}

export async function reset(_req, res) {
  const settings = await resetSettings();
  res.json({ ok: true, settings, message: 'Default agent settings restored.' });
}
