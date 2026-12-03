import { Resend } from 'resend';

const apiKey = process.env.RESEND_API_KEY || 're_mock_development_key';

export const resend = new Resend(apiKey);

export const isMockKey = !apiKey || apiKey.startsWith('re_mock_') || apiKey === 're_your_api_key_here';

export const OUTREACH_SENDER = process.env.NEXT_PUBLIC_OUTREACH_SENDER || 'Arun Roy <arun@outreach.egostix.com>';
export const REPLY_TO_EMAIL = process.env.NEXT_PUBLIC_REPLY_TO || 'arun@egostix.com';
