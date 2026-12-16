import '@fontsource/unbounded/cyrillic-600.css';
import '@fontsource/unbounded/latin-600.css';
import '@fontsource/unbounded/cyrillic-700.css';
import '@fontsource/unbounded/latin-700.css';
import '@fontsource/manrope/cyrillic-400.css';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/cyrillic-600.css';
import '@fontsource/manrope/latin-600.css';
import '@fontsource/manrope/cyrillic-700.css';
import '@fontsource/manrope/latin-700.css';
import './style.css';
import { startRouter } from './router';
import { landing } from './pages/landing';
import { authPage } from './pages/auth';
import { dashboard } from './pages/dashboard';
import { shop } from './pages/shop';
import { orderPage } from './pages/order';

startRouter(document.getElementById('app')!, (path) => {
  if (path === '/') return landing;
  if (path === '/signup') return (r) => authPage(r, 'signup');
  if (path === '/login') return (r) => authPage(r, 'login');
  if (path === '/dashboard') return dashboard;
  const order = path.match(/^\/order\/([\w-]+)$/);
  if (order) return (r) => orderPage(r, order[1]!);
  const handle = path.match(/^\/([a-z0-9_]{3,30})\/?$/);
  if (handle) return (r) => shop(r, handle[1]!);
  return (r) => { r.innerHTML = '<main class="card narrow"><h2>Страница не найдена</h2><a class="btn" href="/">На главную</a></main>'; };
});
