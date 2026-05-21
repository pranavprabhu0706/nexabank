// src/services/emailService.js
// Sends email notifications via NodeMailer microservice

const MAILER_URL = import.meta.env.VITE_MAILER_SERVICE_URL || 'http://localhost:3001/send-email';

/**
 * Send email via NodeMailer service
 */
async function sendEmail({ to, subject, html }) {
  try {
    const res = await fetch(MAILER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, html }),
    });
    if (!res.ok) throw new Error('Mailer service error');
    return { success: true };
  } catch (err) {
    console.warn('Email notification failed (non-critical):', err.message);
    return { success: false, error: err.message };
  }
}

export async function sendAccountApprovedEmail({ to, name, accountNumber }) {
  return sendEmail({
    to,
    subject: `🎉 Welcome to NexaBank — Your Account is Approved!`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0a0f1e;color:#e8e4d9;padding:40px;border-radius:16px;">
        <h1 style="color:#c8a96e;font-size:28px;margin-bottom:8px;">NexaBank</h1>
        <hr style="border-color:#1e2a4a;margin:16px 0;">
        <h2 style="color:#e8e4d9;">Dear ${name},</h2>
        <p>Your account application has been <strong style="color:#4caf87;">approved</strong>.</p>
        <div style="background:#111827;border:1px solid #c8a96e;border-radius:8px;padding:20px;margin:24px 0;">
          <p style="margin:0;color:#9ca3af;font-size:12px;">ACCOUNT NUMBER</p>
          <p style="margin:8px 0 0;font-size:20px;letter-spacing:2px;color:#c8a96e;">${accountNumber}</p>
        </div>
        <p>You can now log in and start banking with NexaBank.</p>
        <p style="color:#6b7280;font-size:12px;margin-top:32px;">This is an automated message. Please do not reply.</p>
      </div>
    `,
  });
}

export async function sendAccountHoldEmail({ to, name, reason }) {
  return sendEmail({
    to,
    subject: `⚠️ NexaBank — Account Application On Hold`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0a0f1e;color:#e8e4d9;padding:40px;border-radius:16px;">
        <h1 style="color:#c8a96e;">NexaBank</h1>
        <hr style="border-color:#1e2a4a;margin:16px 0;">
        <h2>Dear ${name},</h2>
        <p>Your account application is currently <strong style="color:#f59e0b;">on hold</strong>.</p>
        <div style="background:#111827;border:1px solid #f59e0b;border-radius:8px;padding:20px;margin:24px 0;">
          <p style="margin:0;color:#9ca3af;font-size:12px;">REASON</p>
          <p style="margin:8px 0 0;">${reason || 'Additional verification required.'}</p>
        </div>
        <p>Our team will contact you shortly with further instructions.</p>
        <p style="color:#6b7280;font-size:12px;margin-top:32px;">This is an automated message. Please do not reply.</p>
      </div>
    `,
  });
}

export async function sendAccountRejectedEmail({ to, name, reason }) {
  return sendEmail({
    to,
    subject: `NexaBank — Account Application Status`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0a0f1e;color:#e8e4d9;padding:40px;border-radius:16px;">
        <h1 style="color:#c8a96e;">NexaBank</h1>
        <hr style="border-color:#1e2a4a;margin:16px 0;">
        <h2>Dear ${name},</h2>
        <p>We regret to inform you that your account application has been <strong style="color:#ef4444;">rejected</strong>.</p>
        <div style="background:#111827;border:1px solid #ef4444;border-radius:8px;padding:20px;margin:24px 0;">
          <p style="margin:0;color:#9ca3af;font-size:12px;">REASON</p>
          <p style="margin:8px 0 0;">${reason || 'Application did not meet our requirements.'}</p>
        </div>
        <p>You may reapply after 30 days or contact our support team.</p>
        <p style="color:#6b7280;font-size:12px;margin-top:32px;">This is an automated message. Please do not reply.</p>
      </div>
    `,
  });
}

export async function sendTransferNotificationEmail({ to, name, amount, type, transferId }) {
  const isCredit = type === 'credit';
  return sendEmail({
    to,
    subject: `NexaBank — ${isCredit ? 'Funds Received' : 'Transfer Initiated'}: ${amount}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:auto;background:#0a0f1e;color:#e8e4d9;padding:40px;border-radius:16px;">
        <h1 style="color:#c8a96e;">NexaBank</h1>
        <hr style="border-color:#1e2a4a;margin:16px 0;">
        <h2>Dear ${name},</h2>
        <p>A transaction has been processed on your account.</p>
        <div style="background:#111827;border:1px solid ${isCredit ? '#4caf87' : '#c8a96e'};border-radius:8px;padding:20px;margin:24px 0;">
          <p style="margin:0;color:#9ca3af;font-size:12px;">TRANSACTION ID</p>
          <p style="margin:4px 0 12px;font-size:14px;letter-spacing:1px;">${transferId}</p>
          <p style="margin:0;color:#9ca3af;font-size:12px;">AMOUNT</p>
          <p style="margin:4px 0 0;font-size:24px;color:${isCredit ? '#4caf87' : '#ef4444'};">
            ${isCredit ? '+' : '-'}${amount}
          </p>
        </div>
        <p style="color:#6b7280;font-size:12px;margin-top:32px;">This is an automated message. Please do not reply.</p>
      </div>
    `,
  });
}
