type Route = (root: HTMLElement) => void | Promise<void>;
let render: (path: string) => void = () => undefined;

export function go(path: string) {
  history.pushState(null, '', path);
  render(path);
}

export function startRouter(root: HTMLElement, resolve: (path: string) => Route) {
  render = (path) => { window.scrollTo(0, 0); void resolve(path)(root); };
  window.addEventListener('popstate', () => render(location.pathname));
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest('a');
    if (!a || a.target || a.origin !== location.origin || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    go(a.pathname + a.search);
  });
  render(location.pathname);
}
