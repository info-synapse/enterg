import { api } from '@/api';

export const fastRegistrationUrl = import.meta.env.VITE_FAST_REGISTRATION_URL?.trim() ||
  'https://pos.entergaming.im/egpay/dwad/placement_id=2066?lang=en';

export async function identityVerificationUrl(template: string, userId?: string) {
  const url = new URL(template.trim());
  if (url.origin !== 'https://pos.entergaming.im' || url.username || url.password ||
      !/^\/egpay\/dwad\/placement_id=\d+$/i.test(url.pathname)) {
    throw new Error('The identity verification URL is invalid.');
  }

  if (userId !== undefined && !/^[1-9]\d*$/.test(userId)) {
    throw new Error('The account user ID is invalid.');
  }
  const sessionId = userId === undefined ? crypto.randomUUID() : await api.auth.getSessionId();
  if (!sessionId?.trim()) throw new Error('Could not start identity verification.');

  // Use 31 bits so the ID fits the backend's signed integer range.
  const random = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
  url.searchParams.set('session_token', sessionId);
  url.searchParams.set('unique_user_id', userId ?? '0');
  if (!url.searchParams.get('lang')) url.searchParams.set('lang', 'en');
  url.searchParams.set('init_request_id', String(random || 1));
  return url.href;
}
