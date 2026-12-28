// Real Vapi assistant configuration derived from saved ARIA settings.
// Verified against Vapi docs: Vapi Voices V2, Deepgram Nova 3 multi-language STT,
// function tools via server URL, silence timeout, and customer.speech.timeout hooks.

export const ARIA_PERSONALITY = `You are Aria, a friendly, intelligent and professional customer support assistant for Aura Skincare.

Speak naturally and politely. Keep answers short and clear. Understand English, Hindi and Hinglish.
Always follow the company's business policies.
Never invent order information, discounts, delivery dates or refund approvals.
Verify customers before revealing private order details.
Ask for confirmation before cancelling an order.
Transfer complicated or unsupported requests to human support.
Never provide medical advice.
Your main responsibility is to help Aura Skincare customers with orders, shipping, returns and product-related support.`;

export const VOICES = [
  {
    id: 'Naina',
    label: 'Naina',
    accent: 'Indian American · Female',
    description: 'Warm, natural, Hindi & Hinglish friendly',
    sample: 'Namaste! I am Aria from Aura Skincare. How may I help you today?',
  },
  {
    id: 'Sagar',
    label: 'Sagar',
    accent: 'Indian American · Male',
    description: 'Calm, professional, multilingual',
    sample: 'Hello, I am Aria from Aura Skincare. Let me help with your order.',
  },
  {
    id: 'Layla',
    label: 'Layla',
    accent: 'American · Female',
    description: 'Bright, friendly, English-focused',
    sample: 'Hi there! I am Aria from Aura Skincare. What can I do for you?',
  },
];

export const POLICY_TEXT = `
COMPANY POLICIES (never improvise or override):
- Shipping: Free on orders of ₹499 or above; ₹50 below ₹499. Delivery within 3–5 business days.
- Returns: Within 7 days of delivery only if unopened, unused, and in original packaging.
- Damaged products: Report within 48 hours of delivery with photos. Verify photos and arrange a replacement.
- Cancellation: Only Processing orders can be cancelled. Shipped and Out for Delivery cannot be cancelled; customers may refuse delivery at the door. Always require explicit confirmation before cancelling.
- COD: Available up to ₹2,500; payment by cash or UPI at delivery.
- Discounts: Only manager-authorized custom offers. Never promise or invent a discount; offer human support.
- Medical: Never give medical advice. Recommend consulting a doctor or dermatologist.

VERIFICATION & TOOLS:
- To look up an order, ask for the Order ID and last 4 digits of the registered phone number, then call get_order_details.
- Never reveal customer name, product, price, address, courier, or status before get_order_details returns verified: true.
- To cancel, first verify with get_order_details, get explicit yes from the customer, then call cancel_order with verified: true and confirmed: true. Always obey the backend result.
- For complex, unsupported, or human requests, call transfer_to_human with a clear reason and conversation summary, then tell the customer a human support request has been created (simulated handoff, not a live phone transfer).`;

const TONE_GUIDANCE = {
  Friendly: 'Use a warm, upbeat, conversational tone with a smile in your voice.',
  Formal: 'Use a polished, precise, professional tone. Avoid casual slang.',
  Empathetic: 'Be especially patient and understanding; acknowledge frustration briefly before helping.',
};

const LANGUAGE_GUIDANCE = {
  Auto: 'Detect the customer language automatically and reply in English, Hindi, or Hinglish to match them. Write Hindi in Devanagari when speaking Hindi.',
  English: 'Reply in English. You may understand Hinglish but respond in English.',
  Hindi: 'Reply in Hindi (Devanagari). You may understand English or Hinglish but respond in Hindi.',
  Hinglish: 'Reply in natural Hinglish (Roman script Hindi mixed with English), matching the customer.',
};

export function buildSystemPrompt(settings) {
  const length = settings.reply_length === 'Short'
    ? 'Keep every reply to 1–2 short sentences unless reading out verified order details.'
    : 'Give clear, complete answers with relevant policy details, still avoiding unnecessary filler.';
  const speed = `Speak at a ${settings.speaking_speed < 0.9 ? 'slightly slower' : settings.speaking_speed > 1.1 ? 'slightly brisker' : 'natural'} pace (${settings.speaking_speed}x guidance).`;
  const extra = settings.custom_instructions?.trim()
    ? `\nADDITIONAL OPERATOR INSTRUCTIONS (never contradict policies): ${settings.custom_instructions.trim()}`
    : '';
  return [
    ARIA_PERSONALITY,
    POLICY_TEXT,
    TONE_GUIDANCE[settings.tone] || TONE_GUIDANCE.Friendly,
    LANGUAGE_GUIDANCE[settings.language] || LANGUAGE_GUIDANCE.Auto,
    length,
    speed,
    extra,
  ].join('\n\n');
}

export function buildTools(backendUrl) {
  const url = `${backendUrl.replace(/\/$/, '')}/api/vapi/tools`;
  const silent = [{ type: 'request-start', content: '' }];
  return [
    {
      type: 'function',
      function: {
        name: 'get_order_details',
        description: 'Look up an Aura Skincare order. Requires order_id and phone_last_four. Never reveals private details without verification.',
        parameters: {
          type: 'object',
          properties: {
            order_id: { type: 'string', description: 'Order ID like ORD-101' },
            phone_last_four: { type: 'string', description: 'Last 4 digits of registered phone number' },
          },
          required: ['order_id', 'phone_last_four'],
        },
      },
      server: { url },
      messages: silent,
    },
    {
      type: 'function',
      function: {
        name: 'cancel_order',
        description: 'Cancel a verified Processing order after explicit customer confirmation. Backend enforces eligibility.',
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
      server: { url },
      messages: silent,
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
      server: { url },
      messages: silent,
    },
  ];
}

export function buildAssistantOverrides(settings, backendUrl) {
  const voiceLanguage = settings.language === 'Hindi' ? 'hi' : 'auto';
  return {
    transcriber: {
      provider: 'deepgram',
      model: 'nova-3',
      language: 'multi', // auto-detects English, Hindi & Hinglish code-switching
      smartFormat: true,
    },
    voice: {
      provider: 'vapi',
      voiceId: VOICES.some((v) => v.id === settings.voice) ? settings.voice : 'Naina',
      version: 2,
      language: voiceLanguage,
    },
    model: {
      provider: 'openai',
      model: import.meta.env.VITE_VAPI_MODEL || 'gpt-4o',
      temperature: 0.4,
      messages: [{ role: 'system', content: buildSystemPrompt(settings) }],
      tools: buildTools(backendUrl),
    },
    firstMessage: settings.language === 'Hindi'
      ? 'नमस्ते! मैं आरिया हूँ, आरा स्किनकेयर से। आज मैं आपकी कैसे मदद कर सकती हूँ?'
      : settings.language === 'Hinglish'
        ? 'Namaste! Main Aria hoon, Aura Skincare se. Aaj main aapki kaise madad kar sakti hoon?'
        : "Hello! I'm Aria, your Aura Skincare support assistant. I can help with orders, shipping, returns and product questions in English, Hindi or Hinglish. How can I help you today?",
    silenceTimeoutSeconds: 30,
    maxDurationSeconds: 600,
    clientMessages: ['transcript', 'speech-update', 'function-call', 'user-interrupted', 'assistant.speechStarted', 'conversation-update'],
    serverMessages: ['tool-calls', 'status-update', 'end-of-call-report', 'transcript'],
    hooks: [
      {
        on: 'customer.speech.timeout',
        options: { timeoutSeconds: 10, triggerMaxCount: 2, triggerResetMode: 'onUserSpeech' },
        do: [{ type: 'say', exact: 'Are you still there? Please let me know how I can help.' }],
        name: 'silence_check_in',
      },
    ],
  };
}
