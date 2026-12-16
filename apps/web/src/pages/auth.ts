import { api } from '../api';
import { $, LOGO } from '../html';
import { go } from '../router';
import { shrinkPhoto, uploadPhoto } from '../photo';

export function authPage(root: HTMLElement, mode: 'signup' | 'login') {
  const signup = mode === 'signup';
  root.innerHTML = `
  <header class="top">${LOGO}</header>
  <form class="card narrow" id="f">
    <h2>${signup ? 'Создать витрину' : 'Вход'}</h2>
    <label>Email<input name="email" type="email" required autocomplete="email" /></label>
    ${signup ? '<label>Адрес витрины<div class="prefix"><span>docan.kz/</span><input name="handle" required pattern="[a-z0-9_]{3,30}" placeholder="my_shop" /></div><small>латиница, цифры и _, от 3 символов</small></label>' : ''}
    ${signup ? '<div class="picker"><label class="btn ghost sm" for="shop-photo">Фото магазина</label><input id="shop-photo" type="file" accept="image/*" class="visually-hidden" /><span class="preview" id="preview"><span class="muted">Логотип или фото, можно добавить позже</span></span></div>' : ''}
    <label>Пароль<input name="password" type="password" required minlength="8" autocomplete="${signup ? 'new-password' : 'current-password'}" /></label>
    <p class="error" id="err"></p>
    <button class="btn" type="submit">${signup ? 'Создать' : 'Войти'}</button>
    <p class="muted">${signup ? 'Уже есть витрина? <a href="/login">Войти</a>' : 'Нет витрины? <a href="/signup">Создать</a>'}</p>
  </form>`;
  let photo: Blob | null = null;
  root.querySelector<HTMLInputElement>('#shop-photo')?.addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      photo = await shrinkPhoto(file, 600);
      const reader = new FileReader();
      reader.onload = () => { $('#preview', root).innerHTML = `<img class="round" src="${String(reader.result).replace(/"/g, '')}" alt="Фото магазина" />`; };
      reader.readAsDataURL(photo);
    } catch { $('#err', root).textContent = 'Не получилось открыть это фото. Выберите другое.'; }
  });
  $<HTMLFormElement>('#f', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    const ref = new URLSearchParams(location.search).get('ref') ?? undefined;
    const res = signup
      ? await api.POST('/auth/signup', { body: { email: d.email!, password: d.password!, handle: d.handle!.toLowerCase(), ref } })
      : await api.POST('/auth/login', { body: { email: d.email!, password: d.password! } });
    if (res.error) {
      $('#err', root).textContent = res.response.status === 409 ? 'Такой email или адрес уже занят' : res.response.status === 429 ? 'Слишком много попыток, подождите минуту' : 'Проверьте данные';
      return;
    }
    if (signup && photo) {
      // The account exists now; a failed photo upload must not block entering the dashboard.
      await uploadPhoto(photo).then((avatarUrl) => api.PATCH('/me', { body: { avatarUrl } })).catch(() => undefined);
    }
    go('/dashboard');
  });
}
