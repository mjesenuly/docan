import createClient from 'openapi-fetch';
import type { paths } from './api-types';

// Same-origin: the ingress routes /api/* to the API, so the session cookie stays first-party.
export const api = createClient<paths>({ baseUrl: '/api/v1', credentials: 'include' });

export function utm(): { utmSource?: string; utmCampaign?: string } {
  const q = new URLSearchParams(location.search);
  return { utmSource: q.get('utm_source') ?? undefined, utmCampaign: q.get('utm_campaign') ?? undefined };
}
