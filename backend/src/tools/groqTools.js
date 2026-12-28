import { getOrderDetails, cancelOrder } from '../services/orderService.js';
import { transferToHuman } from '../services/handoffService.js';
import { getStore } from '../db/index.js';
import { AppError } from '../utils/errors.js';

// Groq / OpenAI-compatible function tool schemas. All execution stays on the server.
export const GROQ_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_order_details',
      description: 'Look up an Aura Skincare order. Requires order_id and phone_last_four. Never reveals private details without verification.',
      parameters: {
        type: 'object',
        properties: {
          order_id: { type: 'string', description: 'Order ID such as ORD-101' },
          phone_last_four: { type: 'string', description: 'Last 4 digits of the registered phone number' },
        },
        required: ['order_id', 'phone_last_four'],
      },
    },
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
        },
        required: ['order_id', 'verified', 'confirmed'],
      },
    },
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
        },
        required: ['reason', 'summary'],
      },
    },
  },
];

export const TOOL_NAMES = GROQ_TOOLS.map((t) => t.function.name);

export async function recordToolUse(callId, name, result) {
  if (!callId) return;
  const store = getStore();
  try {
    let call = await store.getCall(callId);
    if (!call) {
      call = await store.createCall({ id: callId, groq_call_id: callId, resolution_status: 'open', tools_used: [] });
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
    case 'get_order_details':
      result = await getOrderDetails(args);
      break;
    case 'cancel_order':
      result = await cancelOrder(args);
      break;
    case 'transfer_to_human':
      result = await transferToHuman(args);
      break;
    default:
      throw new AppError(`Unknown tool: ${name}`, 404, 'UNKNOWN_TOOL');
  }
  await recordToolUse(args.call_id || args.groq_call_id, name, result);
  return result;
}

/** Extracts a tool call from direct REST wrappers and legacy payload shapes. */
export function extractToolCall(body = {}) {
  if (body.functionCall?.name) {
    return { name: body.functionCall.name, args: body.functionCall.parameters || {} };
  }
  if (body.toolCall?.name) {
    return { name: body.toolCall.name, args: body.toolCall.arguments || {} };
  }
  if (body.name && (body.arguments || body.parameters)) {
    return { name: body.name, args: body.arguments || body.parameters };
  }
  return null;
}
