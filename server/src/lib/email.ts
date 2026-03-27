import nodemailer from "nodemailer";
import { config } from "../config";

function escapeHtml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

function emailLayout(content: string) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin: 0; padding: 0; background-color: #fafaf9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #fafaf9; padding: 40px 0;">
    <tr>
      <td align="center">
        <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width: 480px; width: 100%;">
          <!-- Logo -->
          <tr>
            <td align="center" style="padding-bottom: 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="background: linear-gradient(135deg, #ea580c, #f97316); border-radius: 14px; padding: 10px 12px;">
                    <span style="font-size: 20px; font-weight: 700; color: #ffffff; text-decoration: none;">FO</span>
                  </td>
                  <td style="padding-left: 10px; font-size: 20px; font-weight: 700; color: #1c1917;">
                    Food<span style="color: #ea580c;">Order</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Card -->
          <tr>
            <td style="background-color: #ffffff; border-radius: 16px; border: 1px solid #e7e5e4; padding: 40px 32px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td align="center" style="padding-top: 24px;">
              <p style="margin: 0; font-size: 12px; color: #a8a29e; line-height: 1.5;">
                FoodOrder &mdash; Team food ordering made easy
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

export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string
) {
  const url = `${config.clientUrls[0]}/verify-email?token=${token}`;

  const content = `
    <h1 style="margin: 0 0 8px; font-size: 22px; font-weight: 700; color: #1c1917;">Welcome, ${escapeHtml(name)}!</h1>
    <p style="margin: 0 0 24px; font-size: 15px; color: #57534e; line-height: 1.6;">
      Thanks for joining FoodOrder. Verify your email to start ordering with your team.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding: 8px 0 24px;">
          <a href="${url}" style="display: inline-block; background-color: #ea580c; color: #ffffff; padding: 14px 36px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 15px;">
            Verify Email Address
          </a>
        </td>
      </tr>
    </table>
    <div style="border-top: 1px solid #f5f5f4; padding-top: 20px;">
      <p style="margin: 0 0 8px; font-size: 13px; color: #a8a29e;">
        This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.
      </p>
      <p style="margin: 0; font-size: 12px; color: #d6d3d1; word-break: break-all;">
        ${url}
      </p>
    </div>
  `;

  const info = await transporter.sendMail({
    from: config.smtp.from,
    to: email,
    subject: "Verify your email — FoodOrder",
    html: emailLayout(content),
  });

  console.log("Message sent: %s", info.messageId);
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  token: string
) {
  const url = `${config.clientUrls[0]}/reset-password?token=${token}`;

  const content = `
    <h1 style="margin: 0 0 8px; font-size: 22px; font-weight: 700; color: #1c1917;">Reset Your Password</h1>
    <p style="margin: 0 0 24px; font-size: 15px; color: #57534e; line-height: 1.6;">
      Hi ${escapeHtml(name)}, we received a request to reset your password. Click the button below to choose a new one.
    </p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>
        <td align="center" style="padding: 8px 0 24px;">
          <a href="${url}" style="display: inline-block; background-color: #ea580c; color: #ffffff; padding: 14px 36px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 15px;">
            Reset Password
          </a>
        </td>
      </tr>
    </table>
    <div style="border-top: 1px solid #f5f5f4; padding-top: 20px;">
      <p style="margin: 0 0 8px; font-size: 13px; color: #a8a29e;">
        This link expires in 1 hour. If you didn't request this, your account is safe and you can ignore this email.
      </p>
      <p style="margin: 0; font-size: 12px; color: #d6d3d1; word-break: break-all;">
        ${url}
      </p>
    </div>
  `;

  await transporter.sendMail({
    from: config.smtp.from,
    to: email,
    subject: "Reset your password — FoodOrder",
    html: emailLayout(content),
  });
}
