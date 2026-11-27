/**
 * Automated Daily Fee & Expiry Reminder Script for Vidya Library.
 * Runs via GitHub Actions (.github/workflows/library-reminders.yml) at 09:00 AM IST daily,
 * or manually via `node scripts/send-library-reminders.mjs`.
 *
 * Generates an exact-amount Dynamic UPI QR code per student (default UPI: 9999893075@ptyes)
 * and sends it alongside the reminder via WhatsApp Cloud API / Webhook / Resend Email.
 */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || 'vidya-library01';
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN || '';
const WHATSAPP_TEMPLATE_NAME = process.env.WHATSAPP_TEMPLATE_NAME || '';
const WHATSAPP_WEBHOOK_URL = process.env.WHATSAPP_WEBHOOK_URL || '';
const WHATSAPP_API_KEY = process.env.WHATSAPP_API_KEY || '';
const RESEND_API_KEY = process.env.RESEND_API_KEY || '';
const SENDER_EMAIL = process.env.SENDER_EMAIL || 'Vidya Library <onboarding@resend.dev>';
const ENV_UPI_ID = process.env.UPI_ID || '';
const ENV_UPI_PAYEE = process.env.UPI_PAYEE_NAME || '';

const DEFAULT_TEMPLATE = [
  '*Vidya Library — Fee Renewal Reminder*',
  '',
  'Hello *{name}*,',
  'Gentle reminder regarding your library membership:',
  '',
  '• *Seat No:* {seat}',
  '• *Plan:* {plan}',
  '• *Valid Till:* {expiryDate} ({daysNote})',
  '• *Renewal Fee:* ₹{amount}',
  '',
  'Kindly pay *₹{amount}* on time to keep your dedicated seat reserved.',
  '',
  '*Pay Online via QR Code:*',
  '{paymentLink}',
  '',
  'Thank you,',
  '*Vidya Library*',
].join('\n');

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getTodayIST() {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  const ist = new Date(istMs);
  return `${ist.getUTCFullYear()}-${pad2(ist.getUTCMonth() + 1)}-${pad2(ist.getUTCDate())}`;
}

function diffDaysISO(targetISO, baseISO) {
  if (!targetISO || !baseISO) return null;
  const [ty, tm, td] = targetISO.split('-').map(Number);
  const [by, bm, bd] = baseISO.split('-').map(Number);
  if ([ty, tm, td, by, bm, bd].some(Number.isNaN)) return null;
  const t = Date.UTC(ty, tm - 1, td);
  const b = Date.UTC(by, bm - 1, bd);
  return Math.round((t - b) / (24 * 60 * 60 * 1000));
}

function readFirestoreValue(field) {
  if (!field) return '';
  if (field.stringValue !== undefined) return field.stringValue;
  if (field.integerValue !== undefined) return Number(field.integerValue);
  if (field.doubleValue !== undefined) return Number(field.doubleValue);
  if (field.booleanValue !== undefined) return Boolean(field.booleanValue);
  return '';
}

function formatPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

function buildDynamicQrImageUrl({ upiId, payeeName, amount, note }) {
  const numAmount = Number(amount);
  if (!upiId || !(numAmount > 0)) return '';
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
    payeeName || 'Vidya Library'
  )}&am=${numAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note || 'Vidya Library Fee')}`;
  return `https://api.qrserver.com/v1/create-qr-code/?size=420x420&margin=12&data=${encodeURIComponent(
    upiUri
  )}`;
}

async function fetchCollection(projectId, collectionName) {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${encodeURIComponent(collectionName)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Firestore HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  return Array.isArray(data.documents) ? data.documents : [];
}

async function patchReminderLogged(docName, today, channel) {
  const url = `https://firestore.googleapis.com/v1/${docName}?updateMask.fieldPaths=lastReminderDate&updateMask.fieldPaths=lastReminderChannel`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        lastReminderDate: { stringValue: today },
        lastReminderChannel: { stringValue: channel },
      },
    }),
  });
  if (!res.ok) {
    console.warn(`[Warn] Could not log reminder status on ${docName}: HTTP ${res.status}`);
  }
}

async function sendMetaWhatsApp({
  to,
  name,
  planName,
  seatNumber,
  expiryDate,
  planPrice,
  paymentLink,
  qrImageUrl,
  message,
}) {
  const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(WHATSAPP_PHONE_NUMBER_ID)}/messages`;
  const payload = WHATSAPP_TEMPLATE_NAME
    ? {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: WHATSAPP_TEMPLATE_NAME,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: String(name) },
                { type: 'text', text: String(planName) },
                { type: 'text', text: String(seatNumber) },
                { type: 'text', text: String(expiryDate) },
                { type: 'text', text: String(planPrice) },
                { type: 'text', text: String(paymentLink) },
              ],
            },
          ],
        },
      }
    : qrImageUrl
      ? {
          messaging_product: 'whatsapp',
          to,
          type: 'image',
          image: { link: qrImageUrl, caption: message },
        }
      : {
          messaging_product: 'whatsapp',
          to,
          type: 'text',
          text: { preview_url: true, body: message },
        };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Meta WhatsApp HTTP ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

async function sendWebhookWhatsApp(payload) {
  const headers = { 'Content-Type': 'application/json' };
  if (WHATSAPP_API_KEY) {
    headers.Authorization = `Bearer ${WHATSAPP_API_KEY}`;
  }
  const res = await fetch(WHATSAPP_WEBHOOK_URL, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`Webhook WhatsApp HTTP ${res.status}: ${await res.text()}`);
  }
}

async function sendResendEmail({ to, subject, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: SENDER_EMAIL,
      to: [to],
      subject,
      html,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend HTTP ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

async function main() {
  const hasMetaWA = Boolean(WHATSAPP_PHONE_NUMBER_ID && WHATSAPP_ACCESS_TOKEN);
  const hasWebhookWA = Boolean(WHATSAPP_WEBHOOK_URL);
  const hasEmail = Boolean(RESEND_API_KEY);

  if (!PROJECT_ID || (!hasMetaWA && !hasWebhookWA && !hasEmail)) {
    console.log(
      '[Vidya Library Reminders] Skipping run: FIREBASE_PROJECT_ID or WhatsApp/Resend credentials are not configured.'
    );
    console.log(
      'Set FIREBASE_PROJECT_ID plus WhatsApp API secrets (WHATSAPP_PHONE_NUMBER_ID + WHATSAPP_ACCESS_TOKEN or WHATSAPP_WEBHOOK_URL) and/or RESEND_API_KEY in GitHub Secrets.'
    );
    process.exit(0);
  }

  const today = getTodayIST();
  let reminderDays = 3;
  let template = DEFAULT_TEMPLATE;
  let renewalBaseUrl = 'https://vidyagroups.in/library-register';
  let upiId = ENV_UPI_ID || '9999893075@ptyes';
  let upiPayeeName = ENV_UPI_PAYEE || 'Vidya Library';

  try {
    const configDocs = await fetchCollection(PROJECT_ID, 'library_config');
    const settingsDoc = configDocs.find((d) => d.name.endsWith('/settings'));
    if (settingsDoc?.fields) {
      const f = settingsDoc.fields;
      if (f.reminderDaysBefore) reminderDays = Number(readFirestoreValue(f.reminderDaysBefore)) || 3;
      if (f.reminderTemplate) template = String(readFirestoreValue(f.reminderTemplate)) || DEFAULT_TEMPLATE;
      if (f.renewalBaseUrl) renewalBaseUrl = String(readFirestoreValue(f.renewalBaseUrl)).replace(/\/+$/, '') || renewalBaseUrl;
      if (!ENV_UPI_ID && f.upiId) upiId = String(readFirestoreValue(f.upiId)).trim() || upiId;
      if (!ENV_UPI_PAYEE && f.upiPayeeName) upiPayeeName = String(readFirestoreValue(f.upiPayeeName)).trim() || upiPayeeName;
    }
  } catch (err) {
    console.warn('[Vidya Library Reminders] Using default settings:', err.message);
  }

  const studentDocs = await fetchCollection(PROJECT_ID, 'library_students');
  let whatsappSent = 0;
  let emailSent = 0;

  for (const doc of studentDocs) {
    const f = doc.fields || {};
    const status = readFirestoreValue(f.lifecycleStatus);
    const expiryDate = String(readFirestoreValue(f.expiryDate) || '');
    const lastReminderDate = String(readFirestoreValue(f.lastReminderDate) || '');

    if (status !== 'active' || !expiryDate || lastReminderDate === today) continue;

    const daysLeft = diffDaysISO(expiryDate, today);
    if (daysLeft === null || daysLeft < -1 || daysLeft > reminderDays) continue;

    const regId = String(readFirestoreValue(f.regId) || '');
    const name = String(readFirestoreValue(f.name) || 'Student');
    const phone = formatPhone(readFirestoreValue(f.phone));
    const email = String(readFirestoreValue(f.email) || '').trim();
    const planName = String(readFirestoreValue(f.planName) || 'Library Membership');
    const planPrice = String(readFirestoreValue(f.planPrice) || '1199');
    const seatNumber = String(readFirestoreValue(f.seatNumber) || 'Counter');

    let daysNote;
    if (daysLeft < 0) daysNote = 'Overdue by 1 day';
    else if (daysLeft === 0) daysNote = 'Expires today';
    else if (daysLeft === 1) daysNote = '1 day left';
    else daysNote = `${daysLeft} days left`;

    const paymentLink = `${renewalBaseUrl}${regId ? `?renew=${encodeURIComponent(regId)}` : ''}`;
    const qrImageUrl = buildDynamicQrImageUrl({
      upiId,
      payeeName: upiPayeeName,
      amount: planPrice,
      note: `${regId || 'Fee'} ${name}`.trim(),
    });

    const message = template
      .replaceAll('{name}', name)
      .replaceAll('{plan}', planName)
      .replaceAll('{seat}', seatNumber)
      .replaceAll('{expiryDate}', expiryDate)
      .replaceAll('{daysNote}', daysNote)
      .replaceAll('{amount}', planPrice)
      .replaceAll('{paymentLink}', paymentLink);

    let sentThisStudent = false;

    if (phone && (hasMetaWA || hasWebhookWA)) {
      try {
        if (hasMetaWA) {
          await sendMetaWhatsApp({
            to: phone,
            name,
            planName,
            seatNumber,
            expiryDate,
            planPrice,
            paymentLink,
            qrImageUrl,
            message,
          });
        } else {
          await sendWebhookWhatsApp({
            accountName: 'Vidya Library',
            to: phone,
            name,
            regId,
            seat: seatNumber,
            plan: planName,
            amount: planPrice,
            expiryDate,
            paymentLink,
            qrImageUrl,
            message,
          });
        }
        whatsappSent += 1;
        sentThisStudent = true;
        console.log(`[WhatsApp Sent] ${name} (${phone}) - ${daysNote}`);
      } catch (err) {
        console.error(`[WhatsApp Failed] ${name} (${phone}):`, err.message);
      }
    }

    if (email && hasEmail) {
      const subject = `Vidya Library Reminder: Membership ${daysNote} (${expiryDate})`;
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 10px;">
          <h2 style="color: #dc2626; margin-top: 0;">Vidya Library Membership Reminder</h2>
          <p>Hello <strong>${name}</strong>,</p>
          <p>Your <strong>${planName}</strong> (Seat: <strong>${seatNumber}</strong>) status: <strong>${daysNote}</strong> (Expiry: <strong>${expiryDate}</strong>).</p>
          <p>Please renew your fee of <strong>₹${planPrice}</strong> on time to retain your seat.</p>
          ${
            qrImageUrl
              ? `<div style="text-align:center; margin: 16px 0;"><img src="${qrImageUrl}" width="200" height="200" alt="Pay via UPI QR" style="border:1px solid #e2e8f0; border-radius:8px; padding:6px;" /><div style="font-size:12px; color:#475569; margin-top:6px;">Scan QR to pay ₹${planPrice} (${upiId})</div></div>`
              : ''
          }
          <p style="margin-top: 18px; text-align:center;">
            <a href="${paymentLink}" style="background: #dc2626; color: #ffffff; padding: 10px 18px; border-radius: 6px; text-decoration: none; font-weight: bold;">Pay via QR &amp; Submit Renewal</a>
          </p>
          <p style="color: #64748b; font-size: 12px; margin-top: 20px;">Vidya Library, Behind Vidya Boys Hostel, Ghaziabad, UP</p>
        </div>
      `;

      try {
        await sendResendEmail({ to: email, subject, html });
        emailSent += 1;
        sentThisStudent = true;
        console.log(`[Email Sent] ${name} <${email}> (${daysNote})`);
      } catch (err) {
        console.error(`[Email Failed] ${name} <${email}>:`, err.message);
      }
    }

    if (sentThisStudent && doc.name) {
      await patchReminderLogged(doc.name, today, 'auto-cron');
    }
  }

  console.log(
    `[Vidya Library Reminders] Completed for ${today}. WhatsApp sent: ${whatsappSent}, Emails sent: ${emailSent}.`
  );
}

main().catch((err) => {
  console.error('[Vidya Library Reminders] Fatal error:', err);
  process.exit(1);
});
