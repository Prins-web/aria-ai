import {
  executeTool, extractToolCall, TOOL_DEFINITIONS,
  isVapiToolCallsWebhook, handleVapiToolCallsWebhook,
} from '../tools/vapiTools.js';
import { AppError } from '../utils/errors.js';

export function getToolDefinitions(_req, res) {
  res.json({ ok: true, tools: TOOL_DEFINITIONS });
}

export async function invokeTool(req, res) {
  // Official Vapi `tool-calls` webhook — always respond 200 with { results }.
  if (isVapiToolCallsWebhook(req.body)) {
    return res.status(200).json(await handleVapiToolCallsWebhook(req.body));
  }
  const call = extractToolCall(req.body);
  if (!call) {
    throw new AppError('No valid tool call found in request body', 400, 'INVALID_TOOL_CALL');
  }
  const result = await executeTool(call.name, call.args);
  res.json({ ok: result.success !== false, tool: call.name, result });
}

/** Direct REST wrappers: /api/tools/:name with plain argument objects */
export async function invokeNamedTool(req, res) {
  const result = await executeTool(req.params.name, req.body || {});
  const blocked = ['NOT_CANCELLABLE', 'NOT_VERIFIED', 'CONFIRMATION_REQUIRED', 'VERIFICATION_FAILED'].includes(result.code);
  const status = blocked ? 409 : req.params.name === 'transfer_to_human' ? 201 : 200;
  res.status(status).json({ ok: result.success !== false, tool: req.params.name, result });
}
