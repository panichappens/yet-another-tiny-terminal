// Injected into a temporary copy by CI. The published page never loads this file.
(() => {
  const page = document.querySelector('.yt-page');
  // Sample the final palette even when changing modes in a single frame.
  const styles = document.createElement('style');
  styles.textContent = '* { transition: none !important; animation: none !important; }';
  document.head.append(styles);
  const get = selector => page.querySelector(selector);
  const click = selector => get(selector).click();
  function requireCondition(ok, message) {
    if (!ok) throw new Error(message);
  }
  function luminance(rgb) {
    const values = rgb.match(/[\d.]+/g).map(Number);
    requireCondition(values.length === 3 && rgb.startsWith('rgb('), 'Expected solid sRGB color, got '+rgb);
    const [r,g,b] = values.map(value => {
      const c = value / 255;
      return c <= .04045 ? c / 12.92 : ((c+.055) / 1.055) ** 2.4;
    });
    return .2126*r + .7152*g + .0722*b;
  }
  function verifyContrast(selector, background) {
    const a = luminance(getComputedStyle(get(selector)).color);
    const b = luminance(getComputedStyle(get(background)).backgroundColor);
    const ratio = (Math.max(a,b)+.05) / (Math.min(a,b)+.05);
    requireCondition(ratio >= 4.5, selector+' contrast '+ratio.toFixed(2));
  }
  try {
    for (const mode of ['light','dark']) {
      if (page.dataset.mode !== mode) click('[data-theme]');
      requireCondition(page.dataset.mode === mode, 'Theme switch');
      for (const selector of ['h1','h1 span','.yt-intro p','.yt-compat']) {
        verifyContrast(selector,'.yt-intro');
      }
      verifyContrast('.yt-get','.yt-get');
      verifyContrast('.yt-terminal','.yt-window');
      if (mode === 'light') {
        verifyContrast('.yt-bar [aria-pressed=true]','.yt-bar [aria-pressed=true]');
      }
      for (const lang of ['en','ru']) {
        if (page.lang !== lang) click('[data-lang]');
        requireCondition(page.lang === lang && document.documentElement.lang === lang, 'Language switch');
        for (const selector of ['.yt-intro','h1','.yt-play','.yt-top','.yt-picks','.yt-compat','.yt-brew']) {
          const el = get(selector);
          requireCondition(el.scrollWidth <= el.clientWidth+2, selector+' overflow');
        }
      }
    }
    get('input').value = 'yattfetch';
    get('form').requestSubmit();
    requireCondition(get('.yt-output').textContent.includes('RAM'), 'Demo command');
    document.documentElement.dataset.check = 'passed';
  } catch (error) {
    document.documentElement.dataset.check = 'failed';
    document.documentElement.dataset.reason = error.message;
    throw error;
  }
})();
