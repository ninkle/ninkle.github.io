// GitHub Pages serves extensionless URLs. A local file preview needs actual filenames.
(() => {
  if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    for (const link of document.querySelectorAll('a[href^="/"]')) {
      const path = link.getAttribute('href');
      const match = path.match(/^\/(\w*)([?#].*)?$/);
      if (match) link.href = (match[1] || 'index') + '.html' + (match[2] || '');
    }
    return;
  }
  const path = location.pathname.replace(/\.html$/, '').replace(/^\/index$/, '/');
  if (path !== location.pathname) history.replaceState(history.state, '', path + location.search + location.hash);
})();
