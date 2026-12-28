// Aura Skincare business policies — enforced server-side.
// These are authoritative; assistant prompts reference them but never decide outcomes.

export const POLICIES = {
  shipping: {
    freeThresholdInr: 499,
    flatFeeInr: 50,
    deliveryBusinessDays: '3–5 business days',
    rule(orderPrice = 0) {
      const shipping = Number(orderPrice) >= 499 ? 0 : 50;
      return {
        shippingFee: shipping,
        freeShipping: shipping === 0,
        message: shipping === 0
          ? 'Shipping is free on orders of ₹499 or above. Delivery usually takes 3–5 business days.'
          : 'Shipping is ₹50 for orders below ₹499. Orders of ₹499 or above ship free. Delivery usually takes 3–5 business days.',
      };
    },
  },
  returns: {
    windowDays: 7,
    conditions: ['Unopened', 'Unused', 'Original packaging required'],
    message: 'Returns are accepted within 7 days of delivery, provided the product is unopened, unused, and in its original packaging.',
  },
  damaged: {
    reportWithinHours: 48,
    photosRequired: true,
    procedure: 'Report the damage within 48 hours of delivery with clear photos of the product and packaging. Our team verifies the photos and arranges a replacement.',
    message: 'Please report damaged products within 48 hours of delivery and share photos of the item and packaging. Once verified, we arrange a replacement.',
  },
  cancellation: {
    allowedStatuses: ['Processing'],
    nonCancellableStatuses: ['Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'],
    doorRefusal: 'If an order is already Shipped or Out for Delivery, you may refuse delivery at the door.',
    message: 'Only Processing orders can be cancelled. Shipped and Out for Delivery orders cannot be cancelled, but you can refuse delivery at the door.',
  },
  cod: {
    maxOrderValueInr: 2500,
    paymentModes: ['Cash', 'UPI'],
    rule(orderPrice) {
      const available = Number(orderPrice) <= 2500;
      return {
        available,
        message: available
          ? 'Cash on Delivery is available up to ₹2,500. You can pay by cash or UPI at delivery.'
          : 'Cash on Delivery is available only up to ₹2,500, so this order requires prepaid payment.',
      };
    },
  },
  discounts: {
    message: 'Custom discounts and offers are only available when authorised by a manager. I cannot apply or promise discounts myself; I can connect you with human support.',
  },
  medical: {
    message: 'I cannot provide medical advice. Please consult a qualified doctor or dermatologist for medical concerns.',
  },
};

export function classifyPolicyTopic(text) {
  if (!text) return null;
  const t = String(text).toLowerCase();
  if (/medical|doctor|dermatolog|allergy|rash|acne|\bcure\b|prescri|skin condition|medicine|treatment|side effect|chemical burn|itch/.test(t)) return 'medical';
  if (/discount|coupon|offer|promo|sale|deal|price drop|free gift/.test(t)) return 'discounts';
  if (/damag|broken|crack|leak|shatter|spoilt|defect/.test(t)) return 'damaged';
  if (/return|refund|exchange|send back/.test(t)) return 'returns';
  if (/cancel|stop order/.test(t)) return 'cancellation';
  if (/cod|cash on delivery|cash or upi|pay at door/.test(t)) return 'cod';
  if (/ship|deliver|courier|track|dispatch|when will|free/.test(t)) return 'shipping';
  return null;
}

export function getPolicyResponse(text, orderPrice) {
  const topic = classifyPolicyTopic(text);
  if (!topic) return null;
  switch (topic) {
    case 'shipping': return { topic, ...POLICIES.shipping.rule(orderPrice ?? 699) };
    case 'returns': return { topic, ...POLICIES.returns };
    case 'damaged': return { topic, ...POLICIES.damaged };
    case 'cancellation': return { topic, ...POLICIES.cancellation };
    case 'cod': return { topic, ...POLICIES.cod.rule(orderPrice ?? 699) };
    case 'discounts': return { topic, ...POLICIES.discounts };
    case 'medical': return { topic, ...POLICIES.medical };
    default: return null;
  }
}
