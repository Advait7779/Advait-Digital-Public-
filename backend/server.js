import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';
import { recordVisit, getStats } from './analytics.js';
import { prisma } from './db.js';
import { prismaEnv } from './scripts/prisma-env.js';
import { isGoogleSheetsSyncConfigured, syncLeadToGoogleSheet } from './googleSheets.js';
import { generateChatbotReply } from './services/chatbot.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

function prepareDatabase() {
  if (process.env.PRISMA_MIGRATIONS_READY === 'true') return;

  console.log('[START] Preparing Prisma client and database migrations...');

  try {
    const env = prismaEnv();
    execSync('npx prisma generate', { cwd: __dirname, stdio: 'inherit', env });
    execSync('npx prisma migrate deploy', { cwd: __dirname, stdio: 'inherit', env });
    process.env.PRISMA_MIGRATIONS_READY = 'true';
    console.log('[START] Prisma is ready.');
  } catch (error) {
    console.warn('[WARN] Prisma startup preparation encountered an issue:', error.message);
  }
}

function parseTrustProxy(value = '1') {
  if (value === 'true') return true;
  if (value === 'false') return false;
  const numeric = Number.parseInt(value, 10);
  return Number.isFinite(numeric) ? numeric : 1;
}

app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));

const DEFAULT_ALLOWED_ORIGINS = [
  'https://advaitdigital.co.in',
  'https://www.advaitdigital.co.in',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
];
const allowedOrigins = (process.env.CORS_ORIGINS || DEFAULT_ALLOWED_ORIGINS.join(','))
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

app.use(helmet({
  crossOriginResourcePolicy: false,
}));
app.disable('x-powered-by');
app.use(cors({
  origin(origin, callback) {
    if (
      !origin ||
      allowedOrigins.includes(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(:\d+)?$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '32kb' }));
app.use(express.urlencoded({ extended: true, limit: '32kb' }));

function numberEnv(name, fallback) {
  const value = Number.parseInt(process.env[name] || '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function booleanEnv(name, fallback) {
  const value = String(process.env[name] || '').trim().toLowerCase();
  if (!value) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value);
}

function isValidEmail(value = '') {
  return /\S+@\S+\.\S+/.test(String(value).trim());
}

const REMINDER_EMAIL_ENABLED = booleanEnv('REMINDER_EMAIL_ENABLED', true);
const REMINDER_EMAIL_DELAY_HOURS = numberEnv('REMINDER_EMAIL_DELAY_HOURS', 48);
const REMINDER_EMAIL_CHECK_INTERVAL_MINUTES = numberEnv('REMINDER_EMAIL_CHECK_INTERVAL_MINUTES', 15);
const REMINDER_EMAIL_BATCH_SIZE = numberEnv('REMINDER_EMAIL_BATCH_SIZE', 25);
const REMINDER_EMAIL_MAX_ATTEMPTS = numberEnv('REMINDER_EMAIL_MAX_ATTEMPTS', 3);
const REMINDER_EMAIL_LOCK_MINUTES = numberEnv('REMINDER_EMAIL_LOCK_MINUTES', 30);
const GOOGLE_SHEETS_SYNC_INTERVAL_MINUTES = numberEnv('GOOGLE_SHEETS_SYNC_INTERVAL_MINUTES', 5);
const GOOGLE_SHEETS_SYNC_BATCH_SIZE = numberEnv('GOOGLE_SHEETS_SYNC_BATCH_SIZE', 100);
const GOOGLE_SHEETS_SYNC_MAX_ATTEMPTS = numberEnv('GOOGLE_SHEETS_SYNC_MAX_ATTEMPTS', 20);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: numberEnv('API_RATE_LIMIT_PER_15_MIN', 3000),
  standardHeaders: true,
  legacyHeaders: false,
});
const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: numberEnv('LEAD_RATE_LIMIT_PER_15_MIN', 20),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many enquiry attempts. Please try again later.' },
});
const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: numberEnv('ADMIN_LOGIN_RATE_LIMIT_PER_15_MIN', 100),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
  skip: (req) => {
    const ip = req.ip || req.socket?.remoteAddress || '';
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || process.env.NODE_ENV === 'development';
  },
});
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: numberEnv('ADMIN_RATE_LIMIT_PER_15_MIN', 300),
  standardHeaders: true,
  legacyHeaders: false,
});
const chatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: numberEnv('CHAT_RATE_LIMIT_PER_15_MIN', 60),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many chat messages. Please try again in a few minutes.' },
});

app.use('/api/', apiLimiter);

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeText(value = '', maxLength = 1000) {
  return String(value)
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function csvCell(value = '') {
  const raw = String(value ?? '');
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function safeEqual(a = '', b = '') {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function verifyAdminPassword(password) {
  const passwordHash = process.env.ADMIN_PASSWORD_HASH || '';
  const legacySecret = process.env.ADMIN_SECRET || '';

  if (passwordHash) {
    const [algorithm, version, n, r, p, salt, expectedHash] = passwordHash.split(':');
    if (algorithm !== 'scrypt' || version !== 'v1' || !salt || !expectedHash) {
      console.error('[Admin] Invalid ADMIN_PASSWORD_HASH format.');
      return false;
    }

    try {
      const key = crypto.scryptSync(String(password), salt, 64, {
        N: Number(n),
        r: Number(r),
        p: Number(p),
      });
      return safeEqual(key.toString('base64url'), expectedHash);
    } catch (err) {
      console.error('[Admin] Password hash verification failed:', err.message);
      return false;
    }
  }

  return !!legacySecret && safeEqual(password, legacySecret);
}

function base64Url(input) {
  return Buffer.from(input).toString('base64url');
}

function signAdminPayload(payload) {
  const signingSecret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SECRET || '';
  return crypto
    .createHmac('sha256', signingSecret)
    .update(payload)
    .digest('base64url');
}

function createAdminToken(email) {
  const payload = JSON.stringify({
    sub: email,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  });
  const encodedPayload = base64Url(payload);
  return `${encodedPayload}.${signAdminPayload(encodedPayload)}`;
}

function verifyAdminToken(token) {
  const signingSecret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SECRET || '';
  if (!signingSecret || !token || !token.includes('.')) return false;

  const [encodedPayload, signature] = token.split('.');
  if (!encodedPayload || !signature || !safeEqual(signature, signAdminPayload(encodedPayload))) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    return Number(payload.exp) > Date.now();
  } catch {
    return false;
  }
}

/**
 * Health check endpoints
 */
app.get(['/', '/health', '/api/health'], (req, res) => {
  res.json({ status: 'ok', service: 'advait-digital-backend', timestamp: new Date().toISOString() });
});

/**
 * SMTP diagnostic endpoint (admin-protected)
 * GET /api/smtp-debug?key=<ADMIN_SECRET>
 */
app.get('/api/smtp-debug', async (req, res) => {
  const adminSecret = process.env.ADMIN_SECRET || '';
  if (!adminSecret || req.query.key !== adminSecret) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM, NOTIFY_EMAIL } = process.env;

  const report = {
    SMTP_HOST: SMTP_HOST || null,
    SMTP_PORT: SMTP_PORT || null,
    SMTP_SECURE: SMTP_SECURE || null,
    SMTP_USER: SMTP_USER || null,
    SMTP_PASS: SMTP_PASS ? `SET (${SMTP_PASS.length} chars, first4=${SMTP_PASS.slice(0,4)})` : 'NOT SET',
    SMTP_FROM: SMTP_FROM || null,
    NOTIFY_EMAIL: NOTIFY_EMAIL || null,
    allEnvKeys: Object.keys(process.env).filter(k => k.startsWith('SMTP') || k === 'NOTIFY_EMAIL'),
  };

  // Try a real SMTP verify
  let verifyResult = 'skipped — missing credentials';
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    try {
      const testTransporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: parseInt(SMTP_PORT || '587', 10),
        secure: SMTP_SECURE === 'true',
        auth: { user: SMTP_USER, pass: SMTP_PASS.replace(/\s+/g, '') },
      });
      await testTransporter.verify();
      verifyResult = 'SUCCESS — SMTP connection verified!';
    } catch (e) {
      verifyResult = `FAILED — ${e.message}`;
    }
  }

  return res.json({ report, verifyResult });
});

/**
 * Helper to build SMTP Transporter
 */
let smtpTransporter = null;

function createSmtpTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;

  if (smtpTransporter) return smtpTransporter;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.warn('[WARN] [Backend SMTP] Missing SMTP credentials in env:', {
      hasHost: !!SMTP_HOST,
      hasUser: !!SMTP_USER,
      hasPass: !!SMTP_PASS
    });
    return null;
  }

  // Remove any spaces from Google App Password
  const cleanPass = SMTP_PASS.replace(/\s+/g, '');

  smtpTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: parseInt(SMTP_PORT || '587', 10),
    secure: SMTP_SECURE === 'true',
    pool: true,
    maxConnections: numberEnv('SMTP_MAX_CONNECTIONS', 3),
    maxMessages: numberEnv('SMTP_MAX_MESSAGES_PER_CONNECTION', 100),
    auth: {
      user: SMTP_USER,
      pass: cleanPass,
    },
  });

  return smtpTransporter;
}

function getSmtpFrom(displayName = 'Advait Digital') {
  const userEmail = process.env.SMTP_USER || 'sales@advaitteleservices.com';
  const rawFrom = (process.env.SMTP_FROM || '').trim();

  if (rawFrom.includes('<') && rawFrom.includes('>')) return rawFrom;
  if (rawFrom.includes('@')) return `"${displayName}" <${rawFrom}>`;

  return `"${displayName}" <${userEmail}>`;
}

const BACKGROUND_JOB_CONCURRENCY = numberEnv('BACKGROUND_JOB_CONCURRENCY', 5);
const BACKGROUND_JOB_MAX_QUEUE = numberEnv('BACKGROUND_JOB_MAX_QUEUE', 5000);
const backgroundJobs = [];
let activeBackgroundJobs = 0;

function runBackgroundJobs() {
  while (activeBackgroundJobs < BACKGROUND_JOB_CONCURRENCY && backgroundJobs.length > 0) {
    const job = backgroundJobs.shift();
    activeBackgroundJobs += 1;

    Promise.resolve()
      .then(job)
      .catch(err => {
        console.error('[ERROR] [Background] Job failed:', err.message);
      })
      .finally(() => {
        activeBackgroundJobs -= 1;
        runBackgroundJobs();
      });
  }
}

function enqueueBackgroundJob(job) {
  if (backgroundJobs.length >= BACKGROUND_JOB_MAX_QUEUE) {
    console.error('[ERROR] [Background] Queue is full. Skipping non-critical notification job.');
    return false;
  }

  backgroundJobs.push(job);
  setImmediate(runBackgroundJobs);
  return true;
}

async function syncLeadToSheetById(leadId) {
  if (!isGoogleSheetsSyncConfigured()) return false;

  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) return false;

  try {
    const result = await syncLeadToGoogleSheet(lead);
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        sheetSyncedAt: new Date(),
        sheetSyncAttempts: 0,
        sheetSyncError: null,
      },
    });
    console.log(`[OK] [Google Sheets] Lead ${leadId} ${result.action}.`);
    return true;
  } catch (error) {
    await prisma.lead.update({
      where: { id: leadId },
      data: {
        sheetSyncAttempts: { increment: 1 },
        sheetSyncError: String(error.message || error).slice(0, 2000),
      },
    }).catch(updateError => {
      console.error(`[ERROR] [Google Sheets] Could not record sync failure for lead ${leadId}:`, updateError.message);
    });
    throw error;
  }
}

let sheetSyncWorkerRunning = false;

async function processPendingSheetSync() {
  if (!isGoogleSheetsSyncConfigured() || sheetSyncWorkerRunning) return;
  sheetSyncWorkerRunning = true;

  try {
    const pendingLeads = await prisma.lead.findMany({
      where: {
        sheetSyncedAt: null,
        sheetSyncAttempts: { lt: GOOGLE_SHEETS_SYNC_MAX_ATTEMPTS },
      },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: GOOGLE_SHEETS_SYNC_BATCH_SIZE,
    });

    for (const lead of pendingLeads) {
      try {
        await syncLeadToSheetById(lead.id);
      } catch (error) {
        console.error(`[ERROR] [Google Sheets] Lead ${lead.id} sync failed:`, error.message);
      }
    }
  } catch (error) {
    console.error('[ERROR] [Google Sheets] Pending sync worker failed:', error.message);
  } finally {
    sheetSyncWorkerRunning = false;
  }
}

/**
 * Helper to post lead to WABA API (non-blocking)
 */
function normalizeWabaEnquiryBase(value = '') {
  const fallback = 'https://api.advaitdigital.co.in';
  const raw = String(value || fallback).trim();

  try {
    const parsed = new URL(raw);
    if (parsed.hostname.toLowerCase() === 'waba.advaitdigital.co.in') {
      return fallback;
    }
    return raw.replace(/\/+$/, '');
  } catch {
    return fallback;
  }
}

async function sendWabaLead({ name, phone, email, service, sourceForm, message }) {
  // Priority: DB setting → env var → hardcoded default
  let apiKey = process.env.WABA_API_KEY || '';
  let wabaBase = process.env.WABA_ENQUIRY_URL || 'https://api.advaitdigital.co.in';

  try {
    const [keySetting, urlSetting] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: 'waba_api_key' } }),
      prisma.siteSetting.findUnique({ where: { key: 'waba_enquiry_url' } }),
    ]);
    if (keySetting?.value) apiKey = keySetting.value;
    if (urlSetting?.value) wabaBase = urlSetting.value;
  } catch {
    // DB read failed — use env fallback silently
  }

  wabaBase = normalizeWabaEnquiryBase(wabaBase);
  const url = `${wabaBase}/api/v1/enquiries`;

  const payload = {
    name:    name    || '',
    phone:   phone   || '',
    email:   email   || '',
    service: service || 'default',
    message: message || '',
    source:  sourceForm || 'website'
  };

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000)
    });

    if (resp.ok) {
      console.log(`[OK] [Backend WABA] Enquiry sent successfully to ${url}`);
      return true;
    } else {
      const errText = await resp.text();
      console.error(`[ERROR] [Backend WABA] Failed to send enquiry to ${url}. Status: ${resp.status}, Response: ${errText}`);
    }
  } catch (err) {
    console.error(`[ERROR] [Backend WABA] Network error sending enquiry to ${url}:`, err.message);
  }

  return false;
}

const DEFAULT_SMS_TEMPLATE = 'आपणास व आपल्या परिवारास आषाढी एकादशीच्या हाठ्दिक शुभेच्छा! ADVAIT GPS TRACKING - लाइव्ह वाहन ट्रॅकिंग आणि इंधन मॉनिटरिंग | बेसिक GPS: रु. 2,800 | वायर्ड फ्युएल सेन्सर: रु. 16,500 | वायरलेस फ्युएल सेन्सर: रु. 17,500 | विश्वसनीय वाहन ट्रॅकिंग आणि अचूक इंधन मॉनिटरिंगसाठी. संपर्क: 9890010158';
const DEFAULT_SMS_TEMPLATE_ID = '1777178496735271263';
const DEFAULT_SMS_SENDER = 'ADAVAT';
const DEFAULT_SMS_ROUTE = '1';
const DEFAULT_SMS_API_URL = 'https://appapi.advaitdigital.co.in/api/smsapi';

function normalizeSmsPhoneNumber(phone = '') {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  return digits;
}

/**
 * Helper to dispatch customer auto-SMS via WABA SMS API gateway (DLT approved)
 */
async function sendCustomerSms({ phone, name = '', service = '', overrideConfig = null }) {
  const cleanNumber = normalizeSmsPhoneNumber(phone);
  if (!cleanNumber || cleanNumber.length < 10) {
    console.warn(`[SMS API] Skipped: invalid phone number "${phone}"`);
    return { success: false, reason: 'Invalid phone number (must be at least 10 digits)' };
  }

  let enabled = 'true';
  let apiKey = process.env.SMS_API_KEY || process.env.WABA_API_KEY || '';
  let sender = process.env.SMS_SENDER_ID || DEFAULT_SMS_SENDER;
  let route = process.env.SMS_ROUTE || DEFAULT_SMS_ROUTE;
  let templateId = process.env.SMS_TEMPLATE_ID || DEFAULT_SMS_TEMPLATE_ID;
  let smsText = DEFAULT_SMS_TEMPLATE;
  let apiUrl = process.env.SMS_API_URL || DEFAULT_SMS_API_URL;

  try {
    const keys = [
      'sms_enabled',
      'sms_api_key',
      'waba_api_key',
      'sms_sender_id',
      'sms_route',
      'sms_template_id',
      'sms_message',
      'sms_api_url',
    ];
    const settingsRows = await prisma.siteSetting.findMany({
      where: { key: { in: keys } },
    });
    const map = {};
    for (const r of settingsRows) map[r.key] = r.value;

    if (map.sms_enabled !== undefined) enabled = map.sms_enabled;
    if (map.sms_api_key) apiKey = map.sms_api_key;
    else if (!apiKey && map.waba_api_key) apiKey = map.waba_api_key;
    if (map.sms_sender_id) sender = map.sms_sender_id;
    if (map.sms_route) route = map.sms_route;
    if (map.sms_template_id) templateId = map.sms_template_id;
    if (map.sms_message) smsText = map.sms_message;
    if (map.sms_api_url) apiUrl = map.sms_api_url;
  } catch (dbErr) {
    console.warn('[SMS API] Could not read settings from DB, using fallbacks:', dbErr.message);
  }

  // Handle explicit overrides (e.g. from Admin "Send Test SMS" request)
  if (overrideConfig) {
    if (overrideConfig.apiKey) apiKey = overrideConfig.apiKey;
    if (overrideConfig.sender) sender = overrideConfig.sender;
    if (overrideConfig.route) route = overrideConfig.route;
    if (overrideConfig.templateId) templateId = overrideConfig.templateId;
    if (overrideConfig.message) smsText = overrideConfig.message;
    if (overrideConfig.apiUrl) apiUrl = overrideConfig.apiUrl;
  }

  // Ensure gateway points to active appapi endpoint
  if (apiUrl.includes('waba.advaitdigital.co.in/api/smsapi')) {
    apiUrl = apiUrl.replace('waba.advaitdigital.co.in', 'appapi.advaitdigital.co.in');
  }

  if (!overrideConfig?.bypassEnabledCheck && (enabled === 'false' || enabled === '0')) {
    console.log('[SMS API] SMS sending is disabled in settings.');
    return { success: false, reason: 'SMS sending is disabled in settings' };
  }

  if (!apiKey) {
    console.warn('[SMS API] No API Key found for SMS sending. Please configure it in Admin Settings.');
    return { success: false, reason: 'No API Key configured' };
  }

  const queryParams = new URLSearchParams({
    key: apiKey.trim(),
    route: String(route || '1').trim(),
    sender: String(sender || 'ADAVAT').trim(),
    number: cleanNumber,
    sms: smsText,
    templateid: String(templateId || '').trim(),
  });

  const fullUrl = `${apiUrl.replace(/\/+$/, '')}?${queryParams.toString()}`;

  try {
    const resp = await fetch(fullUrl, {
      method: 'GET',
      signal: AbortSignal.timeout(10000),
    });

    const respText = await resp.text();

    if (resp.ok) {
      console.log(`[OK] [SMS API] SMS sent to ${cleanNumber}. Response: ${respText.slice(0, 200)}`);
      return { success: true, response: respText };
    } else {
      console.error(`[ERROR] [SMS API] Failed to send SMS to ${cleanNumber}. Status: ${resp.status}, Response: ${respText.slice(0, 200)}`);
      return { success: false, status: resp.status, response: respText };
    }
  } catch (err) {
    console.error(`[ERROR] [SMS API] Network error sending SMS to ${cleanNumber}:`, err.message);
    return { success: false, error: err.message };
  }
}


/**
 * Dispatch notification URLs for all 4 channels (SMS, RCS, WABA, Voice Call).
 * Reads pre-configured URLs from site_settings and fires HTTP GET with ?phone= parameter.
 */
async function dispatchNotificationUrls({ phone }) {
  const cleanNumber = normalizeSmsPhoneNumber(phone);
  if (!cleanNumber || cleanNumber.length < 10) {
    console.warn(`[Notification URLs] Skipped: invalid phone "${phone}"`);
    return;
  }

  const urlKeys = [
    'notification_sms_url',
    'notification_rcs_url',
    'notification_waba_url',
    'notification_voicecall_url',
  ];

  let urlMap = {};
  try {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: urlKeys } },
    });
    for (const r of rows) urlMap[r.key] = r.value;
  } catch (dbErr) {
    console.error('[Notification URLs] DB read failed:', dbErr.message);
    return;
  }

  const channels = [
    { key: 'notification_sms_url', label: 'SMS' },
    { key: 'notification_rcs_url', label: 'RCS' },
    { key: 'notification_waba_url', label: 'WhatsApp' },
    { key: 'notification_voicecall_url', label: 'Voice Call' },
  ];

  const tasks = channels
    .filter(ch => urlMap[ch.key]?.trim())
    .map(async (ch) => {
      const baseUrl = urlMap[ch.key].trim().replace(/\/+$/, '');
      const separator = baseUrl.includes('?') ? '&' : '?';
      const fullUrl = `${baseUrl}${separator}phone=${encodeURIComponent(cleanNumber)}`;

      try {
        const resp = await fetch(fullUrl, {
          method: 'GET',
          signal: AbortSignal.timeout(10000),
        });
        if (resp.ok) {
          console.log(`[OK] [Notification ${ch.label}] Hit ${fullUrl}`);
        } else {
          const errText = await resp.text();
          console.error(`[ERROR] [Notification ${ch.label}] Status ${resp.status}: ${errText.slice(0, 200)}`);
        }
      } catch (err) {
        console.error(`[ERROR] [Notification ${ch.label}] Network error for ${fullUrl}:`, err.message);
      }
    });

  await Promise.allSettled(tasks);
}


/**
 * Compile JSON email configuration to standard responsive HTML
 */
function generateHtmlFromConfig(config) {
  const c = {
    headerTitle: config.headerTitle || "Advait Digital",
    headerSubtitle: config.headerSubtitle || "Digital Services",
    greeting: config.greeting || "Thank You, {{name}}! ",
    mainText: config.mainText || "We've received your enquiry for {{service}}. Our expert team is already reviewing your request and will reach out to you on {{phone}} within 24 hours.",
    step1: config.step1 || "Our team reviews your requirements",
    step2: config.step2 || "A dedicated expert calls you for a free consultation",
    step3: config.step3 || "We set up a live demo tailored to your business",
    buttonText: config.buttonText || "Visit Our Website",
    buttonUrl: config.buttonUrl || "https://advaitdigital.co.in",
    footerLine1: config.footerLine1 || "Advait Digital",
    footerLine2: config.footerLine2 || "",
    footerPhone: config.footerPhone || "+91 82829 82829",
    footerEmail: config.footerEmail || "sales@advaitteleservices.com",
    logoBase64: config.logoBase64 || "https://advaitdigital.co.in/favicon.png"
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet">
  <title>Thank You</title>
</head>
<body style="margin:0;padding:0;background-color:#f2f1e5;font-family:'Inter',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f2f1e5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <!-- Header -->
          <tr>
            <td style="background:#2c2927;padding:32px 40px;text-align:center;border-bottom:4px solid #f36308;">
              <img src="${c.logoBase64}" alt="Advait Digital" width="64" height="64" style="border-radius:14px;margin-bottom:16px;display:block;margin-left:auto;margin-right:auto;" />
              <h1 style="margin:0;font-size:26px;font-weight:800;color:#ffffff;letter-spacing:0.3px;">${c.headerTitle}</h1>
              <p style="margin:6px 0 0;font-size:12px;color:#f36308;font-weight:600;text-transform:uppercase;letter-spacing:2px;">${c.headerSubtitle}</p>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:40px 40px 32px;">
              <h2 style="margin:0 0 8px;font-size:22px;font-weight:800;color:#2c2927;">${c.greeting}</h2>
              <p style="margin:0 0 24px;font-size:15px;color:#3d3936;line-height:1.7;">${c.mainText}</p>
              <hr style="border:none;border-top:1px solid #f2f1e5;margin:0 0 24px;" />
              <h3 style="margin:0 0 16px;font-size:16px;font-weight:700;color:#2c2927;">What Happens Next?</h3>
              <table cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <table cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="width:36px;vertical-align:top;">
                          <div style="width:28px;height:28px;border-radius:50%;background:#f36308;color:#fff;text-align:center;line-height:28px;font-size:13px;font-weight:700;">1</div>
                        </td>
                        <td style="padding-left:12px;vertical-align:middle;">
                          <p style="margin:0;font-size:14px;color:#3d3936;font-weight:600;">${c.step1}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <table cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="width:36px;vertical-align:top;">
                          <div style="width:28px;height:28px;border-radius:50%;background:#f36308;color:#fff;text-align:center;line-height:28px;font-size:13px;font-weight:700;">2</div>
                        </td>
                        <td style="padding-left:12px;vertical-align:middle;">
                          <p style="margin:0;font-size:14px;color:#3d3936;font-weight:600;">${c.step2}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:10px 0;vertical-align:top;">
                    <table cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="width:36px;vertical-align:top;">
                          <div style="width:28px;height:28px;border-radius:50%;background:#f36308;color:#fff;text-align:center;line-height:28px;font-size:13px;font-weight:700;">3</div>
                        </td>
                        <td style="padding-left:12px;vertical-align:middle;">
                          <p style="margin:0;font-size:14px;color:#3d3936;font-weight:600;">${c.step3}</p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
              <div style="margin:32px 0 0;text-align:center;">
                <a href="${c.buttonUrl}" style="display:inline-block;background:#f36308;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:14px 36px;border-radius:50px;letter-spacing:0.3px;">${c.buttonText}</a>
              </div>
            </td>
          </tr>
          <!-- Contact Strip -->
          <tr>
            <td style="background:#fbfbf7;padding:24px 40px;border-top:1px solid #f2f1e5;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:12px;color:#3d3936;line-height:1.8;">
                    <strong style="color:#2c2927;">${c.footerLine1}</strong><br />
                    ${c.footerLine2}<br />
                    Phone: <a href="tel:${c.footerPhone.replace(/\s+/g, '')}" style="color:#f36308;text-decoration:none;">${c.footerPhone}</a> &nbsp;|&nbsp;
                    Email: <a href="mailto:${c.footerEmail}" style="color:#f36308;text-decoration:none;">${c.footerEmail}</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#2c2927;padding:16px 40px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#94a3b8;">
                (c) 2025 ${c.headerTitle}. All rights reserved.<br />
                You are receiving this email because you submitted an enquiry on our website.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Fetch the Thank You email template from DB and replace placeholders
 */
async function buildThankYouEmail({ name, phone, service }) {
  try {
    const template = await prisma.emailTemplate.findUnique({
      where: { key: 'customer_thankyou' }
    });
    if (!template) return null;

    let rawBody = template.bodyHtml;
    let attachments = [];

    if (rawBody.trim().startsWith('{')) {
      try {
        const config = JSON.parse(rawBody);

        // Keep logo inline in HTML body instead of attaching it via CID attachments
        if (!config.logoBase64) {
          config.logoBase64 = 'https://advaitdigital.co.in/favicon.png';
        }

        rawBody = generateHtmlFromConfig(config);
      } catch (e) {
        console.error('[ERROR] Failed parsing email config JSON, falling back to raw body:', e.message);
      }
    }

    const replace = (str) =>
      str
        .replace(/\{\{name\}\}/g, escapeHtml(name))
        .replace(/\{\{phone\}\}/g, escapeHtml(phone))
        .replace(/\{\{service\}\}/g, escapeHtml(service));

    return {
      subject: replace(template.subject),
      html: replace(rawBody),
      attachments
    };
  } catch (err) {
    console.error('[ERROR] [Backend] Could not fetch email template:', err.message);
    return null;
  }
}

function buildReminderEmail({ name, phone, service }) {
  const safeName = escapeHtml(name || 'there');
  const safePhone = escapeHtml(phone || 'Not provided');
  const safeService = escapeHtml(service || 'your selected service');

  return {
    subject: `Quick Reminder: Your ${service || 'Service'} Enquiry with Advait Digital`,
    attachments: [],
    html: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Advait Digital Reminder</title>
</head>
<body style="margin:0;padding:0;background-color:#f2f1e5;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f2f1e5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:#2c2927;padding:32px 40px;text-align:center;border-bottom:4px solid #f36308;">
              <img src="https://advaitdigital.co.in/favicon.png" alt="Advait Digital" width="64" height="64" style="border-radius:14px;margin-bottom:16px;display:block;margin-left:auto;margin-right:auto;" />
              <h1 style="margin:0;font-size:26px;font-weight:800;color:#ffffff;letter-spacing:0.3px;">Advait Digital</h1>
              <p style="margin:6px 0 0;font-size:12px;color:#f36308;font-weight:700;text-transform:uppercase;letter-spacing:2px;">Enquiry Follow-up</p>
            </td>
          </tr>
          <tr>
            <td style="padding:40px 40px 32px;">
              <h2 style="margin:0 0 10px;font-size:22px;font-weight:800;color:#2c2927;">Hello ${safeName},</h2>
              <p style="margin:0 0 18px;font-size:15px;color:#3d3936;line-height:1.7;">
                You recently enquired with Advait Digital about <strong>${safeService}</strong>. This is a gentle reminder that our team is ready to help you explore the right communication solution for your campaign or business.
              </p>
              <table cellpadding="0" cellspacing="0" width="100%" style="background:#fbfbf7;border:1px solid #eee8da;border-radius:14px;margin:24px 0;">
                <tr>
                  <td style="padding:18px 20px;">
                    <p style="margin:0 0 12px;font-size:13px;color:#f36308;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;">Your Enquiry Details</p>
                    <p style="margin:0 0 8px;font-size:14px;color:#2c2927;line-height:1.6;"><strong>Service:</strong> ${safeService}</p>
                    <p style="margin:0;font-size:14px;color:#2c2927;line-height:1.6;"><strong>Mobile:</strong> ${safePhone}</p>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 24px;font-size:15px;color:#3d3936;line-height:1.7;">
                If you have already connected with our team, please ignore this reminder. Otherwise, you can reply to this email or contact us for quick assistance.
              </p>
              <div style="margin:30px 0 0;text-align:center;">
                <a href="https://advaitdigital.co.in" style="display:inline-block;background:#f36308;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;padding:14px 34px;border-radius:50px;letter-spacing:0.3px;">Visit Our Website</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#fbfbf7;padding:24px 40px;border-top:1px solid #f2f1e5;">
              <p style="margin:0;font-size:12px;color:#3d3936;line-height:1.8;">
                <strong style="color:#2c2927;">Advait Digital</strong><br />
                Phone: <a href="tel:+918282982829" style="color:#f36308;text-decoration:none;">+91 82829 82829</a> &nbsp;|&nbsp;
                Email: <a href="mailto:sales@advaitteleservices.com" style="color:#f36308;text-decoration:none;">sales@advaitteleservices.com</a>
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#2c2927;padding:16px 40px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#94a3b8;">
                You are receiving this reminder because you submitted an enquiry on the Advait Digital website.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
  };
}

async function sendReminderEmailForLead(lead) {
  if (!isValidEmail(lead.email)) return false;

  const transporter = createSmtpTransporter();
  if (!transporter) {
    throw new Error('SMTP transporter is not configured');
  }

  const reminder = buildReminderEmail({
    name: lead.name,
    phone: lead.phone,
    service: lead.service,
  });

  await transporter.sendMail({
    from: getSmtpFrom('Advait Digital'),
    to: lead.email,
    subject: reminder.subject,
    html: reminder.html,
    attachments: reminder.attachments,
  });

  return true;
}

let reminderProcessorRunning = false;

async function processReminderEmails() {
  if (!REMINDER_EMAIL_ENABLED || reminderProcessorRunning) return;

  reminderProcessorRunning = true;

  try {
    const now = new Date();
    const staleLockCutoff = new Date(now.getTime() - REMINDER_EMAIL_LOCK_MINUTES * 60 * 1000);
    const claimableReminderWhere = {
      email: { not: null },
      reminderDueAt: { lte: now },
      reminderSentAt: null,
      reminderAttempts: { lt: REMINDER_EMAIL_MAX_ATTEMPTS },
      OR: [
        { reminderLockedAt: null },
        { reminderLockedAt: { lt: staleLockCutoff } },
      ],
    };

    const dueLeads = await prisma.lead.findMany({
      where: claimableReminderWhere,
      orderBy: { reminderDueAt: 'asc' },
      take: REMINDER_EMAIL_BATCH_SIZE,
    });

    for (const lead of dueLeads) {
      const claim = await prisma.lead.updateMany({
        where: {
          id: lead.id,
          ...claimableReminderWhere,
        },
        data: {
          reminderLockedAt: now,
          reminderAttempts: { increment: 1 },
          reminderLastError: null,
        },
      });

      if (claim.count !== 1) continue;

      const queued = enqueueBackgroundJob(async () => {
        try {
          await sendReminderEmailForLead(lead);
          await prisma.lead.update({
            where: { id: lead.id },
            data: {
              reminderSentAt: new Date(),
              reminderLockedAt: null,
              reminderLastError: null,
            },
          });
          console.log(`[OK] [Reminder] Email sent to ${lead.email}`);
        } catch (err) {
          const message = normalizeText(err.message || 'Reminder email failed', 500);
          await prisma.lead.update({
            where: { id: lead.id },
            data: {
              reminderLockedAt: null,
              reminderLastError: message,
            },
          });
          console.error(`[ERROR] [Reminder] Failed for lead ${lead.id}: ${message}`);
        }
      });

      if (!queued) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            reminderLockedAt: null,
            reminderLastError: 'Background queue is full',
          },
        });
      }
    }
  } catch (err) {
    console.error('[ERROR] [Reminder] Processor failed:', err.message);
  } finally {
    reminderProcessorRunning = false;
  }
}

/**
 * Admin auth middleware - validates Bearer token from ADMIN_SECRET env
 */
function requireAdmin(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';

  if (!verifyAdminToken(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ============================================================
// MAIN API: Submit Lead
// ============================================================
app.post('/api/submit-lead', leadLimiter, async (req, res) => {
  const name = normalizeText(req.body.name, 120);
  const phone = normalizeText(req.body.phone, 30);
  const email = normalizeText(req.body.email, 180);
  const service = normalizeText(req.body.service, 180);
  const message = normalizeText(req.body.message, 2000);
  const sourceForm = normalizeText(req.body.sourceForm || 'Website Form', 150);

  if (!name || !phone || !service) {
    return res.status(400).json({ error: 'Name, phone, and service are required fields.' });
  }

  if (email && email !== 'Not provided' && !isValidEmail(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const customerEmail = email && email !== 'Not provided' && isValidEmail(email) ? email : null;
  const reminderDueAt = REMINDER_EMAIL_ENABLED && customerEmail
    ? new Date(Date.now() + REMINDER_EMAIL_DELAY_HOURS * 60 * 60 * 1000)
    : null;

  const visitorIp =
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.socket?.remoteAddress || '';

  console.log(`[Lead] Instant lead received from ${name} (${phone}) - Service: ${service}`);

  // Save the lead before returning success so CMS tracking stays reliable.
  let createdLead;
  try {
    createdLead = await prisma.lead.create({
      data: {
        name,
        phone,
        email: customerEmail,
        service,
        message: message || null,
        sourceForm,
        ipAddress: visitorIp || null,
        reminderDueAt,
      }
    });
    console.log(`[DB] Lead saved for ${name} (${phone})`);
  } catch (dbErr) {
    console.error('[ERROR] [DB] Failed to save lead:', dbErr.message);
    return res.status(500).json({ error: 'Could not save your enquiry right now. Please try again.' });
  }

  enqueueBackgroundJob(() => syncLeadToSheetById(createdLead.id));

  res.json({
    success: true,
    message: 'Enquiry submitted successfully!'
  });

  // Background processing: emails + WABA. The queue prevents spikes from
  // creating unlimited SMTP/WABA work while keeping the form response fast.
  enqueueBackgroundJob(async () => {

    // Legacy duplicate-save block removed from runtime.
    /*
    try {
      await Promise.resolve({
        data: {
          name,
          phone,
          email: email || null,
          service,
          message: message || null,
          sourceForm,
          ipAddress: visitorIp || null,
        }
      });
      console.log(`[OK] [DB] Lead saved for ${name} (${phone})`);
    } catch (dbErr) {
      console.error('[ERROR] [DB] Failed to save lead:', dbErr.message);
    }

    */

    const transporter = createSmtpTransporter();

    // 2. Send admin notification email (existing behaviour)
    if (transporter) {
      try {
        const userEmail = process.env.SMTP_USER || 'support@advaitteleservices.com';
        const rawFrom = (process.env.SMTP_FROM || '').trim();
        let smtpFrom = `"Advait Digital Website" <${userEmail}>`;

        if (rawFrom.includes('<') && rawFrom.includes('>')) {
          smtpFrom = rawFrom;
        } else if (rawFrom.includes('@')) {
          smtpFrom = `"Advait Digital Website" <${rawFrom}>`;
        }

        const safeLead = {
          name: escapeHtml(name),
          phone: escapeHtml(phone),
          email: escapeHtml(email || 'Not provided'),
          service: escapeHtml(service),
          sourceForm: escapeHtml(sourceForm),
          message: escapeHtml(message),
        };

        const adminMailOptions = {
          from: smtpFrom,
          to: process.env.NOTIFY_EMAIL || 'sales@advaitteleservices.com',
          subject: `New Lead: ${name} (${service})`,
          html: `
            <div style="font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
              <!-- Header with hosted brand logo -->
              <div style="background: #0f172a; padding: 28px 24px; text-align: center; border-bottom: 4px solid #ff6b00;">
                <img src="https://advaitdigital.co.in/favicon.png" alt="Advait Digital Logo" style="width: 72px; height: 72px; border-radius: 16px; margin-bottom: 12px; display: inline-block; box-shadow: 0 4px 10px rgba(0,0,0,0.3);" />
                <h2 style="margin: 0; font-size: 22px; font-weight: 800; color: #ffffff; letter-spacing: 0.5px;">NEW LEAD RECEIVED</h2>
                <p style="margin: 6px 0 0; font-size: 13px; color: #94a3b8; font-weight: 500;">Advait Digital Website Lead Alert</p>
              </div>

              <!-- Lead Details Table -->
              <div style="padding: 28px 24px;">
                <table style="width: 100%; border-collapse: collapse;">
                  <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 700; color: #64748b; text-transform: uppercase; width: 130px;">Full Name</td>
                    <td style="padding: 12px 0; font-size: 15px; font-weight: 700; color: #0f172a;">${safeLead.name}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 700; color: #64748b; text-transform: uppercase;">Mobile No</td>
                    <td style="padding: 12px 0; font-size: 16px; font-weight: 800; color: #ff6b00;">${safeLead.phone}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 700; color: #64748b; text-transform: uppercase;">Email Address</td>
                    <td style="padding: 12px 0; font-size: 14px; font-weight: 600; color: #2563eb;">${safeLead.email}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 700; color: #64748b; text-transform: uppercase;">Service</td>
                    <td style="padding: 12px 0; font-size: 15px; font-weight: 700; color: #0f172a;">${safeLead.service}</td>
                  </tr>
                  <tr style="border-bottom: 1px solid #f1f5f9;">
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 700; color: #64748b; text-transform: uppercase;">Form Source</td>
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 600; color: #475569;">${safeLead.sourceForm}</td>
                  </tr>
                  ${message ? `
                  <tr>
                    <td style="padding: 12px 0; font-size: 13px; font-weight: 700; color: #64748b; text-transform: uppercase;">Message</td>
                    <td style="padding: 12px 0; font-size: 14px; color: #334155; line-height: 1.5;">${safeLead.message}</td>
                  </tr>
                  ` : ''}
                </table>
              </div>

              <!-- Footer -->
              <div style="background: #f8fafc; padding: 18px 24px; text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #f1f5f9; font-weight: 500;">
                Advait Digital Automated Lead Notification System
              </div>
            </div>
          `
        };

        await transporter.sendMail(adminMailOptions);
        console.log(`[OK] [Backend SMTP] Admin notification email sent`);
      } catch (mailErr) {
        console.error('[ERROR] [Backend SMTP] Admin email error:', mailErr.message);
      }

      // 3. Send Thank You email to customer (only if they provided an email)
      if (customerEmail) {
        try {
          const tmpl = await buildThankYouEmail({ name, phone, service });
          if (tmpl) {
            const userEmail = process.env.SMTP_USER || 'sales@advaitteleservices.com';
            const rawFrom = (process.env.SMTP_FROM || '').trim();
            let smtpFrom = `"Advait Digital" <${userEmail}>`;
            if (rawFrom.includes('<') && rawFrom.includes('>')) smtpFrom = rawFrom;
            else if (rawFrom.includes('@')) smtpFrom = `"Advait Digital" <${rawFrom}>`;

            await transporter.sendMail({
              from: smtpFrom,
              to: customerEmail,
              subject: tmpl.subject,
              html: tmpl.html,
              attachments: tmpl.attachments
            });
            console.log(`[OK] [Backend SMTP] Thank You email sent to ${customerEmail}`);
          }
        } catch (tyErr) {
          console.error('[ERROR] [Backend SMTP] Thank You email error:', tyErr.message);
        }
      }
    }

    // 4. Dispatch WABA Lead
    await sendWabaLead({ name, phone, email, service, sourceForm, message });

    // 5. Dispatch SMS confirmation/template to customer
    await sendCustomerSms({ phone, name, service });

    // 6. Dispatch notification URLs (SMS, RCS, WhatsApp, Voice Call)
    await dispatchNotificationUrls({ phone });
  });
});

// ============================================================
// ADVAIT AI CHATBOT API
// ============================================================
async function getChatbotSettings() {
  const defaults = {
    enabled: true,
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || '',
  };
  try {
    const rows = await prisma.siteSetting.findMany({
      where: { key: { in: ['chatbot_enabled', 'gemini_api_key'] } },
    });
    const map = {};
    for (const r of rows) map[r.key] = r.value;
    return {
      enabled: map.chatbot_enabled !== 'false',
      apiKey: map.gemini_api_key || defaults.apiKey,
      model: defaults.model,
    };
  } catch {
    return defaults;
  }
}

app.get('/api/chat/config', async (req, res) => {
  try {
    const cfg = await getChatbotSettings();
    res.json({ enabled: cfg.enabled });
  } catch {
    res.json({ enabled: true });
  }
});

app.post('/api/chat', chatLimiter, async (req, res) => {
  const message = normalizeText(req.body?.message, 1200);
  const history = Array.isArray(req.body?.history) ? req.body.history : [];

  if (!message) {
    return res.status(400).json({ error: 'Please type a message.' });
  }

  try {
    const cfg = await getChatbotSettings();
    if (!cfg.enabled) {
      return res.status(503).json({ error: 'Chatbot is currently unavailable.' });
    }
    const result = await generateChatbotReply({
      message,
      history,
      apiKey: cfg.apiKey,
      model: cfg.model,
    });
    res.json({
      success: true,
      reply: result.reply,
      mode: result.mode,
      suggestLeadCapture: Boolean(result.suggestLeadCapture),
    });
  } catch (err) {
    console.error('[ERROR] [Chatbot] failed:', err.message);
    res.status(500).json({ error: 'Could not process message right now. Please try again.' });
  }
});

// ============================================================
// ANALYTICS
// ============================================================
app.post('/api/analytics/visit', async (req, res) => {
  try {
    if (String(req.body.page || '').startsWith('/admin')) {
      return res.json({ success: true, skipped: true });
    }

    const visitorIp =
      req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress || '';

    const count = await recordVisit({ ...req.body, ip: visitorIp });
    res.json({ success: true, totalCount: count });
  } catch (err) {
    console.error('[ERROR] [Analytics] visit record error:', err.message);
    res.json({ success: false });
  }
});

app.get('/api/analytics/public-stats', async (req, res) => {
  try {
    const stats = await getStats();
    res.json({
      totalCount: stats.totalCount,
      todayCount: stats.todayCount,
      weekCount: stats.weekCount,
      dailyVisits: stats.dailyVisits,
      topPages: stats.topPages,
      deviceBreakdown: stats.deviceBreakdown,
      lastUpdated: stats.lastUpdated,
    });
  } catch (err) {
    console.error('[ERROR] [Analytics] stats error:', err.message);
    res.status(500).json({ error: 'Stats unavailable' });
  }
});

// ============================================================
// ADMIN API - all routes protected by ADMIN_SECRET Bearer token
// ============================================================

app.use('/api/admin', adminLimiter);

/**
 * POST /api/admin/login
 * Returns success if the password matches ADMIN_SECRET
 */
app.post('/api/admin/login', adminLoginLimiter, (req, res) => {
  const { email, password } = req.body;
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@advaitdigital.co.in';

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  if (
    email.toLowerCase().trim() !== adminEmail.toLowerCase().trim() ||
    !verifyAdminPassword(password)
  ) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  res.json({ success: true, token: createAdminToken(adminEmail) });
});

/**
 * GET /api/admin/stats
 * Dashboard stat counts by status
 */
app.get('/api/admin/stats', requireAdmin, async (req, res) => {
  try {
    const result = await prisma.$queryRaw`
      SELECT
        COUNT(*)::int                                     AS total,
        COUNT(*) FILTER (WHERE status = 'New')::int       AS new_leads,
        COUNT(*) FILTER (WHERE status = 'Contacted')::int AS contacted,
        COUNT(*) FILTER (WHERE status = 'Converted')::int AS converted,
        COUNT(*) FILTER (WHERE status = 'Closed')::int    AS closed,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS this_week,
        COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '1 day')::int  AS today
      FROM leads
    `;
    res.json(result[0] || {
      total: 0,
      new_leads: 0,
      contacted: 0,
      converted: 0,
      closed: 0,
      this_week: 0,
      today: 0
    });
  } catch (err) {
    console.error('[ERROR] [Admin] stats error:', err.message);
    res.status(500).json({ error: 'Could not fetch stats' });
  }
});

/**
 * GET /api/admin/leads?page=1&limit=20&status=&search=
 * Paginated leads list
 */
app.get('/api/admin/leads', requireAdmin, async (req, res) => {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit  = Math.min(100, parseInt(req.query.limit || '20', 10));
    const status = req.query.status || '';
    const search = req.query.search || '';
    const offset = (page - 1) * limit;

    const where = {};
    if (status) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const total = await prisma.lead.count({ where });

    const leads = await prisma.lead.findMany({
      where,
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        service: true,
        sourceForm: true,
        status: true,
        message: true,
        createdAt: true,
      },
      orderBy: { id: 'desc' },
      take: limit,
      skip: offset,
    });

    const mappedLeads = leads.map(l => ({
      ...l,
      source_form: l.sourceForm,
      created_at: l.createdAt
    }));

    res.json({
      leads: mappedLeads,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    console.error('[ERROR] [Admin] fetch leads error:', err.message);
    res.status(500).json({ error: 'Could not fetch leads' });
  }
});

/**
 * PATCH /api/admin/leads/:id/status
 * Update lead status
 */
app.patch('/api/admin/leads/:id/status', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const allowed = ['New', 'Contacted', 'Converted', 'Closed'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status value' });
  }
  try {
    const lead = await prisma.lead.update({
      where: { id: parseInt(id, 10) },
      data: {
        status,
        sheetSyncedAt: null,
        sheetSyncAttempts: 0,
        sheetSyncError: null,
      }
    });
    enqueueBackgroundJob(() => syncLeadToSheetById(lead.id));
    res.json({ success: true });
  } catch (err) {
    console.error('[ERROR] [Admin] status update error:', err.message);
    res.status(500).json({ error: 'Could not update status' });
  }
});

/**
 * PATCH /api/admin/leads/:id/notes
 * Update lead notes
 */
app.patch('/api/admin/leads/:id/notes', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { notes } = req.body;
  try {
    await prisma.lead.update({
      where: { id: parseInt(id, 10) },
      data: { notes: notes || null }
    });
    res.json({ success: true });
  } catch (err) {
    console.error('[ERROR] [Admin] notes update error:', err.message);
    res.status(500).json({ error: 'Could not update notes' });
  }
});

/**
 * DELETE /api/admin/leads/:id
 * Delete a lead
 */
app.delete('/api/admin/leads/:id', requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await prisma.lead.delete({
      where: { id: parseInt(id, 10) }
    });
    res.json({ success: true });
  } catch (err) {
    console.error('[ERROR] [Admin] delete error:', err.message);
    res.status(500).json({ error: 'Could not delete lead' });
  }
});

/**
 * GET /api/admin/leads/export
 * CSV export of all leads
 */
app.get('/api/admin/leads/export', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    console.log(`[EXPORT] [Backend] Export requested with status filter: "${status || 'All'}"`);
    
    const where = {};
    if (status && status !== 'All') {
      where.status = status;
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { id: 'desc' }
    });

    const header = 'ID,Name,Phone,Email,Service,Source Form,Status,Message,Date\n';
    const rows = leads.map(r =>
      [
        r.id,
        csvCell(r.name),
        csvCell(r.phone),
        csvCell(r.email || ''),
        csvCell(r.service || ''),
        csvCell(r.sourceForm || ''),
        csvCell(r.status),
        csvCell(r.message || ''),
        csvCell(new Date(r.createdAt).toISOString())
      ].join(',')
    ).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="advait_leads.csv"');
    res.send(header + rows);
  } catch (err) {
    console.error('[ERROR] [Admin] export error:', err.message);
    res.status(500).json({ error: 'Could not export leads' });
  }
});

/**
 * GET /api/admin/template
 * Get the Thank You email template
 */
app.get('/api/admin/template', requireAdmin, async (req, res) => {
  try {
    const template = await prisma.emailTemplate.findUnique({
      where: { key: 'customer_thankyou' }
    });
    if (!template) return res.status(404).json({ error: 'Template not found' });
    res.json({
      key: template.key,
      subject: template.subject,
      body_html: template.bodyHtml,
      updated_at: template.updatedAt
    });
  } catch (err) {
    console.error('[ERROR] [Admin] template fetch error:', err.message);
    res.status(500).json({ error: 'Could not fetch template' });
  }
});

/**
 * PUT /api/admin/template
 * Update the Thank You email template
 */
app.put('/api/admin/template', requireAdmin, async (req, res) => {
  const { subject, body_html } = req.body;
  if (!subject || !body_html) {
    return res.status(400).json({ error: 'Subject and body_html are required' });
  }
  try {
    await prisma.emailTemplate.update({
      where: { key: 'customer_thankyou' },
      data: {
        subject,
        bodyHtml: body_html
      }
    });
    res.json({ success: true });
  } catch (err) {
    console.error('[ERROR] [Admin] template update error:', err.message);
    res.status(500).json({ error: 'Could not update template' });
  }
});

// ============================================================
// SITE SETTINGS (admin-managed config stored in DB)
// ============================================================

/**
 * GET /api/admin/settings
 * Returns all site settings as a key→value map
 */
app.get('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const rows = await prisma.siteSetting.findMany();
    const settings = {
      waba_api_key: '',
      waba_enquiry_url: 'https://waba.advaitdigital.co.in',
      sms_enabled: 'true',
      sms_api_key: '',
      sms_sender_id: DEFAULT_SMS_SENDER,
      sms_route: DEFAULT_SMS_ROUTE,
      sms_template_id: DEFAULT_SMS_TEMPLATE_ID,
      sms_message: DEFAULT_SMS_TEMPLATE,
      sms_api_url: DEFAULT_SMS_API_URL,
      notification_sms_url: '',
      notification_rcs_url: '',
      notification_waba_url: '',
      notification_voicecall_url: '',
      chatbot_enabled: 'true',
      gemini_api_key: '',
    };
    for (const row of rows) {
      settings[row.key] = row.value;
    }
    res.json({ settings });
  } catch (err) {
    console.error('[ERROR] [Admin] settings fetch error:', err.message);
    res.status(500).json({ error: 'Could not fetch settings' });
  }
});

/**
 * PUT /api/admin/settings
 * Upserts one or more settings. Body: { key: value, ... }
 */
app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const updates = req.body || {};
    const allowedKeys = [
      'waba_api_key',
      'waba_enquiry_url',
      'sms_enabled',
      'sms_api_key',
      'sms_sender_id',
      'sms_route',
      'sms_template_id',
      'sms_message',
      'sms_api_url',
      'notification_sms_url',
      'notification_rcs_url',
      'notification_waba_url',
      'notification_voicecall_url',
      'chatbot_enabled',
      'gemini_api_key',
    ];
    const ops = [];

    for (const [key, value] of Object.entries(updates)) {
      if (!allowedKeys.includes(key)) continue;
      if (typeof value !== 'string') continue;
      ops.push(
        prisma.siteSetting.upsert({
          where: { key },
          update: { value: value.trim() },
          create: { key, value: value.trim() },
        })
      );
    }

    if (ops.length === 0) {
      return res.status(400).json({ error: 'No valid settings provided' });
    }

    await Promise.all(ops);
    // Bust the cached transporter so new key is picked up immediately
    smtpTransporter = null;
    res.json({ success: true, updated: Object.keys(updates).filter(k => allowedKeys.includes(k)) });
  } catch (err) {
    console.error('[ERROR] [Admin] settings update error:', err.message);
    res.status(500).json({ error: 'Could not update settings' });
  }
});

/**
 * POST /api/admin/test-sms
 * Sends a live test SMS to the provided phone number using current or draft settings
 */
app.post('/api/admin/test-sms', requireAdmin, async (req, res) => {
  try {
    const { phone, apiKey, sender, route, templateId, message, apiUrl } = req.body;
    if (!phone) {
      return res.status(400).json({ error: 'Phone number is required for test SMS' });
    }

    const result = await sendCustomerSms({
      phone,
      name: 'Test Admin',
      service: 'Test Service',
      overrideConfig: {
        apiKey,
        sender,
        route,
        templateId,
        message,
        apiUrl,
        bypassEnabledCheck: true,
      },
    });

    if (result.success) {
      res.json({ success: true, message: 'Test SMS sent successfully!', details: result });
    } else {
      let errorMsg = result.reason || result.error || 'Failed to send test SMS';
      if (result.response) {
        try {
          const parsed = JSON.parse(result.response);
          if (parsed.message) errorMsg = parsed.message;
        } catch {
          errorMsg = result.response;
        }
      }
      res.status(400).json({
        error: errorMsg,
        details: result,
      });
    }
  } catch (err) {
    console.error('[ERROR] [Admin] test SMS error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

prepareDatabase();

app.listen(PORT, () => {
  console.log(`[START] Advait Digital Backend API Server running on port ${PORT}`);
  if (REMINDER_EMAIL_ENABLED) {
    const intervalMs = REMINDER_EMAIL_CHECK_INTERVAL_MINUTES * 60 * 1000;
    console.log(`[START] Reminder emails enabled. Checking every ${REMINDER_EMAIL_CHECK_INTERVAL_MINUTES} minutes.`);
    setTimeout(processReminderEmails, 30 * 1000);
    setInterval(processReminderEmails, intervalMs);
  }
  if (isGoogleSheetsSyncConfigured()) {
    const intervalMs = GOOGLE_SHEETS_SYNC_INTERVAL_MINUTES * 60 * 1000;
    console.log(`[START] Google Sheets lead sync enabled. Checking every ${GOOGLE_SHEETS_SYNC_INTERVAL_MINUTES} minutes.`);
    setTimeout(processPendingSheetSync, 5 * 1000);
    setInterval(processPendingSheetSync, intervalMs);
  } else {
    console.warn('[START] Google Sheets lead sync disabled: service account credentials are not configured.');
  }
});
