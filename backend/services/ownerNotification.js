import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    connectionTimeout: 10000,
    socketTimeout: 15000,
  });
  return transporter;
}

const OWNER_EMAIL = process.env.OWNER_EMAIL || 'chef@goorder.in';
const PLATFORM_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

function buildCriticalActionEmail({ action, timestamp, ipAddress, device, browser, os, targetResource }) {
  const dateStr = new Date(timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const revokeUrl = `${PLATFORM_URL}/chef`;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Critical Action Alert – GoOrder Chef Control</title>
</head>
<body style="margin:0;padding:0;background:#06090e;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#06090e;min-height:100vh;">
    <tr><td align="center" style="padding:48px 24px;">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#0b1120;border:1px solid #1e3a5f;border-radius:16px;overflow:hidden;">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0e1f3d,#0a3a6e);padding:28px 36px;border-bottom:1px solid #1e3a5f;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <span style="display:inline-block;background:#dc2626;color:#fff;font-size:11px;font-weight:700;letter-spacing:1.5px;padding:4px 10px;border-radius:4px;font-family:monospace;">⚠ SECURITY ALERT</span>
                  <br/><br/>
                  <span style="color:#e2e8f0;font-size:22px;font-weight:700;letter-spacing:-0.5px;">Critical Action Executed</span>
                  <br/>
                  <span style="color:#64748b;font-size:13px;font-family:monospace;">chef.goorder.in Platform Owner Control Center</span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:36px;">
            <p style="color:#94a3b8;font-size:14px;margin:0 0 24px 0;">
              A <strong style="color:#f87171;">critical privileged action</strong> was performed on the GoOrder Platform Owner Control Center.
              If this was <strong style="color:#fbbf24;">not you</strong>, revoke all sessions immediately.
            </p>

            <!-- Action Detail -->
            <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f1a2e;border:1px solid #1e3a5f;border-radius:10px;margin-bottom:24px;">
              <tr>
                <td style="padding:20px 24px;">
                  <p style="color:#64748b;font-size:11px;font-weight:700;letter-spacing:1.5px;margin:0 0 6px 0;font-family:monospace;">ACTION PERFORMED</p>
                  <p style="color:#22d3ee;font-size:18px;font-weight:700;margin:0;font-family:monospace;">${action}</p>
                  ${targetResource ? `<p style="color:#94a3b8;font-size:13px;margin:6px 0 0 0;font-family:monospace;">Target: <span style="color:#a5b4fc;">${targetResource}</span></p>` : ''}
                </td>
              </tr>
            </table>

            <!-- Session Details -->
            <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
              ${[
                ['🕐 Timestamp',   dateStr],
                ['🌐 IP Address',  ipAddress || 'Unknown'],
                ['💻 Device',      device    || 'Unknown'],
                ['🧭 Browser',     browser   || 'Unknown'],
                ['🖥  OS',          os        || 'Unknown'],
              ].map(([label, value]) => `
                <tr>
                  <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#64748b;font-size:13px;font-family:monospace;width:140px;">${label}</td>
                  <td style="padding:10px 0;border-bottom:1px solid #1e293b;color:#e2e8f0;font-size:13px;">${value}</td>
                </tr>
              `).join('')}
            </table>

            <!-- CTA -->
            <div style="text-align:center;margin-top:32px;">
              <a href="${revokeUrl}" style="display:inline-block;background:#dc2626;color:#fff;font-size:14px;font-weight:700;padding:14px 32px;border-radius:10px;text-decoration:none;letter-spacing:0.5px;">
                🔒 Revoke All Sessions Now
              </a>
            </div>

            <p style="color:#334155;font-size:12px;text-align:center;margin-top:24px;">
              This notification was sent automatically by the GoOrder Chef Control Center.<br/>
              Logs are immutable and tamper-proof.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Send a critical action security alert to the Platform Owner's email.
 * Non-blocking: failures are logged but do NOT throw.
 *
 * @param {object} payload - { action, timestamp, ipAddress, device, browser, os, targetResource }
 */
export async function sendCriticalActionAlert(payload) {
  const transport = getTransporter();
  const recipient = process.env.OWNER_EMAIL || 'chef@goorder.in';

  if (!transport) {
    console.warn('[CHEF NOTIFY] SMTP not configured — skipping critical action email alert.');
    return;
  }

  const subject = `[CRITICAL ACTION] ${payload.action} – GoOrder Chef Control`;
  const html = buildCriticalActionEmail(payload);

  try {
    await transport.sendMail({
      from: `"GoOrder Security" <${process.env.SMTP_USER}>`,
      to: recipient,
      subject,
      html,
    });
    console.log(`[CHEF NOTIFY] Critical action email sent for: ${payload.action}`);
  } catch (err) {
    console.error('[CHEF NOTIFY FAIL] Could not send critical action email:', err?.message || err);
  }
}

/**
 * Dispatch dedicated 6-digit Login OTP Email to owner.
 */
export async function sendOwnerEmailOtp(toEmail, otpCode) {
  const transport = getTransporter();
  const recipient = toEmail || process.env.OWNER_EMAIL || 'chef@goorder.in';

  console.log(`\n======================================================`);
  console.log(`[SECURITY ENVELOPE] Platform Owner Email Login OTP: ${otpCode}`);
  console.log(`Target Recipient Email: ${recipient}`);
  console.log(`======================================================\n`);

  if (!transport) {
    console.warn('[CHEF NOTIFY] SMTP not configured — OTP logged to terminal only.');
    return;
  }

  const subject = `🔐 Your GoOrder Chef Login OTP Code: ${otpCode}`;
  const html = `
<!DOCTYPE html>
<html>
<body style="font-family: Arial, sans-serif; background: #f0e6db; padding: 40px; color: #371908;">
  <div style="max-width: 500px; margin: 0 auto; background: #ffffff; padding: 32px; border-radius: 16px; border: 1.5px solid #8b3a20; box-shadow: 0 4px 12px rgba(0,0,0,0.08);">
    <h2 style="color: #8b3a20; margin-top: 0; font-family: monospace;">GoOrder Chef Root Governance</h2>
    <p style="font-size: 14px; color: #643719;">Use the following single-use verification code to complete Step 2 of your Platform Owner login:</p>
    <div style="background: #fdf8f4; border: 2px dashed #8b3a20; padding: 20px; text-align: center; border-radius: 12px; margin: 24px 0;">
      <span style="font-family: monospace; font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #8b3a20;">${otpCode}</span>
    </div>
    <p style="font-size: 12px; color: #777;">This single-use code is valid for 5 minutes. If you did not initiate this request, lock down your platform immediately.</p>
  </div>
</body>
</html>`;

  try {
    await transport.sendMail({
      from: `"GoOrder Security" <${process.env.SMTP_USER}>`,
      to: recipient,
      subject,
      html,
    });
    console.log(`[CHEF NOTIFY] Dedicated Login OTP email sent successfully to: ${recipient}`);
  } catch (err) {
    console.error('[CHEF NOTIFY FAIL] Could not send OTP email:', err?.message || err);
  }
}

