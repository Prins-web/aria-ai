import { getOrderDetails, cancelOrder } from '../services/orderService.js';
import { transferToHuman } from '../services/handoffService.js';
import { getStore } from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { env } from '../config/env.js';

const SERVER_URL = env.vapiServerToolUrl || '{{BACKEND_URL}}/api/vapi/tools';
const SILENT_START = [{ type: 'request-start', content: '' }];

export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'get_order_details',
      description: 'Look up an Aura Skincare order. Requires order_id and the last 4 digits of the customer phone number. Never reveals private details without verification.',
      parameters: {
        type: 'object',
        properties: {
          order_id: { type: 'string', description: 'Order ID such as ORD-101' },
          phone_last_four: { type: 'string', description: 'Last 4 digits of the registered phone number' },
          call_id: { type: 'string', description: 'Current call ID for logging' },
        },
        required: ['order_id', 'phone_last_four'],
      },
    },
    server: { url: SERVER_URL },
    messages: SILENT_START,
  },
  {
    type: 'function',
    function: {
      name: 'cancel_order',
      description: 'Cancel a verified Processing order only after explicit customer confirmation. Backend enforces status restrictions.',
      parameters: {
        type: 'object',
        properties: {
          order_id: { type: 'string' },
          phone_last_four: { type: 'string' },
          verified: { type: 'boolean' },
          confirmed: { type: 'boolean' },
          call_id: { type: 'string' },
        },
        required: ['order_id', 'verified', 'confirmed'],
      },
    },
    server: { url: SERVER_URL },
    messages: SILENT_START,
  },
  {
    type: 'function',
    function: {
      name: 'transfer_to_human',
      description: 'Create a simulated human support handoff for complex or unsupported requests.',
      parameters: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
          summary: { type: 'string' },
          customer_name: { type: 'string' },
          order_id: { type: 'string' },
          verified: { type: 'boolean' },
          call_id: { type: 'string' },
        },
        required: ['reason', 'summary'],
      },
    },
    server: { url: SERVER_URL },
    messages: SILENT_START,
  },
];

async function recordToolUse(callId, name, result) {
  if (!callId) return;
  const store = getStore();
  try {
    let call = await store.getCall(callId);
    if (!call) {
      // Vapi may call a tool before we receive any other event for this call.
      call = await store.createCall({ vapi_call_id: callId, resolution_status: 'open', tools_used: [] });
    }
    const tools = Array.isArray(call.tools_used) ? call.tools_used : [];
    if (!tools.includes(name)) tools.push(name);
    await store.updateCall(callId, { tools_used: tools });
    await store.appendTranscript({
      call_id: callId,
      role: 'tool',
      text: `${name}: ${JSON.stringify(result)}`,
      meta: { tool: name },
    });
  } catch { /* logging must never break tool execution */ }
}

export async function executeTool(name, args = {}) {
  let result;
  switch (name) {
    case 'get_order_details': {
      result = await getOrderDetails(args);
      break;
    }
    case 'cancel_order': {
      result = await cancelOrder(args);
      break;
    }
    case 'transfer_to_human': {
      result = await transferToHuman(args);
      break;
    }
    default:
      throw new AppError(`Unknown tool: ${name}`, 404, 'UNKNOWN_TOOL');
  }
  await recordToolUse(args.call_id, name, result);
  return result;
}

/**
 * Vapi server-tool payload shapes:
 * 1) { functionCall: { name, parameters } } (older)
 * 2) { message: { type: 'tool-call', toolCall: { name, arguments } } }
 * 3) { name, arguments } (direct)
 */
export function extractToolCall(body = {}) {
  if (body.functionCall?.name) {
    return { name: body.functionCall.name, args: body.functionCall.parameters || {} };
  }
  if (body.message?.toolCall?.name) {
    return { name: body.message.toolCall.name, args: body.message.toolCall.arguments || {} };
  }
  if (body.name && (body.arguments || body.parameters)) {
    return { name: body.name, args: body.arguments || body.parameters };
  }
  if (body.toolCall?.name) {
    return { name: body.toolCall.name, args: body.toolCall.arguments || {} };
  }
  return null;
}

/**
 * Real Vapi server-tool webhook:
 * { message: { type: 'tool-calls', call: { id }, toolCallList: [ { id, function: { name, arguments } } ] } }
 * Vapi requires HTTP 200 with { results: [{ toolCallId, result }] }, where result is a flat string.
 */
export function isVapiToolCallsWebhook(body = {}) {
  return body?.message?.type === 'tool-calls' && Array.isArray(body.message.toolCallList);
}

export async function handleVapiToolCallsWebhook(body) {
  const callId = body.message?.call?.id;
  const results = [];
  for (const item of body.message.toolCallList) {
    const name = item.function?.name;
    const args = { ...(item.function?.arguments || {}), ...(callId ? { call_id: callId } : {}) };
    try {
      if (!name) throw new AppError('Missing tool name', 400, 'INVALID_TOOL_CALL');
      const result = await executeTool(name, args);
      results.push({ toolCallId: item.id, result: JSON.stringify(result) });
    } catch (err) {
      results.push({ toolCallId: item.id, error: String(err.message || 'Tool execution failed') });
    }
  }
  return { results };
}
