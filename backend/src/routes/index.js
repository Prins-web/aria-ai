import { Router } from 'express';
import * as orders from '../controllers/ordersController.js';
import * as tools from '../controllers/toolsController.js';
import * as groq from '../controllers/groqController.js';
import * as calls from '../controllers/callsController.js';
import * as handoffs from '../controllers/handoffsController.js';
import * as settings from '../controllers/settingsController.js';
import { asyncHandler } from '../utils/errors.js';
import { parseBody } from '../utils/validate.js';
import { settingsSchema } from '../services/settingsService.js';

const router = Router();

router.get('/health', orders.statusController);

// Orders
router.get('/orders', asyncHandler(orders.getOrders));
router.post('/orders/reset', asyncHandler(orders.resetOrders));

// Groq voice pipeline (key stays server-side)
router.put('/groq/key', asyncHandler(groq.putKey));
router.delete('/groq/key', asyncHandler(groq.deleteKey));
router.get('/groq/tools', groq.getToolDefinitions);
router.post('/groq/transcribe', asyncHandler(groq.transcribe));
router.post('/groq/chat', asyncHandler(groq.chat));
router.post('/groq/speak', asyncHandler(groq.speak));

// Direct tool execution & definitions (backend-authoritative)
router.get('/tools', tools.getToolDefinitions);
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
