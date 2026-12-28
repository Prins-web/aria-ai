import { getStore } from '../db/index.js';
import { AppError } from '../utils/errors.js';
import { POLICIES } from './policies.js';

const cleanDigits = (v) => String(v ?? '').replace(/\D/g, '');

/**
 * TOOL 1: get_order_details
 * Private order information is NEVER returned without valid phone_last_four verification.
 */
export async function getOrderDetails({ order_id, phone_last_four }) {
  if (!order_id || !phone_last_four) {
    throw new AppError('Both order_id and phone_last_four are required.', 400, 'VALIDATION_ERROR');
  }
  const digits = cleanDigits(phone_last_four);
  if (digits.length !== 4) {
    throw new AppError('Please provide the last 4 digits of the registered phone number.', 400, 'INVALID_PHONE');
  }
  const store = getStore();
  const order = await store.getOrderById(String(order_id).trim().toUpperCase());
  if (!order) {
    return { verified: false, found: false, message: `I could not find order ${order_id}. Please check the order ID.` };
  }
  if (order.phone_last_four !== digits) {
    return { verified: false, found: true, message: 'The last 4 phone digits do not match our records. I cannot share order details.' };
  }
  return {
    verified: true,
    found: true,
    order: {
      order_id: order.order_id,
      customer_name: order.customer_name,
      product_name: order.product_name,
      price: order.price,
      payment_type: order.payment_type,
      status: order.status,
      courier: order.courier || null,
      phone_masked: `•••• ${order.phone_last_four}`,
    },
    shipping: POLICIES.shipping.rule(order.price),
    cancellationEligible: order.status === 'Processing',
  };
}

/**
 * TOOL 2: cancel_order
 * Enforces identity verification AND current DB status in backend code.
 * Never trusts an AI-generated cancellation decision.
 */
export async function cancelOrder({ order_id, phone_last_four, verified, confirmed, customer_verified }) {
  const isVerifiedFlag = verified === true || customer_verified === true;
  const isConfirmed = confirmed === true || String(confirmed).toLowerCase() === 'yes';
  if (!isVerifiedFlag) {
    return { success: false, code: 'NOT_VERIFIED', message: 'Order cancellation requires identity verification with the last 4 phone digits first.' };
  }
  if (!isConfirmed) {
    return { success: false, code: 'CONFIRMATION_REQUIRED', message: 'Explicit customer confirmation is required before cancelling an order.' };
  }

  const store = getStore();
  const order = await store.getOrderById(String(order_id || '').trim().toUpperCase());
  if (!order) {
    return { success: false, code: 'ORDER_NOT_FOUND', message: `Order ${order_id} was not found.` };
  }

  // Re-verify phone digits against DB even when verified flag is true (defence in depth)
  if (phone_last_four && cleanDigits(phone_last_four) !== order.phone_last_four) {
    return { success: false, code: 'VERIFICATION_FAILED', message: 'Phone verification does not match this order.' };
  }

  // Fetch current status from DB and enforce policy
  if (order.status !== 'Processing') {
    return {
      success: false,
      code: 'NOT_CANCELLABLE',
      currentStatus: order.status,
      message: `Order ${order.order_id} is currently "${order.status}" and cannot be cancelled. ${POLICIES.cancellation.doorRefusal}`,
    };
  }

  const updated = await store.updateOrderStatus(order.order_id, 'Cancelled');
  return {
    success: true,
    code: 'CANCELLED',
    order_id: updated.order_id,
    status: updated.status,
    message: `Order ${updated.order_id} has been cancelled successfully.`,
  };
}

export async function listOrders(q) {
  return getStore().listOrders({ q });
}

export async function resetDemoData() {
  return getStore().reset();
}
