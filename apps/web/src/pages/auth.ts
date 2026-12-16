import { api } from '../api';
import { $ } from '../html';
import { go } from '../router';

export function authPage(root: HTMLElement, mode: 'signup' | 'login') {
  const signup = mode === 'signup';
  root.innerHTML = `
  <header class="top"><a class="logo" href="/">docan</a></header>
  <form class="card narrow" id="f">
    <h2>${signup ? 'Создать витрину' : 'Вход'}</h2>
    <label>Email<input name="email" type="email" required autocomplete="email" /></label>
    ${signup ? '<label>Адрес витрины<div class="prefix"><span>docan.kz/</span><input name="handle" required pattern="[a-z0-9_]{3,30}" placeholder="my_shop" /></div><small>латиница, цифры и _, от 3 символов</small></label>' : ''}
    <label>Пароль<input name="password" type="password" required minlength="8" autocomplete="${signup ? 'new-password' : 'current-password'}" /></label>
    <p class="error" id="err"></p>
    <button class="btn" type="submit">${signup ? 'Создать' : 'Войти'}</button>
    <p class="muted">${signup ? 'Уже есть витрина? <a href="/login">Войти</a>' : 'Нет витрины? <a href="/signup">Создать</a>'}</p>
  </form>`;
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
    go('/dashboard');
  });
}
