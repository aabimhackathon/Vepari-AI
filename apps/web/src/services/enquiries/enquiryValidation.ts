export type EnquiryChannelCode = 'GENERAL' | 'PARTNERSHIPS' | 'MEDIA' | 'SUPPORT';
export type EnquiryStatus = 'NEW' | 'REVIEWED' | 'RESPONDED' | 'ARCHIVED';

export interface EnquirySubmitPayload {
  readonly channel: EnquiryChannelCode;
  readonly topic: string;
  readonly name: string;
  readonly email: string;
  readonly message: string;
  readonly consent: boolean;
  readonly website: string;
}

export interface ValidatedEnquiryInput {
  readonly channel: EnquiryChannelCode;
  readonly topic: string;
  readonly senderName: string;
  readonly senderEmail: string;
  readonly message: string;
  readonly consentGiven: true;
  readonly consentVersion: string;
}

export const ENQUIRY_REFERENCE_REGEX = /^VEP-ENQ-\d{4}-[A-Z0-9]{6}$/;
export const CURRENT_CONSENT_VERSION = '2026-04-dpdp';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_CHANNELS = new Set<EnquiryChannelCode>(['GENERAL', 'PARTNERSHIPS', 'MEDIA', 'SUPPORT']);

const VALID_ENQUIRY_TRANSITIONS: Record<EnquiryStatus, readonly EnquiryStatus[]> = {
  NEW: ['REVIEWED', 'RESPONDED', 'ARCHIVED'],
  REVIEWED: ['RESPONDED', 'ARCHIVED'],
  RESPONDED: ['ARCHIVED'],
  ARCHIVED: [],
};

export function sanitizeSingleLine(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]+/g, ' ').trim();
}

export function sanitizeMultiline(value: string): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

export function parsePublicEnquiryInput(
  payload: EnquirySubmitPayload,
): { ok: true; value: ValidatedEnquiryInput } | { ok: false; message: string } {
  if (!VALID_CHANNELS.has(payload.channel)) {
    return { ok: false, message: 'Please select a valid enquiry channel.' };
  }
  const topic = sanitizeSingleLine(payload.topic || 'General Information');
  const senderName = sanitizeSingleLine(payload.name);
  const senderEmail = sanitizeSingleLine(payload.email).toLowerCase();
  const message = sanitizeMultiline(payload.message);

  if (topic.length < 2 || topic.length > 120) {
    return { ok: false, message: 'Topic must be between 2 and 120 characters.' };
  }
  if (senderName.length < 2 || senderName.length > 120) {
    return { ok: false, message: 'Name must be between 2 and 120 characters.' };
  }
  if (senderEmail.length < 5 || senderEmail.length > 180 || !EMAIL_REGEX.test(senderEmail)) {
    return { ok: false, message: 'Please provide a valid email address.' };
  }
  if (message.length < 15 || message.length > 2000) {
    return { ok: false, message: 'Message must be between 15 and 2000 characters.' };
  }
  if (payload.consent !== true) {
    return { ok: false, message: 'Explicit consent is required before submitting.' };
  }

  return {
    ok: true,
    value: {
      channel: payload.channel,
      topic,
      senderName,
      senderEmail,
      message,
      consentGiven: true,
      consentVersion: CURRENT_CONSENT_VERSION,
    },
  };
}

export function generateEnquiryReferenceCode(year = new Date().getUTCFullYear()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `VEP-ENQ-${year}-${suffix}`;
}

export function canTransitionEnquiryStatus(from: EnquiryStatus, to: EnquiryStatus): boolean {
  return VALID_ENQUIRY_TRANSITIONS[from]?.includes(to) ?? false;
}
