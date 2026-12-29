import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

/**
 * Send password reset email via configured SMTP server, or fall back to development preview.
 */
export async function sendPasswordResetEmail({ to, name, role, resetUrl, expiresMinutes }) {
  if (!isSmtpConfigured()) {
    if (env.nodeEnv !== 'production') {
      console.log('----------------------------------------------------');
      console.log(`[DEV PASSWORD RESET] Recipient: ${to} (${role})`);
      console.log(`[DEV PASSWORD RESET] Reset URL: ${resetUrl}`);
      console.log(`[DEV PASSWORD RESET] Valid for ${expiresMinutes} minutes`);
      console.log('----------------------------------------------------');
      return {
        delivered: false,
        devMode: true,
        resetUrl,
      };
    }

    throw new Error(
      'Email service is not configured. Please set SMTP environment variables.'
    );
  }

  const transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });

  const portalLabel = role === 'admin' ? 'Admin Console' : 'Customer Portal';

  await transporter.sendMail({
    from: env.smtp.from,
    to,
    subject: `Srii Thulasi Trader's – ${portalLabel} Password Reset`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e4e7ec; border-radius: 12px; overflow: hidden;">
        <div style="background: #0B192C; color: #FFFFFF; padding: 24px 28px; border-bottom: 3px solid #D4AF37;">
          <h2 style="margin: 0; letter-spacing: 2px;">Srii Thulasi Trader's</h2>
          <p style="margin: 6px 0 0; color: #EAD59E; font-size: 12px;">Construction Materials Management Platform</p>
        </div>
        <div style="padding: 28px; color: #1E293B; line-height: 1.6;">
          <p>Hello ${name},</p>
          <p>We received a request to reset the password for your <strong>${portalLabel}</strong> account.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background: #0B192C; color: #FFFFFF; padding: 12px 22px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">
              Reset Password
            </a>
          </p>
          <p style="font-size: 13px; color: #64748B;">
            This link expires in ${expiresMinutes} minutes. If you did not request a password reset, please ignore this email.
          </p>
        </div>
      </div>
    `,
  });

  return {
    delivered: true,
    devMode: false,
  };
}
