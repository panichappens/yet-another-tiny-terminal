(() => {
  const page = document.querySelector('.yt-page');
  const key = 'yatt-site-studio';
  let lang = navigator.language.startsWith('ru') ? 'ru' : 'en';
  let mode = page.dataset.mode;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if(['en','ru'].includes(saved?.lang)) lang = saved.lang;
    if(['dark','light'].includes(saved?.mode)) mode = saved.mode;
  } catch { /* Local storage may be disabled. */ }
  yattLanding(page, {lang, mode, onChange(preferences) {
    try { localStorage.setItem(key,JSON.stringify(preferences)); } catch {}
  }});
})();
