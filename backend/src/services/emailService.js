const nodemailer = require('nodemailer');

// One transport, configured entirely from env vars — works unmodified
// with Gmail SMTP (use an App Password, not your login password) or
// Resend's SMTP relay (host: smtp.resend.com, user: "resend", pass: API key).
// Swapping providers is a .env change only, never a code change.
let transporter;

const getTransporter = () => {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
};

const sendMail = async ({ to, subject, html, text }) => {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
    // No SMTP configured (e.g. local dev without credentials yet) —
    // log instead of throwing, so the rest of the app keeps working.
    console.warn(`[email] SMTP not configured — skipped email to ${to}: "${subject}"`);
    return { skipped: true };
  }

  const mailer = getTransporter();
  const textContent = text || html?.replace(/<[^>]+>/g, '');

  // Always print the content locally too — handy for local dev (no need to
  // check a real inbox to see OTP codes, magic links, etc.) and for
  // debugging what an email actually contained.
  console.log(`\n\n[email] Sending to: ${to}`);
  console.log(`Subject: ${subject}`);
  console.log(`Content: ${textContent.substring(0, 150)}...\n\n`);

  try {
    const info = await mailer.sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
      text: textContent,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    // A misconfigured or temporarily-unreachable SMTP provider must never
    // turn an otherwise-successful action (the DB write already happened)
    // into a 500 for the user — log it and let the caller carry on.
    console.warn(`[email] send failed to ${to} ("${subject}"): ${err.message}`);
    return { sent: false, error: err.message };
  }
};

// --- Templated senders for every event in the spec's notification list ---

const sendOtpEmail = (to, code, purpose) => {
  const action = purpose === 'password_reset' ? 'reset your password' : 'verify your account';
  return sendMail({
    to,
    subject: `Your verification code: ${code}`,
    html: `
      <p>Use this code to ${action}:</p>
      <h2 style="letter-spacing:4px;">${code}</h2>
      <p>This code expires in ${process.env.OTP_EXPIRY_MINUTES || 5} minutes. If you didn't request this, you can ignore this email.</p>
    `,
  });
};

const sendApplicationSubmittedEmail = (to, jobTitle) =>
  sendMail({
    to,
    subject: 'Application received',
    html: `<p>We've received your application for <strong>${jobTitle}</strong>. We'll update you as it progresses.</p>`,
  });

const sendStatusUpdateEmail = (to, jobTitle, status) =>
  sendMail({
    to,
    subject: `Application update: ${status}`,
    html: `<p>Your application for <strong>${jobTitle}</strong> has been updated to: <strong>${status}</strong>.</p>`,
  });

const sendInterviewScheduledEmail = (to, jobTitle, scheduledAt, isReschedule = false) =>
  sendMail({
    to,
    subject: isReschedule ? 'Interview rescheduled' : 'Interview scheduled',
    html: `<p>Your interview for <strong>${jobTitle}</strong> is ${isReschedule ? 'now' : ''} scheduled for <strong>${new Date(scheduledAt).toLocaleString()}</strong>.</p>`,
  });

const sendOfferReleasedEmail = (to, jobTitle, designation) =>
  sendMail({
    to,
    subject: 'Offer letter released 🎉',
    html: `<p>Congratulations! You've been offered the position of <strong>${designation}</strong> for <strong>${jobTitle}</strong>. Please log in to review and respond.</p>`,
  });

const sendInviteEmail = (to, name, tempPassword, roleName) =>
  sendMail({
    to,
    subject: `You've been invited to IMS as ${roleName}`,
    html: `
      <p>Hi <strong>${name}</strong>,</p>
      <p>An admin has created your <strong>${roleName}</strong> account on the Interview Management System.</p>
      <p>Your temporary login credentials:</p>
      <ul>
        <li><strong>Email:</strong> ${to}</li>
        <li><strong>Password:</strong> <code>${tempPassword}</code></li>
      </ul>
      <p>Please log in and change your password immediately.</p>
    `,
  });

const sendMagicLinkEmail = (to, token) => {
  const clientOrigin = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',')[0].trim();
  const magicLink = `${clientOrigin}/verify-magic-link?token=${token}`;
  return sendMail({
    to,
    subject: 'Your Magic Login Link for IMS',
    html: `
      <p>Hello,</p>
      <p>Click the secure link below to log into your Candidate Portal without a password:</p>
      <p><a href="${magicLink}" style="padding: 10px 20px; background: #5e6ad2; color: white; text-decoration: none; border-radius: 5px;">Log in securely</a></p>
      <p>This link expires in 48 hours.</p>
    `,
  });
};

module.exports = {
  sendMail,
  sendOtpEmail,
  sendApplicationSubmittedEmail,
  sendStatusUpdateEmail,
  sendInterviewScheduledEmail,
  sendOfferReleasedEmail,
  sendInviteEmail,
  sendMagicLinkEmail,
};
