/** Kazakhstan mobile numbers: accepts 8 7XX…, +7 7XX…, 7XX… (10 digits); returns +77XXXXXXXXX or null. */
export function normalizeKzPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let national: string | null = null;
  if (digits.length === 11 && (digits[0] === '8' || digits[0] === '7')) national = digits.slice(1);
  else if (digits.length === 10) national = digits;
  return national && /^7\d{9}$/.test(national) ? `+7${national}` : null;
}

export class FieldError extends Error {
  constructor(public field: string, message: string) { super(message); }
}

export const KASPI_LINK = '^https://([a-z0-9-]+\\.)*kaspi\\.kz/';
export const NON_BLANK = '\\S';
