import nodemailer from 'nodemailer';
import { logger } from '../utils/logger.js';

/**
 * Create transporter from env (SMTP).
 * Set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS (or MAIL_FROM for from address).
 */
function getTransporter() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
}

const transporter = getTransporter();
const defaultFrom = process.env.MAIL_FROM || process.env.SMTP_USER || 'noreply@hackfusion.local';

/**
 * Send a single email. Returns { success: boolean, error?: string }.
 */
export async function sendEmail({ to, subject, text, html }) {
  if (!transporter) {
    logger.warn('Email not sent: SMTP not configured (SMTP_HOST, SMTP_USER, SMTP_PASS)');
    return { success: false, error: 'SMTP not configured' };
  }

  try {
    await transporter.sendMail({
      from: defaultFrom,
      to,
      subject,
      text: text || (html ? html.replace(/<[^>]+>/g, '') : ''),
      html: html || undefined,
    });
    return { success: true };
  } catch (err) {
    logger.error('Email send failed', { to, subject, error: err.message });
    return { success: false, error: err.message };
  }
}

/**
 * Send the same email to multiple recipients (e.g. all students).
 * Returns { sent: number, failed: number, errors: string[] }.
 */
export async function sendBulkEmail(recipients, { subject, text, html }) {
  let sent = 0;
  let failed = 0;
  const errors = [];

  for (const to of recipients) {
    const result = await sendEmail({ to, subject, text, html });
    if (result.success) sent++;
    else {
      failed++;
      if (result.error) errors.push(`${to}: ${result.error}`);
    }
  }

  return { sent, failed, errors };
}

export function isEmailConfigured() {
  return Boolean(transporter);
}
