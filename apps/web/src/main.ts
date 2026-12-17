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
import { parseRoute } from './routes';

startRouter(document.getElementById('app')!, (path) => {
  const r = parseRoute(path);
  switch (r.page) {
    case 'landing': return landing;
    case 'signup': return (el) => authPage(el, 'signup');
    case 'login': return (el) => authPage(el, 'login');
    case 'dashboard': return dashboard;
    case 'order': return (el) => orderPage(el, r.token);
    case 'shop': return (el) => shop(el, r.handle, r.productId);
    default: return (el) => { el.innerHTML = '<main class="card narrow"><h2>Страница не найдена</h2><a class="btn" href="/">На главную</a></main>'; };
  }
});
