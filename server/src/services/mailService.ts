import { Resend } from 'resend';

import { AppError } from '../utils/AppError';

type SendOtpEmailParams = {
  email: string;
  code: string;
  expiresAt: Date;
};

let resendClient: Resend | null = null;

const getResendApiKey = (): string => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new AppError('RESEND_API_KEY is not configured on the server', 500);
  }

  return apiKey;
};

const getResendFromEmail = (): string => {
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!fromEmail) {
    throw new AppError('RESEND_FROM_EMAIL is not configured on the server', 500);
  }

  return fromEmail;
};

const getResendClient = (): Resend => {
  if (!resendClient) {
    resendClient = new Resend(getResendApiKey());
  }

  return resendClient;
};

const buildOtpEmailHtml = (code: string, expiresAt: Date): string => {
  const expiresAtLabel = expiresAt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111827;">
      <h2 style="margin-bottom: 12px;">Your Rush Hour verification code</h2>
      <p style="margin: 0 0 16px;">Use the code below to continue signing in.</p>
      <div style="font-size: 32px; font-weight: 700; letter-spacing: 8px; margin: 16px 0;">
        ${code}
      </div>
      <p style="margin: 0 0 8px;">This code expires at ${expiresAtLabel}.</p>
      <p style="margin: 0; color: #6b7280;">If you did not request this code, you can ignore this email.</p>
    </div>
  `;
};

export const sendOtpEmail = async ({
  email,
  code,
  expiresAt,
}: SendOtpEmailParams): Promise<void> => {
  const resend = getResendClient();
  const from = getResendFromEmail();
  const expiresAtLabel = expiresAt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  const response = await resend.emails.send({
    from,
    to: email,
    subject: 'Your Rush Hour verification code',
    text: `Your Rush Hour verification code is ${code}. It expires at ${expiresAtLabel}.`,
    html: buildOtpEmailHtml(code, expiresAt),
  });

  if (response.error) {
    throw new AppError(`Failed to send verification email: ${response.error.message}`, 502);
  }
};
