import { Router } from 'express';
import * as orders from '../controllers/ordersController.js';
import * as tools from '../controllers/toolsController.js';
import * as calls from '../controllers/callsController.js';
import * as handoffs from '../controllers/handoffsController.js';
import * as settings from '../controllers/settingsController.js';
import { asyncHandler } from '../utils/errors.js';
import { parseBody } from '../utils/validate.js';
import { settingsSchema } from '../services/settingsService.js';
import { vapiWebhookAuth } from '../middleware/vapiAuth.js';

const router = Router();

router.get('/health', orders.statusController);

// Orders
router.get('/orders', asyncHandler(orders.getOrders));
router.post('/orders/reset', asyncHandler(orders.resetOrders));

// Tools (also called by Vapi server-tool mechanism)
router.get('/vapi/tools', tools.getToolDefinitions);
router.post('/vapi/tools', vapiWebhookAuth, asyncHandler(tools.invokeTool));

// Direct tool wrappers for testing / UI
router.post('/tools/:name', asyncHandler(tools.invokeNamedTool));

// Calls & analytics
router.get('/analytics', asyncHandler(calls.getAnalytics));
router.get('/calls', asyncHandler(calls.listCalls));
router.post('/calls', asyncHandler(calls.createCall));
router.get('/calls/:id', asyncHandler(calls.getCall));
router.patch('/calls/:id', asyncHandler(calls.updateCall));
router.post('/calls/:id/transcripts', asyncHandler(calls.appendTranscript));

// Handoffs
router.get('/handoffs', asyncHandler(handoffs.list));
router.post('/handoffs', asyncHandler(handoffs.create));
router.patch('/handoffs/:id', asyncHandler(handoffs.updateStatus));

// Settings
router.get('/settings', asyncHandler(settings.get));
router.put('/settings', asyncHandler((req, res) => {
  req.body = parseBody(settingsSchema, req.body);
  return settings.save(req, res);
}));
router.post('/settings/reset', asyncHandler(settings.reset));

export default router;
