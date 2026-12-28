// UI display copy of Aura Skincare policies. Authoritative enforcement lives in
// backend/src/services/policies.js and backend/src/services/orderService.js.
export const POLICIES = {
  shipping: { message: 'Free shipping for orders of ₹499 or above. ₹50 below ₹499. Delivery within 3–5 business days.' },
  returns: { message: 'Returns accepted within 7 days of delivery. Products must be unopened, unused, and in original packaging.' },
  damaged: { message: 'Report damaged products within 48 hours with photos. We verify and arrange a replacement.' },
  cancellation: { message: 'Only Processing orders can be cancelled. Shipped and Out for Delivery cannot be cancelled; customers can refuse delivery at the door.' },
  cod: { message: 'Cash on Delivery available up to ₹2,500. Pay by cash or UPI at delivery.' },
  discounts: { message: 'Only manager-authorized custom offers. Aria never invents or promises discounts.' },
  medical: { message: 'No medical advice. Recommend consulting a doctor or dermatologist.' },
};
