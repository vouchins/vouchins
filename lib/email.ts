import nodemailer from "nodemailer";

export const transporter = nodemailer.createTransport({
  host: process.env.SES_SMTP_HOST,
  port: 587,
  secure: false,
  auth: {
    user: process.env.SES_SMTP_USER,
    pass: process.env.SES_SMTP_PASS,
  },
});

export const FOUNDER_FEEDBACK_EMAILS = [
  "taher@vouchins.com",
  "ashwaq@vouchins.com",
] as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface FeedbackNotificationPayload {
  id?: string;
  name: string;
  email: string;
  type: string;
  message: string;
}

export async function sendFeedbackNotificationEmail(
  feedback: FeedbackNotificationPayload
) {
  if (!process.env.SES_FROM_EMAIL) {
    throw new Error("SES_FROM_EMAIL not configured");
  }

  const safeName = escapeHtml(feedback.name);
  const safeEmail = escapeHtml(feedback.email);
  const safeType = escapeHtml(feedback.type);
  const safeMessage = escapeHtml(feedback.message).replace(/\n/g, "<br />");
  const replyTo =
    feedback.email && feedback.email !== "anonymous@vouchins.com"
      ? feedback.email
      : undefined;

  await transporter.sendMail({
    from: `Vouchins <${process.env.SES_FROM_EMAIL}>`,
    to: [...FOUNDER_FEEDBACK_EMAILS],
    replyTo,
    subject: `[Vouchins Feedback] ${feedback.type} - ${feedback.name}`,
    text: [
      `New user feedback received on Vouchins`,
      ``,
      `Type: ${feedback.type}`,
      `From: ${feedback.name} (${feedback.email})`,
      feedback.id ? `ID: ${feedback.id}` : null,
      ``,
      `Message:`,
      feedback.message,
    ]
      .filter((line): line is string => line !== null)
      .join("\n"),
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
        <div style="background-color: #0A1B5C; padding: 20px 24px; border-bottom: 3px solid #4FD1C5;">
          <h2 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700;">New User Feedback</h2>
        </div>
        <div style="padding: 24px; background-color: #ffffff; line-height: 1.6;">
          <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>Type:</strong> ${safeType}</p>
          <p style="margin: 0 0 8px 0; font-size: 14px;"><strong>From:</strong> ${safeName} (${safeEmail})</p>
          ${feedback.id ? `<p style="margin: 0 0 16px 0; font-size: 12px; color: #64748b;"><strong>Feedback ID:</strong> ${escapeHtml(feedback.id)}</p>` : ""}
          <div style="margin-top: 16px; padding: 16px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; font-size: 14px; color: #0f172a;">
            ${safeMessage}
          </div>
        </div>
      </div>
    `,
  });
}

export async function sendOtpEmail(to: string, otp: string) {
  if (!process.env.SES_FROM_EMAIL) {
    throw new Error("SES_FROM_EMAIL not configured");
  }

  await transporter.sendMail({
    from: `Vouchins <${process.env.SES_FROM_EMAIL}>`,
    to,
    subject: "Your Vouchins verification code",
    text: `Your verification code is ${otp}. It expires in 10 minutes.`,
  });
}

export async function sendApprovalEmail(to: string) {
  if (!process.env.SES_FROM_EMAIL) {
    throw new Error("SES_FROM_EMAIL not configured");
  }

  await transporter.sendMail({
    from: `Vouchins <${process.env.SES_FROM_EMAIL}>`,
    to,
    subject: "Your Vouchins account has been approved!",
    text: `Great news! Your profile has been manually verified. You can now log in to Vouchins using your corporate email address. 
    
Welcome to the network!`,
    html: `
  <div style="font-family: sans-serif; max-width: 600px; margin: auto; color: #404040; line-height: 1.6;">
    <h2 style="color: #171717; margin-bottom: 16px;">Welcome to Vouchins</h2>
    <p style="margin-bottom: 12px;">Great news! Your profile has been manually verified by our team.</p>
    <p style="margin-bottom: 24px;">You can now log in using your corporate email address.</p>
    
    <div style="margin: 30px 0;">
      <a href="${process.env.NEXT_PUBLIC_SITE_URL || "https://www.vouchins.com"}/login"
         style="background-color: #171717; 
                color: #ffffff; 
                padding: 14px 28px; 
                text-decoration: none; 
                border-radius: 6px; 
                font-weight: bold; 
                display: inline-block; 
                line-height: 1;">
        Log in to your account
      </a>
    </div>
    
    <p style="font-size: 12px; color: #a3a3a3; margin-top: 40px;">
      Built for professionals. Designed for trust.
    </p>
  </div>
`,
  });
}

export async function sendRejectionEmail(to: string) {
  await transporter.sendMail({
    from: `Vouchins <${process.env.SES_FROM_EMAIL}>`,
    to,
    subject: "Update regarding your Vouchins access request",
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: auto; color: #404040; line-height: 1.6;">
        <h2 style="color: #171717;">Access Request Update</h2>
        <p>Thank you for your interest in joining Vouchins.</p>
        <p>After reviewing your request, we are unable to approve your account at this time. Our network requires a verifiable professional profile and a supported corporate domain to maintain community integrity.</p>
        <p>If you believe this was an error, please ensure your LinkedIn profile is public and re-apply using a valid corporate email address.</p>
        <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
        <p style="font-size: 12px; color: #a3a3a3;">Vouchins Verification Team</p>
      </div>
    `,
  });
}

export async function sendResetPasswordEmail(to: string, resetLink: string) {
  if (!process.env.SES_FROM_EMAIL) {
    throw new Error("SES_FROM_EMAIL not configured");
  }

  await transporter.sendMail({
    from: `Vouchins <${process.env.SES_FROM_EMAIL}>`,
    to,
    subject: "Reset your Vouchins password",
    text: `Click the following link to reset your password: ${resetLink}. This link will expire shortly.`,
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #171717;">Reset your password</h2>
        <p style="color: #404040; line-height: 1.5;">
          We received a request to reset the password for your Vouchins account. 
          Click the button below to set a new password:
        </p>
        <div style="margin: 32px 0;">
          <a href="${resetLink}" 
             style="background-color: #171717; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500;">
            Reset Password
          </a>
        </div>
        <p style="color: #737373; font-size: 14px;">
          If you didn't request this, you can safely ignore this email. 
          The link will expire in 1 hour.
        </p>
        <hr style="border: 0; border-top: 1px solid #e5e5e5; margin: 32px 0;" />
        <p style="color: #a3a3a3; font-size: 12px;">
          Vouchins - A verified professional network
        </p>
      </div>
    `,
  });
}
