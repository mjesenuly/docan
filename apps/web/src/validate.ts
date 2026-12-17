/** Per-field validation with the message shown under the field. Mirrors the server rules. */
export type Rule = (value: string, form: HTMLFormElement) => string | null;

export function normalizeKzPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '');
  const national = d.length === 11 && (d[0] === '8' || d[0] === '7') ? d.slice(1) : d.length === 10 ? d : null;
  return national && /^7\d{9}$/.test(national) ? `+7${national}` : null;
}
export const prettyPhone = (p: string) => `${p.slice(0, 2)} ${p.slice(2, 5)} ${p.slice(5, 8)} ${p.slice(8, 10)} ${p.slice(10)}`;

export const rules: Record<string, Rule> = {
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Введите email, например name@mail.kz'),
  handle: (v) => (/^[a-z0-9_]{3,30}$/.test(v) ? null : 'Только латинские буквы, цифры и _, от 3 до 30 символов'),
  newPassword: (v) => (v.length >= 8 ? null : 'Минимум 8 символов'),
  password: (v) => (v ? null : 'Введите пароль'),
  title: (v) => (!v.trim() ? 'Введите название товара' : v.length > 120 ? 'Не длиннее 120 символов' : null),
  stock: (v) => (v.trim() === '' || (/^\d+$/.test(v.trim()) && Number(v) <= 100_000) ? null : 'Целое число от 0 или оставьте пустым'),
  priceKzt: (v) => (/^\d+$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 100_000_000 ? null : 'Цена — целое число от 1 ₸'),
  displayName: (v) => (!v.trim() ? 'Введите название магазина' : v.length > 80 ? 'Не длиннее 80 символов' : null),
  bio: (v) => (v.length > 300 ? 'Не длиннее 300 символов' : null),
  kaspiLink: (v) => (!v.trim() || /^https:\/\/([a-z0-9-]+\.)*kaspi\.kz\//i.test(v.trim()) ? null : 'Ссылка должна начинаться с https://pay.kaspi.kz/ или https://kaspi.kz/'),
  buyerName: (v) => (v.trim().replace(/\s+/g, ' ').length >= 2 ? null : 'Как к вам обращаться? Минимум 2 буквы'),
  buyerPhone: (v) => (normalizeKzPhone(v) ? null : 'Номер казахстанского мобильного: +7 7XX XXX XX XX'),
};

function slot(input: HTMLElement): HTMLElement {
  const host = input.closest('.prefix') ?? input;
  let el = host.nextElementSibling as HTMLElement | null;
  if (!el?.classList.contains('field-error')) {
    el = document.createElement('small');
    el.className = 'field-error';
    el.id = `err-${(input as HTMLInputElement).name}`;
    el.setAttribute('aria-live', 'polite');
    host.after(el);
    input.setAttribute('aria-describedby', el.id);
  }
  return el;
}

export function showFieldError(form: HTMLFormElement, name: string, message: string | null) {
  const input = form.elements.namedItem(name) as HTMLInputElement | null;
  if (!input) return false;
  input.setAttribute('aria-invalid', String(Boolean(message)));
  slot(input).textContent = message ?? '';
  return true;
}

/** Wires blur/input checks; returns a function that validates everything and focuses the first error. */
export function attachValidation(form: HTMLFormElement, map: Record<string, Rule>): () => boolean {
  form.noValidate = true;
  const check = (name: string) => {
    const input = form.elements.namedItem(name) as HTMLInputElement | null;
    if (!input) return true;
    const msg = map[name]!(input.value, form);
    showFieldError(form, name, msg);
    return !msg;
  };
  for (const name of Object.keys(map)) {
    const input = form.elements.namedItem(name) as HTMLInputElement | null;
    if (!input) continue;
    input.addEventListener('blur', () => { if (input.value) check(name); });
    input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') check(name); });
  }
  return () => {
    const bad = Object.keys(map).filter((n) => !check(n));
    if (bad[0]) (form.elements.namedItem(bad[0]) as HTMLInputElement).focus();
    return bad.length === 0;
  };
}

/** Maps a server 400 {field} onto the form; returns false when the field is not on this form. */
export function showServerFieldError(form: HTMLFormElement, body: unknown, messages: Record<string, string>): boolean {
  const field = (body as { field?: string } | undefined)?.field;
  return field ? showFieldError(form, field, messages[field] ?? 'Проверьте это поле') : false;
}

export const PHOTO_ERROR = (f: File) => (!f.type.startsWith('image/') ? 'Выберите изображение: JPEG, PNG или WebP' : f.size > 25 * 1024 * 1024 ? 'Фото больше 25 МБ, выберите другое' : null);
