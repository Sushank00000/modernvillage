// Citizen login with an email code (free), and the locked identity used for reports.
// The citizen verifies their email with a one-time code. Their reports carry that email and the
// phone number they registered with. The server sets both, and clients cannot change them.
import crypto from 'node:crypto';
import { HttpError } from './errors.js';
import { createSession, subjectFor, endSession } from './sessions.js';

const CODE_TTL_MS = 5 * 60 * 1000;       // a code is valid for 5 minutes
const RESEND_WAIT_MS = 60 * 1000;        // wait 1 minute between codes
const MAX_CODES_PER_HOUR = 5;            // codes per email address per hour
const MAX_ATTEMPTS = 5;                  // wrong tries before the code is cancelled
const SESSION_TTL_MS = 30 * 24 * 3600e3; // citizens stay logged in for 30 days
const MAX_REPORTS_PER_DAY = 5;           // reports per verified account per day

const otps = new Map();      // email -> { hash, salt, expires, attempts, sentAt, sentTimes[], phone }

export function normalizeEmail(input) {
  const e = String(input || '').trim().toLowerCase();
  return e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null;
}

// Accepts 10-digit Indian mobile numbers, optionally with +91 or a leading 0.
export function normalizePhone(input) {
  let digits = String(input || '').replace(/[\s\-()+]/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

export function maskPhone(phone) {
  return phone ? `XXXXXX${String(phone).slice(-4)}` : '';
}

// ab***@gmail.com
export function maskEmail(email) {
  if (!email) return '';
  const [name, domain] = String(email).split('@');
  return `${name.slice(0, 2)}***@${domain}`;
}

export function blockActive(c) {
  return Boolean(c && c.blocked_until && new Date(c.blocked_until).getTime() > Date.now());
}

// Throws if the account is blocked (a block comes from repeated strikes for irrelevant photos).
export function assertNotBlocked(c) {
  if (blockActive(c)) {
    const until = new Date(c.blocked_until).toLocaleDateString('en-IN');
    throw new HttpError(403, `Your account is blocked until ${until}. Reason: ${c.block_reason || 'see the panchayat'}`);
  }
}

const hashCode = (code, salt) => crypto.createHash('sha256').update(salt + code).digest('hex');

// Sends the code by email using Brevo's free plan (300 emails a day).
// EMAIL_PROVIDER=brevo in production. EMAIL_PROVIDER=console prints the code in the server
// terminal for local testing only; it is never sent in an API response.
export async function sendEmailCode(email, code) {
  const provider = (process.env.EMAIL_PROVIDER || '').toLowerCase();
  if (provider === 'console') {
    console.log(`[OTP test mode] ${email}: ${code}`);
    return;
  }
  if (provider === 'gmail') {
    // Gmail's SMTP service, through an app password. Free, and delivers to any address.
    const user = process.env.GMAIL_USER;
    const pass = process.env.GMAIL_APP_PASSWORD;
    if (!user || !pass) throw new HttpError(503, 'Email is not configured on the server yet');
    const { default: nodemailer } = await import('nodemailer');
    const transporter = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
    try {
      await transporter.sendMail({
        from: `"${process.env.MAIL_FROM_NAME || 'ModernVillage'}" <${user}>`,
        to: email,
        subject: 'Your ModernVillage login code',
        text: `Your login code is ${code}. It expires in 5 minutes. If you did not ask for it, you can ignore this email.`,
        html: `<p>Your login code is <b>${code}</b>.</p><p>It expires in 5 minutes. If you did not ask for it, you can ignore this email.</p>`,
      });
    } catch (err) {
      console.error('[gmail]', err.message);
      throw new HttpError(502, 'Could not send the code. Check the Gmail settings, then try again.');
    }
    return;
  }
  if (provider === 'brevo') {
    const key = process.env.BREVO_API_KEY;
    const from = process.env.MAIL_FROM_EMAIL;
    if (!key || !from) throw new HttpError(503, 'Email is not configured on the server yet');
    const base = (process.env.BREVO_BASE_URL || 'https://api.brevo.com').replace(/\/$/, '');
    let res;
    try {
      res = await fetch(`${base}/v3/smtp/email`, {
        method: 'POST',
        headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({
          sender: { email: from, name: process.env.MAIL_FROM_NAME || 'ModernVillage' },
          to: [{ email }],
          subject: 'Your ModernVillage login code',
          htmlContent: `<p>Your login code is <b>${code}</b>.</p><p>It expires in 5 minutes. If you did not ask for it, you can ignore this email.</p>`,
        }),
      });
    } catch (err) {
      console.error('[brevo] network error:', err.message);
      throw new HttpError(502, `Could not reach the email service: ${err.message}`);
    }
    if (!res.ok) {
      // Show Brevo's own reason, so the cause can be fixed directly. The API key is never included.
      const text = await res.text().catch(() => '');
      let reason = text;
      try { reason = JSON.parse(text).message || text; } catch { /* plain text */ }
      reason = String(reason).slice(0, 300);
      console.error('[brevo] refused:', res.status, reason);
      throw new HttpError(502, `Brevo refused the email (${res.status}): ${reason}`);
    }
    return;
  }
  throw new HttpError(503, 'Email login is not configured on the server yet');
}

export async function requestOtp({ email: emailInput, phone: phoneInput }, send = sendEmailCode) {
  const email = normalizeEmail(emailInput);
  if (!email) throw new HttpError(400, 'Enter a valid email address');
  const phone = normalizePhone(phoneInput);
  if (!phone) throw new HttpError(400, 'Enter a valid 10-digit mobile number');
  const now = Date.now();
  const entry = otps.get(email) || { sentTimes: [] };
  entry.sentTimes = entry.sentTimes.filter(t => now - t < 3600e3);
  if (entry.sentAt && now - entry.sentAt < RESEND_WAIT_MS) {
    throw new HttpError(429, 'Please wait a minute before asking for another code');
  }
  if (entry.sentTimes.length >= MAX_CODES_PER_HOUR) {
    throw new HttpError(429, 'Too many codes for this email. Try again later');
  }
  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(8).toString('hex');
  await send(email, code);
  entry.hash = hashCode(code, salt);
  entry.salt = salt;
  entry.phone = phone;
  entry.expires = now + CODE_TTL_MS;
  entry.attempts = 0;
  entry.sentAt = now;
  entry.sentTimes.push(now);
  otps.set(email, entry);
  return { email_masked: maskEmail(email), expires_in: CODE_TTL_MS / 1000 };
}

export async function verifyOtp({ email: emailInput, code }, store) {
  const email = normalizeEmail(emailInput);
  if (!email) throw new HttpError(400, 'Enter a valid email address');
  const entry = otps.get(email);
  if (!entry || !entry.hash) throw new HttpError(400, 'Ask for a new code first');
  if (Date.now() > entry.expires) {
    otps.delete(email);
    throw new HttpError(400, 'The code has expired. Ask for a new one');
  }
  entry.attempts += 1;
  const given = hashCode(String(code || '').trim(), entry.salt);
  const ok = crypto.timingSafeEqual(Buffer.from(given), Buffer.from(entry.hash));
  if (!ok) {
    if (entry.attempts >= MAX_ATTEMPTS) {
      otps.delete(email);
      throw new HttpError(429, 'Too many wrong codes. Ask for a new one');
    }
    throw new HttpError(400, `Wrong code. ${MAX_ATTEMPTS - entry.attempts} tries left`);
  }
  otps.delete(email);

  let citizen = (await store.list('citizens', { limit: 1000 })).find(c => c.email === email);
  if (citizen) {
    // The phone number is fixed when the account is created.
    if (citizen.phone !== entry.phone) {
      throw new HttpError(403, 'This email is registered with a different mobile number');
    }
  } else {
    const now = new Date().toISOString();
    citizen = await store.insert('citizens', { id: crypto.randomUUID(), created_date: now, updated_date: now, email, phone: entry.phone });
  }
  assertNotBlocked(citizen);
  const token = await createSession(store, 'citizen', citizen.id, SESSION_TTL_MS);
  return { token, citizen: { id: citizen.id, email_masked: maskEmail(email), phone_masked: maskPhone(citizen.phone) } };
}

// Returns the logged-in citizen's record, or throws 401.
export async function currentCitizen(req, store) {
  const id = await subjectFor(store, req, 'citizen');
  if (!id) throw new HttpError(401, 'Log in with your email to continue');
  const citizen = await store.get('citizens', id);
  if (!citizen) throw new HttpError(401, 'Log in with your email to continue');
  assertNotBlocked(citizen);
  return citizen;
}

export async function logoutCitizen(store, req) {
  await endSession(store, req);
}

// Each verified account may submit only a few reports per day.
export async function checkDailyLimit(store, citizenId) {
  const since = Date.now() - 24 * 3600e3;
  const today = (await store.list('reports', { limit: 1000 }))
    .filter(r => r.reporter_citizen_id === citizenId && new Date(r.created_date).getTime() > since);
  if (today.length >= MAX_REPORTS_PER_DAY) {
    throw new HttpError(429, `You can submit up to ${MAX_REPORTS_PER_DAY} reports a day`);
  }
}

// Test helper: forget all codes and sessions.
export function _resetForTests() {
  otps.clear();
}
