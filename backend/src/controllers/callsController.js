import * as calls from '../services/callService.js';

export async function listCalls(req, res) {
  res.json({ ok: true, calls: await calls.listCalls(req.query) });
}

export async function getCall(req, res) {
  const data = await calls.getCallWithTranscript(req.params.id);
  if (!data) return res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Call not found' } });
  res.json({ ok: true, call: data });
}

export async function createCall(req, res) {
  const call = await calls.createCall(req.body);
  res.status(201).json({ ok: true, call });
}

export async function updateCall(req, res) {
  const call = await calls.updateCall(req.params.id, req.body);
  if (!call) return res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Call not found' } });
  res.json({ ok: true, call });
}

export async function appendTranscript(req, res) {
  const entry = await calls.appendTranscript({ ...req.body, call_id: req.params.id });
  res.status(201).json({ ok: true, entry });
}

export async function getAnalytics(_req, res) {
  res.json({ ok: true, analytics: await calls.getAnalytics() });
}
