import { getStore } from '../db/index.js';

/** TOOL 3: transfer_to_human — creates a handoff record (simulated transfer). */
export async function transferToHuman({
  call_id,
  customer_name,
  customer_details,
  order_id,
  verified,
  reason,
  summary,
  contact,
} = {}) {
  const store = getStore();
  const handoff = await store.createHandoff({
    call_id: call_id || null,
    customer_name: customer_name || customer_details?.name || null,
    order_id: order_id || customer_details?.order_id || null,
    verified: Boolean(verified),
    reason: reason || 'Customer requested human support',
    summary: summary || null,
    contact: contact || null,
    status: 'pending',
  });

  if (call_id) {
    await store.updateCall(call_id, {
      human_handoff_status: 'pending',
      resolution_status: 'handoff',
    }).catch(() => {});
  }

  return {
    success: true,
    handoff_id: handoff.id,
    status: handoff.status,
    message: 'A human support request has been created. Our team will follow up shortly. This is a simulated handoff, not a live telephone transfer.',
  };
}

export const listHandoffs = (status) => getStore().listHandoffs({ status });
export const updateHandoffStatus = (id, status) => getStore().updateHandoff(id, { status });
