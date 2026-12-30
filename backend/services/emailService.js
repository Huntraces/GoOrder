import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Lazy transporter — only created when first email is sent
let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.warn('[Email] SMTP not configured — set SMTP_USER, SMTP_PASS, and SMTP_HOST in .env');
    return null;
  }
  const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || '587', 10);
  const smtpSecure = process.env.SMTP_SECURE === 'true';
  transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  return transporter;
}

// Paths to brand logos — resolved relative to this file
const FRONTEND_ASSETS = path.resolve(__dirname, '..', '..', 'frontend', 'src', 'assets');
const LOGO_Y_PATH = path.join(FRONTEND_ASSETS, 'goorderY.png');
const LOGO_X_PATH = path.join(FRONTEND_ASSETS, 'goorderX.png');

const getDarkOTPHtml = (otpCode) => {
  const digits = otpCode.split('');
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Your GoOrder Verification Code</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:20px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr>
            <td align="center" style="padding:32px 32px 8px;">
              <h1 style="margin:0;font-size:22px;color:#1a1a2e;">GoOrder</h1>
              <p style="margin:8px 0 0;font-size:14px;color:#666;">Verify your email address</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:16px 32px;">
              <p style="margin:0 0 16px;font-size:14px;color:#333;line-height:1.5;">Use the code below to confirm your email address. This code expires in 10 minutes.</p>
              <table role="presentation" cellpadding="0" cellspacing="0" align="center">
                <tr>
                  ${digits.map(d => `
                    <td align="center" style="width:40px;height:48px;background:#f0f0f5;border-radius:6px;font-size:24px;font-weight:bold;color:#1a1a2e;">
                      ${d}
                    </td>
                    <td style="width:6px;">&nbsp;</td>
                  `).join('')}
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 24px;font-size:12px;color:#999;text-align:center;">
              If you did not request this code, you can safely ignore this email.
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background:#fafafa;border-top:1px solid #eee;font-size:11px;color:#aaa;text-align:center;">
              GoOrder
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};

const getWelcomeHtml = (restaurantName) => {
  return `
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
  <title>Welcome to GoOrder</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin: 0; padding: 0; background-color: #fafafa; font-family: 'Segoe UI', Helvetica, Arial, sans-serif;">
  <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #fafafa;">
    <tr>
      <td align="center" style="padding: 40px 0 20px 0;">
        <table border="0" cellpadding="0" cellspacing="0" width="500" style="background-color: #ffffff; border: 1px solid #f1f1f5; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.05);">
          
          <!-- Header Logo -->
          <tr>
            <td align="center" style="padding: 30px; border-bottom: 1px solid #f1f1f5;">
              <img src="cid:logoX" alt="GoOrder Logo" height="40" style="display: block; border: 0; outline: none;" />
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px; color: #3f3f46; font-size: 16px; line-height: 1.6;">
              <h2 style="color: #ff5e00; margin-top: 0; font-size: 22px; font-weight: bold;">Welcome to GoOrder! 🎉</h2>
              <p>Hi there,</p>
              <p>We're absolutely thrilled to have <strong>${restaurantName}</strong> on board. You've just taken the first step towards transforming how you manage your restaurant.</p>
              <p>With GoOrder, you can now seamlessly handle your menus, manage tables, and get real-time insights to delight your customers.</p>
              <p>Let's grow together!</p>
              <p>Best regards,<br/><strong>The GoOrder Team</strong></p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="background-color: #f9f8f6; padding: 25px; color: #71717a; font-size: 13px; border-top: 1px solid #f1f1f5;">
              &copy; ${new Date().getFullYear()} GoOrder. All rights reserved.
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};

export const sendWelcomeEmail = async (toEmail, restaurantName) => {
  const t = getTransporter();
  if (!t) {
    console.warn('Email service is not configured. Skipping welcome email.');
    return;
  }

  const logoExists = await import('fs').then(fs => {
    try { fs.accessSync(LOGO_X_PATH, fs.constants.R_OK); return true; }
    catch { return false; }
  }).catch(() => false);

  const mailOptions = {
    from: `"GoOrder" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: `Welcome to GoOrder, ${restaurantName}!`,
    html: getWelcomeHtml(restaurantName),
    ...(logoExists ? {
      attachments: [{
        filename: 'goorderX.png',
        path: LOGO_X_PATH,
        cid: 'logoX'
      }]
    } : {}),
  };

  try {
    const info = await t.sendMail(mailOptions);
    console.log(`Welcome email sent to ${toEmail} — messageId: ${info.messageId}`);
  } catch (error) {
    console.error(`Error sending welcome email to ${toEmail}:`, error?.message || error);
  }
};

export const sendOTPEmail = async (toEmail, otpCode) => {
  const t = getTransporter();
  if (!t) return false;

  const mailOptions = {
    from: `"GoOrder" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Your GoOrder Verification Code',
    html: getDarkOTPHtml(otpCode),
  };

  try {
    const info = await t.sendMail(mailOptions);
    console.log(`OTP email sent to ${toEmail} — messageId: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error(`Error sending OTP email to ${toEmail}:`, error?.message || error);
    return false;
  }
};

const getPasswordResetHtml = (resetUrl) => {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Reset Your GoOrder Password</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:20px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr>
            <td align="center" style="padding:32px 32px 8px;">
              <h1 style="margin:0;font-size:22px;color:#1a1a2e;">GoOrder</h1>
              <p style="margin:8px 0 0;font-size:14px;color:#666;">Reset your password</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:16px 32px;">
              <p style="margin:0 0 16px;font-size:14px;color:#333;line-height:1.5;">We received a request to reset your password. Click the button below to set a new password. This link expires in 1 hour.</p>
              <a href="${resetUrl}" style="display:inline-block;background:#ff5e00;color:#fff;text-decoration:none;padding:14px 32px;border-radius:8px;font-size:14px;font-weight:bold;margin:12px 0;">Reset Password</a>
              <p style="margin:16px 0 0;font-size:12px;color:#999;">If you did not request this, you can safely ignore this email.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background:#fafafa;border-top:1px solid #eee;font-size:11px;color:#aaa;text-align:center;">
              GoOrder
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

export const sendPasswordResetEmail = async (toEmail, resetUrl) => {
  const t = getTransporter();
  if (!t) return false;

  const mailOptions = {
    from: `"GoOrder" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject: 'Reset Your GoOrder Password',
    html: getPasswordResetHtml(resetUrl),
  };

  try {
    const info = await t.sendMail(mailOptions);
    console.log(`Password reset email sent to ${toEmail} — messageId: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error(`Error sending password reset email to ${toEmail}:`, error?.message || error);
    return false;
  }
};

export async function verifyEmailConfig() {
  const t = getTransporter();
  if (!t) return { ok: false, error: 'SMTP_USER or SMTP_PASS not configured' };
  try {
    await t.verify();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'SMTP connection failed' };
  }
}

export const sendUpdateOrOfferEmail = async (toEmails, subject, content) => {
  const t = getTransporter();
  if (!t) return;

  const mailOptions = {
    from: `"GoOrder" <${process.env.SMTP_USER}>`,
    bcc: Array.isArray(toEmails) ? toEmails.join(',') : toEmails,
    subject,
    html: getWelcomeHtml(content),
  };

  try {
    const info = await t.sendMail(mailOptions);
    console.log(`Update/Offer email sent — messageId: ${info.messageId}`);
  } catch (error) {
    console.error(`Error sending update/offer email:`, error?.message || error);
  }
};

// ── Subscription Email Templates ────────────────────────────────────────────

function getSubscriptionEmailHtml(title, message, details = {}) {
  const detailRows = Object.entries(details).map(([k, v]) => `
    <tr>
      <td style="padding:6px 16px;font-size:13px;color:#666;border-bottom:1px solid #f0f0f5;width:130px;">${k}</td>
      <td style="padding:6px 16px;font-size:13px;color:#1a1a2e;font-weight:bold;border-bottom:1px solid #f0f0f5;">${v || '-'}</td>
    </tr>`).join('');
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>GoOrder</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f4;font-family:Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f4;padding:20px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr>
            <td align="center" style="padding:32px 32px 8px;">
              <h1 style="margin:0;font-size:22px;color:#1a1a2e;">GoOrder</h1>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 32px 4px;">
              <p style="margin:0;font-size:15px;font-weight:bold;color:#1a1a2e;">${title}</p>
              <p style="margin:8px 0 0;font-size:13px;color:#333;line-height:1.5;">${message}</p>
            </td>
          </tr>
          ${details && Object.keys(details).length > 0 ? `
          <tr>
            <td style="padding:16px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e8e8ef;border-radius:8px;overflow:hidden;">
                ${detailRows}
              </table>
            </td>
          </tr>` : ''}
          <tr>
            <td style="padding:16px 32px 24px;font-size:12px;color:#999;text-align:center;">
              Thank you for choosing GoOrder!
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background:#fafafa;border-top:1px solid #eee;font-size:11px;color:#aaa;text-align:center;">
              GoOrder — support@goorder.in
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendSubscriptionEmail(toEmail, subject, title, message, details = {}, attachments = []) {
  const t = getTransporter();
  if (!t) return { sent: false, error: 'SMTP not configured' };

  const mailOptions = {
    from: `"GoOrder" <${process.env.SMTP_USER}>`,
    to: toEmail,
    subject,
    html: getSubscriptionEmailHtml(title, message, details),
  };

  if (Array.isArray(attachments) && attachments.length > 0) {
    mailOptions.attachments = attachments;
  }

  try {
    const info = await t.sendMail(mailOptions);
    console.log(`[Email] Sent "${subject}" to ${toEmail} — messageId: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Email] Failed to send "${subject}" to ${toEmail}:`, err.message);
    return { sent: false, error: err.message };
  }
}

export const emailTemplates = {
  welcome: (restaurantName) => ({
    subject: 'Welcome to GoOrder!',
    title: 'Welcome to GoOrder!',
    message: `Hi ${restaurantName}, your restaurant account has been created successfully. Start managing your menu, tables, and orders right away.`,
  }),
  trialStarted: (restaurantName, trialDays) => ({
    subject: `Your ${trialDays}-Day Trial Has Started`,
    title: 'Trial Started',
    message: `Hi ${restaurantName}, your ${trialDays}-day free trial has started. Explore all features with no restrictions.`,
  }),
  trialEnding: (restaurantName, daysLeft) => ({
    subject: `Your Trial Ends in ${daysLeft} Day${daysLeft > 1 ? 's' : ''}`,
    title: 'Trial Ending Soon',
    message: `Hi ${restaurantName}, your trial will end in ${daysLeft} day${daysLeft > 1 ? 's' : ''}. Upgrade to keep using GoOrder without interruption.`,
  }),
  paymentSuccess: (restaurantName, planName, amount) => ({
    subject: 'Payment Successful — Thank You!',
    title: 'Payment Successful',
    message: `Hi ${restaurantName}, your payment of ₹${amount} for ${planName} has been received. Your subscription is now active.`,
  }),
  invoiceGenerated: (restaurantName, invoiceNumber, amount) => ({
    subject: `Invoice ${invoiceNumber} Generated`,
    title: 'New Invoice',
    message: `Hi ${restaurantName}, invoice ${invoiceNumber} for ₹${amount} has been generated.`,
  }),
  renewalReminder: (restaurantName, daysLeft) => ({
    subject: `Subscription Renewal in ${daysLeft} Day${daysLeft > 1 ? 's' : ''}`,
    title: 'Renewal Reminder',
    message: `Hi ${restaurantName}, your subscription will renew in ${daysLeft} day${daysLeft > 1 ? 's' : ''}. No action needed if auto-renew is on.`,
  }),
  paymentFailed: (restaurantName, planName, reason) => ({
    subject: 'Payment Failed — Action Required',
    title: 'Payment Failed',
    message: `Hi ${restaurantName}, your payment for ${planName} failed: ${reason || 'Unknown error'}. Please update your payment method.`,
  }),
  graceStarted: (restaurantName, graceDays) => ({
    subject: 'Your Subscription is in Grace Period',
    title: 'Grace Period',
    message: `Hi ${restaurantName}, your subscription has entered a ${graceDays}-day grace period. Renew now to avoid service restrictions.`,
  }),
  restricted: (restaurantName) => ({
    subject: 'Your Account Has Been Restricted',
    title: 'Account Restricted',
    message: `Hi ${restaurantName}, your account has been restricted due to an expired subscription. You can still access reports and billing. Renew to restore full access.`,
  }),
  restored: (restaurantName) => ({
    subject: 'Your Account Has Been Restored',
    title: 'Account Restored',
    message: `Hi ${restaurantName}, your account has been fully restored. All features are now available.`,
  }),
  upgrade: (restaurantName, newPlan) => ({
    subject: `Upgraded to ${newPlan}`,
    title: 'Plan Upgraded',
    message: `Hi ${restaurantName}, your plan has been upgraded to ${newPlan}. Enjoy the new features!`,
  }),
  downgrade: (restaurantName, newPlan) => ({
    subject: `Downgrade Scheduled to ${newPlan}`,
    title: 'Downgrade Scheduled',
    message: `Hi ${restaurantName}, your plan will be downgraded to ${newPlan} at the end of the current billing cycle.`,
  }),
  cancellation: (restaurantName) => ({
    subject: 'Subscription Cancelled',
    title: 'Subscription Cancelled',
    message: `Hi ${restaurantName}, your subscription has been cancelled. You will continue to have access until the end of your current billing period.`,
  }),
};
