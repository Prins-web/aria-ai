import { listOrders, resetDemoData, getOrderDetails, cancelOrder } from '../services/orderService.js';
import { checkDbConnection } from '../db/index.js';
import { configStatus } from '../config/env.js';

export async function getOrders(req, res) {
  res.json({ ok: true, orders: await listOrders(req.query.q) });
}

export async function resetOrders(_req, res) {
  await resetDemoData();
  res.json({ ok: true, message: 'Demo data restored to the 6 original orders.', orders: await listOrders() });
}

export async function verifyOrder(req, res) {
  const result = await getOrderDetails(req.body);
  res.json({ ok: true, ...result });
}

export async function cancelOrderController(req, res) {
  const result = await cancelOrder(req.body);
  res.status(result.success ? 200 : 409).json({ ok: result.success, ...result });
}

export async function statusController(_req, res) {
  const db = await checkDbConnection();
  res.json({
    ok: true,
    service: 'ARIA Backend',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    config: configStatus(),
    database: db,
  });
}
