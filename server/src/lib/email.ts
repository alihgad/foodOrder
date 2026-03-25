import nodemailer from "nodemailer";
import { config } from "../config";

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  auth: {
    user: config.smtp.user,
    pass: config.smtp.pass,
  },
});

const baseStyle = `
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  max-width: 480px;
  margin: 0 auto;
  padding: 40px 24px;
`;

const buttonStyle = `
  display: inline-block;
  background: #ea580c;
  color: #ffffff;
  padding: 12px 32px;
  border-radius: 12px;
  text-decoration: none;
  font-weight: 600;
  font-size: 14px;
`;

export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string
) {
  const url = `${config.clientUrls[0]}/verify-email?token=${token}`;

  let info = await transporter.sendMail({
    from: config.smtp.from,
    to: email,
    subject: "Verify your email — FoodOrder",
    html: `
      <div style="${baseStyle}">
        <h2 style="color: #1c1917; margin-bottom: 8px;">Hey ${name}!</h2>
        <p style="color: #78716c; line-height: 1.6;">
          Thanks for signing up. Please verify your email address to get started.
        </p>
        <div style="margin: 32px 0; text-align: center;">
          <a href="${url}" style="${buttonStyle}">Verify Email</a>
        </div>
        <p style="color: #a8a29e; font-size: 13px;">
          This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.
        </p>
      </div>
    `,
  });

  console.log("Message sent: %s", info.messageId);
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  token: string
) {
  const url = `${config.clientUrls[0]}/reset-password?token=${token}`;

  await transporter.sendMail({
    from: config.smtp.from,
    to: email,
    subject: "Reset your password — FoodOrder",
    html: `
      <div style="${baseStyle}">
        <h2 style="color: #1c1917; margin-bottom: 8px;">Password Reset</h2>
        <p style="color: #78716c; line-height: 1.6;">
          Hi ${name}, we received a request to reset your password. Click the button below to choose a new one.
        </p>
        <div style="margin: 32px 0; text-align: center;">
          <a href="${url}" style="${buttonStyle}">Reset Password</a>
        </div>
        <p style="color: #a8a29e; font-size: 13px;">
          This link expires in 1 hour. If you didn't request this, you can safely ignore this email.
        </p>
      </div>
    `,
  });
}
