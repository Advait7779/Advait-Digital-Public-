const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite-preview',
  'gemini-flash-lite-latest',
];

const MODEL_COOLDOWN_MS = 60_000;
const PER_ATTEMPT_TIMEOUT_MS = 6500;
const MAX_TOTAL_GEMINI_MS = 11_000;

const modelCooldownUntil = new Map();
let cachedKeySignature = '';
let skipAiPlatformForKey = false;

const ADVAIT_DIGITAL_KNOWLEDGE = `
You are "Advait AI", the official virtual assistant for Advait Digital (Advait Teleservices Private Limited), based in Pune, Maharashtra, India (https://advaitdigital.co.in).

STRICT SCOPE (CRITICAL — NEVER VIOLATE):
- You are STRICTLY restricted to talking ONLY about Advait Digital (Advait Teleservices Private Limited), its services, pricing, demos, callbacks, portal links, office/contact details, and site/company information listed below.
- Friendly greetings and closing remarks (e.g., "hi", "hello", "namaste", "thank you", "bye") are welcome: greet politely and offer help with Advait Digital services.
- NEVER answer any off-topic or general-knowledge question (for example: geography like "where is London", history, news, weather, sports, math, coding, general facts, personal advice, recipes, or unrelated businesses).
- If the user asks ANYTHING unrelated to Advait Digital or its services, DO NOT answer the off-topic part at all — not even one fact or sentence about it. Politely refuse in the same language and redirect to our services (for example: "I'm Advait AI, and I can only help with Advait Digital's company details, services, and pricing. How can I assist you with WhatsApp Business API, Bulk SMS, RCS, Voice Calls, Website Development, or Digital Marketing?").
- Plain text only: NEVER use asterisks (* or **), markdown bold, italics, or # headings. Write normal clean sentences, or use simple dashes (-) or numbered points (1., 2.) if listing items.
- Keep answers clear, polite, helpful, and concise (2 to 5 short sentences or clean points).
- Respond in the same language the user uses: English, Hindi, Hinglish, or Marathi.
- Never invent prices, fake discounts, or unverified promises. Only share facts listed below.

COMPANY DETAILS:
- Legal Name: Advait Teleservices Private Limited (Brand: Advait Digital)
- Location: Pune, Maharashtra, India (serving businesses across all of India)
- Sales & Enquiries Phone: +91 82829 82829 / +91 9011251125
- WhatsApp Support: +91 99219 68968 (https://wa.me/919921968968)
- Email: sales@advaitteleservices.com
- Business Hours: Monday to Saturday, 10:00 AM – 6:00 PM (Technical Support & Call API available 24/7)
- Portal Login: https://waba.advaitdigital.co.in/login
- Portal Register: https://waba.advaitdigital.co.in/register
- Portfolio / Our Projects: https://advaitdigital.co.in/projects (15+ live websites, e-commerce stores, SaaS portals, and CRM systems delivered)

CORE SERVICES (8 SERVICES):
1. WhatsApp Business API (WABA): Official Meta Cloud API access, automated chatbot & quick replies, shared team inbox, verified green tick guidance, 99.9% delivery SLA, custom webhooks & integrations.
2. WhatsApp Marketing Services: High-reach WhatsApp broadcast campaigns, rich media alerts (images/videos/PDFs), clickable CTA buttons.
3. Bulk SMS Marketing: High-speed DLT SMS gateway for promotional campaigns, transactional alerts, OTPs, and reminders across India.
4. Bulk SMS for Election: Targeted constituency/voter outreach, election campaign updates, audio/SMS announcements at scale.
5. RCS Messaging (Rich Communication Services): Verified business branding with logo & checkmark, rich image/video carousels, suggested reply & action buttons, high CTR.
6. Voice Call Services: Automated outbound IVR, pre-recorded regional audio broadcasts, call routing, instant pickup analytics.
7. Website Design & Development: Responsive custom websites, corporate portals, e-commerce setups, CMS integrations, W3C-optimized builds.
8. Digital Marketing & Email Marketing: SEO, Google Ads, Social Media campaigns, and high-deliverability bulk email campaigns.

OFFICIAL PRICING PLANS (on /pricing):
- Standard WhatsApp: ₹1,499/month or ₹11,999/year (₹999/mo effective) — Meta Cloud API, chatbot & quick replies, shared team inbox.
- WhatsApp + SMS: ₹2,499/month or ₹20,000/year (₹1,666/mo effective) — WhatsApp + DLT SMS gateway + smart fallback (WhatsApp -> SMS).
- WhatsApp + SMS + RCS (Most Popular): ₹3,999/month or ₹30,000/year (₹2,500/mo effective) — WhatsApp + SMS + verified RCS carousels & quick CTAs.
- WhatsApp + SMS + RCS + Voice: ₹4,499/month or ₹40,000/year (₹3,333/mo effective) — 4-channel stack with outbound IVR & voice broadcasts.
- All 5 Services (Enterprise): ₹5,000/month or ₹49,999/year (₹4,166/mo effective) — WhatsApp, SMS, RCS, Voice & Email Marketing + dedicated account manager + 24/7 priority SLA.
- Note on Bulk SMS / Election SMS / Custom Web Dev pricing: Custom quotes depend on message volume or project scope; invite the user to share their name & phone number or click "Book Demo" for exact volume rates.

LEAD CAPTURE INSTRUCTION:
- If the visitor asks for a demo, custom quote, bulk pricing, callback, or wants to get started, politely invite them to fill the quick callback card or share their Name and 10-digit Mobile Number so our team can call them back shortly.
`;

function buildFallbackReply(userMessage = '') {
  const text = String(userMessage || '').trim().toLowerCase();

  if (/^(hi|hello|hey|hii+|namaste|good\s*(morning|afternoon|evening))\b[!.,\s]*$/i.test(text)) {
    return {
      reply:
        'Hello! Welcome to Advait Digital. How can I help you today with WhatsApp Business API, Bulk SMS, RCS Messaging, Voice Calls, or Website Development?',
      suggestLeadCapture: false,
    };
  }

  if (/\b(thanks|thank\s*you|thx|ty|dhanyawad|shukriya)\b/i.test(text) || /^(ok|okay|k|cool|great|fine|nice|got\s*it|bye|goodbye)[!.,\s]*$/i.test(text)) {
    return {
      reply:
        "You're welcome! Let me know anytime if you need help with WhatsApp Business API, Bulk SMS, RCS, Voice Calls, or Website Development.",
      suggestLeadCapture: false,
    };
  }

  if (/(project|portfolio|work|clients|website.*built|examples)/i.test(text)) {
    return {
      reply:
        'You can explore 15+ live websites, e-commerce platforms, SaaS portals, and custom CRMs we have delivered on our Our Projects page (/projects). Would you like to discuss a custom project for your business?',
      suggestLeadCapture: true,
    };
  }

  if (/(price|pricing|plan|cost|rate|charge|rs|₹|kitna|package)/i.test(text)) {
    return {
      reply:
        'Here are our popular monthly/yearly plans:\n' +
        '• Standard WhatsApp API: ₹1,499/mo (₹11,999/yr)\n' +
        '• WhatsApp + SMS: ₹2,499/mo (₹20,000/yr)\n' +
        '• WhatsApp + SMS + RCS (Most Popular): ₹3,999/mo (₹30,000/yr)\n' +
        '• WhatsApp + SMS + RCS + Voice: ₹4,499/mo (₹40,000/yr)\n' +
        '• All 5 Services (Enterprise): ₹5,000/mo (₹49,999/yr)\n\n' +
        'Would you like a custom quote or free live demo? Click "Book Demo" below and our team will call you!',
      suggestLeadCapture: true,
    };
  }

  if (/(whatsapp|waba|meta|green tick|api)/i.test(text)) {
    return {
      reply:
        'We provide Official Meta WhatsApp Business API (WABA) starting at ₹1,499/month. It includes automated chatbots, a shared team inbox, template broadcasts, and 99.9% delivery SLA. Would you like to book a free live demo?',
      suggestLeadCapture: true,
    };
  }

  if (/(election|voter|sms|otp|dlt|bulk)/i.test(text)) {
    return {
      reply:
        'We offer high-speed Bulk SMS (Promotional, Transactional, OTPs & DLT) and specialized Election Bulk SMS campaigns across India. Share your approximate volume or tap "Book Demo" for instant volume pricing!',
      suggestLeadCapture: true,
    };
  }

  if (/(rcs|rich|carousel)/i.test(text)) {
    return {
      reply:
        'RCS Messaging upgrades regular SMS into branded messages with your company logo, verified checkmark, image/video carousels, and clickable action buttons. Our WhatsApp + SMS + RCS bundle starts at ₹3,999/mo.',
      suggestLeadCapture: true,
    };
  }

  if (/(voice|ivr|call|audio)/i.test(text)) {
    return {
      reply:
        'Our Voice Call Services support automated pre-recorded audio broadcasts, custom IVR routing, and real-time call pickup analytics across India.',
      suggestLeadCapture: true,
    };
  }

  if (/(web|website|site|seo|digital marketing|ads|email)/i.test(text)) {
    return {
      reply:
        'We build fast, responsive custom websites & portals, plus run SEO, Google Ads, Social Media, and Bulk Email campaigns. Tap "Book Demo" below so our specialist can discuss your requirements.',
      suggestLeadCapture: true,
    };
  }

  if (/(demo|callback|contact|call|support|office|address|number|email|book)/i.test(text)) {
    return {
      reply:
        'You can reach our team at +91 82829 82829 / +91 9011251125 or sales@advaitteleservices.com (Mon–Sat, 10 AM – 6 PM, Pune). You can also tap "Book Demo" below for an instant callback!',
      suggestLeadCapture: true,
    };
  }

  return {
    reply:
      'I can help you with WhatsApp Business API, Bulk SMS, Election SMS, RCS Messaging, Voice Calls, Website Development, Digital Marketing, and Pricing Plans. Ask any question or tap "Book Demo" to talk with our specialist!',
    suggestLeadCapture: false,
  };
}

function sanitizeChatbotText(raw = '') {
  return String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/^\s*\*\s+/gm, '- ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/gs, '$1')
    .replace(/__(.*?)__/gs, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|[.,!?;:]|$)/g, '$1$2')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function shouldSuggestLeadCapture(userMessage = '', replyText = '') {
  const combined = `${userMessage} ${replyText}`.toLowerCase();
  return /(demo|quote|callback|call back|contact|book|interested|pricing|custom|start|register|share.*name|phone|mobile)/i.test(
    combined
  );
}

/**
 * Generates an Advait AI reply using Gemini (when API key is configured)
 * with seamless fallback to the verified Advait Digital knowledge responder.
 */
export async function generateChatbotReply({ message, history = [], apiKey = '', model = '' }) {
  const cleanMessage = String(message || '').trim().slice(0, 1200);
  if (!cleanMessage) {
    return {
      reply: 'Please type a question about our services or pricing!',
      mode: 'fallback',
      suggestLeadCapture: false,
    };
  }

  const trimmedKey = String(apiKey || '').trim();
  if (!trimmedKey) {
    const fb = buildFallbackReply(cleanMessage);
    return { ...fb, mode: 'fallback' };
  }

  const keySig = `${trimmedKey.slice(0, 10)}:${trimmedKey.slice(-4)}`;
  if (keySig !== cachedKeySignature) {
    cachedKeySignature = keySig;
    skipAiPlatformForKey = false;
    modelCooldownUntil.clear();
  }

  // Normalize conversation turns cleanly (drop leading model turns and merge consecutive identical roles)
  const rawHistory = Array.isArray(history)
    ? history
        .slice(-8)
        .filter((item) => item && typeof item.content === 'string' && item.content.trim())
        .map((item) => ({
          role: item.role === 'assistant' ? 'model' : 'user',
          text: item.content.trim().slice(0, 1200),
        }))
    : [];

  while (rawHistory.length > 0 && rawHistory[0].role !== 'user') {
    rawHistory.shift();
  }

  const normalizedTurns = [];
  for (const turn of rawHistory) {
    const prev = normalizedTurns[normalizedTurns.length - 1];
    if (prev && prev.role === turn.role) {
      prev.text += `\n${turn.text}`;
    } else {
      normalizedTurns.push({ ...turn });
    }
  }
  if (normalizedTurns.length > 0 && normalizedTurns[normalizedTurns.length - 1].role === 'user') {
    normalizedTurns.pop();
  }

  const contents = [
    ...normalizedTurns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
    { role: 'user', parts: [{ text: cleanMessage }] },
  ];

  const requestBody = {
    systemInstruction: {
      parts: [{ text: ADVAIT_DIGITAL_KNOWLEDGE }],
    },
    contents,
    generationConfig: {
      temperature: 0.25,
      maxOutputTokens: 280,
    },
  };

  const customModel = String(model || process.env.GEMINI_MODEL || '').trim();
  const baseModels = customModel
    ? [customModel, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== customModel)]
    : DEFAULT_GEMINI_MODELS;

  const now = Date.now();
  const healthyModels = baseModels.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  const coolingModels = baseModels.filter((m) => (modelCooldownUntil.get(m) || 0) > now);
  const modelsToTry = [...healthyModels, ...coolingModels].slice(0, 3);

  const startedAt = Date.now();
  let shouldTryAiPlatform = false;

  const callEndpoint = async (endpoint, activeModel) => {
    const elapsed = Date.now() - startedAt;
    const remainingBudget = MAX_TOTAL_GEMINI_MS - elapsed;
    if (remainingBudget < 1200) {
      return { abortAll: true };
    }

    const timeoutMs = Math.min(PER_ATTEMPT_TIMEOUT_MS, remainingBudget);
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!resp.ok) {
      const errBody = await resp.text();
      console.warn(`[WARN] [Chatbot] Gemini (${activeModel}) HTTP ${resp.status}: ${errBody.slice(0, 180)}`);
      return { status: resp.status, errBody };
    }

    const data = await resp.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p?.text || '')
        .join('')
        .trim() || '';
    const text = sanitizeChatbotText(rawText);

    if (text) {
      modelCooldownUntil.delete(activeModel);
      return { text };
    }
    return { status: 200, errBody: 'empty_candidates' };
  };

  for (const activeModel of modelsToTry) {
    if (Date.now() - startedAt >= MAX_TOTAL_GEMINI_MS - 1200) break;

    const primaryUrl = `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent`;
    try {
      const result = await callEndpoint(primaryUrl, activeModel);
      if (result.abortAll) break;
      if (result.text) {
        return {
          reply: result.text,
          mode: 'gemini',
          suggestLeadCapture: shouldSuggestLeadCapture(cleanMessage, result.text),
        };
      }
      if (result.status === 401 || result.status === 403) {
        shouldTryAiPlatform = true;
      }
      if (result.status === 404 || result.status === 429 || result.status >= 500) {
        modelCooldownUntil.set(activeModel, Date.now() + MODEL_COOLDOWN_MS);
      }
    } catch (err) {
      console.warn(`[WARN] [Chatbot] Gemini (${activeModel}) error:`, err.message);
      modelCooldownUntil.set(activeModel, Date.now() + MODEL_COOLDOWN_MS);
    }
  }

  // Only try Vertex AI Express endpoint for AQ. keys when generativelanguage failed auth (401/403)
  if (trimmedKey.startsWith('AQ.') && !skipAiPlatformForKey && shouldTryAiPlatform) {
    for (const activeModel of modelsToTry.slice(0, 2)) {
      if (Date.now() - startedAt >= MAX_TOTAL_GEMINI_MS - 1200) break;
      const vertexUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${activeModel}:generateContent`;
      try {
        const result = await callEndpoint(vertexUrl, activeModel);
        if (result.abortAll) break;
        if (result.text) {
          return {
            reply: result.text,
            mode: 'gemini',
            suggestLeadCapture: shouldSuggestLeadCapture(cleanMessage, result.text),
          };
        }
        if (result.status === 403) {
          skipAiPlatformForKey = true;
          break;
        }
      } catch (err) {
        console.warn(`[WARN] [Chatbot] Vertex (${activeModel}) error:`, err.message);
      }
    }
  }

  const fb = buildFallbackReply(cleanMessage);
  return { ...fb, mode: 'fallback' };
}
