import { listHandoffs, updateHandoffStatus, transferToHuman } from '../services/handoffService.js';

export async function list(req, res) {
  res.json({ ok: true, handoffs: await listHandoffs(req.query.status) });
}

export async function create(req, res) {
  const handoff = await transferToHuman(req.body);
  res.status(201).json({ ok: true, ...handoff });
}

export async function updateStatus(req, res) {
  const handoff = await updateHandoffStatus(req.params.id, req.body.status);
  if (!handoff) return res.status(404).json({ ok: false, error: { code: 'NOT_FOUND', message: 'Handoff not found' } });
  res.json({ ok: true, handoff });
}
