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
  function checkReleases(lang) {
    const buttons = Array.from(page.querySelectorAll('[data-release]'));
    const panels = Array.from(page.querySelectorAll('[data-notes]'));
    const height = get('#release').offsetHeight;
    const installer = get('.yt-get').href;
    const positions = () => buttons.map(b => [b.offsetTop, b.offsetLeft, b.offsetWidth, b.offsetHeight]).join();
    const layout = positions();
    requireCondition(buttons[0].dataset.release === page.dataset.version, 'Wrong current release');
    requireCondition(buttons.length === panels.length && buttons.length <= 4, 'Release count');
    for (const button of buttons) {
      button.click();
      const tag = button.dataset.release;
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      requireCondition(button.getAttribute('aria-pressed') === 'true' && panel.dataset.notes === tag, tag);
      requireCondition(panels.every(p => (getComputedStyle(p).visibility === 'visible') === (p === panel)), 'Release visibility');
      requireCondition(panel.querySelector('a').href.endsWith('/releases/tag/v'+tag), 'Release link');
      requireCondition(get('.yt-get').href === installer, 'Release changed installer');
      requireCondition(get('#release').offsetHeight === height && positions() === layout, 'Release layout shift');
      requireCondition(panel.scrollWidth <= panel.clientWidth+2, 'Release overflow');
      for (const el of panel.querySelectorAll('[lang]')) {
        requireCondition((getComputedStyle(el).display !== 'none') === (el.lang === lang), 'Release language');
      }
      for (const icon of panel.querySelectorAll('svg')) {
        if (icon.clientWidth) requireCondition(getComputedStyle(icon).visibility === 'visible' && icon.getBBox().width > 0, 'Release icon');
      }
    }
    const last = buttons[buttons.length-1];
    last.dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', cancelable:true}));
    requireCondition(buttons[0].getAttribute('aria-pressed') === 'true', 'Release keyboard navigation');
  }
  function checkRoadmap(lang) {
    const section = get('#roadmap');
    const buttons = Array.from(section.querySelectorAll('[data-milestone]'));
    const link = get('.yt-roadmap-link');
    requireCondition(get('.yt-nav a[href="#roadmap"]') && link.href.endsWith(
      '/blob/main/' + (lang === 'ru' ? 'ROADMAP-RU.md' : 'ROADMAP.md')), 'Roadmap links');
    if (!buttons.length) return;
    const installer = get('.yt-get').href;
    const layout = () => [section.offsetHeight, get('.yt-preview').offsetTop,
      ...buttons.map(b => b.offsetLeft)].join();
    const before = layout();
    for (const button of buttons) {
      button.click();
      const tag = button.dataset.milestone;
      const article = document.getElementById(button.getAttribute('aria-controls'));
      const visible = section.querySelectorAll('[data-plan][aria-hidden=false]');
      requireCondition(visible.length === 1 && visible[0] === article && article.dataset.plan === tag,
        'Roadmap selection ' + tag);
      requireCondition(get('[data-milestone][aria-pressed=true]') === button, 'Milestone state');
      for (const el of article.querySelectorAll('[lang]')) {
        requireCondition((getComputedStyle(el).display !== 'none') === (el.lang === lang), 'Roadmap language');
      }
      const sketch = get('[data-sketch]:not([hidden])');
      requireCondition(sketch?.dataset.sketch === tag && sketch.scrollWidth <= sketch.clientWidth + 2,
        'Roadmap preview ' + tag);
      requireCondition(layout() === before && section.scrollWidth <= section.clientWidth + 2,
        'Roadmap layout shift ' + tag);
      requireCondition(get('.yt-get').href === installer, 'Roadmap changed installer');
    }
    buttons[buttons.length-1].dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight', cancelable:true}));
    requireCondition(buttons[0].getAttribute('aria-pressed') === 'true', 'Roadmap keyboard navigation');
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
        requireCondition(get('.yt-main-shot img').getAttribute('src') === 'images/panes-'+lang+'-'+mode+'.png', 'Wrong window');
        click('[data-choice="brew"]');
        requireCondition(!get('[data-panel="brew"]').hidden && get('[data-panel="disk"]').hidden, 'Homebrew');
        requireCondition(page.lang === lang && document.documentElement.lang === lang, 'Language switch');
        for (const selector of ['.yt-intro','h1','.yt-play','.yt-top','.yt-picks','.yt-compat','.yt-brew','.yt-versions','#release']) {
          const el = get(selector);
          requireCondition(el.scrollWidth <= el.clientWidth+2, selector+' overflow');
        }
        checkReleases(lang);
        checkRoadmap(lang);
        click('[data-choice="disk"]');
        requireCondition(get('[data-panel="brew"]').hidden && !get('[data-panel="disk"]').hidden, 'DMG');
        const rect = () => {
          const {x,y,width,height} = get('.yt-shot').getBoundingClientRect();
          return [x,y,width,height].join();
        };
        const frame = rect();
        requireCondition(get('.yt-shot').childElementCount === 1, 'Layered screenshots');
        for (const name of ['git','panes','workspace','history','scripts']) {
          click('[data-show="'+name+'"]');
          requireCondition(get('[data-detail="'+name+'"]').getAttribute('aria-hidden') === 'false', name);
          requireCondition(rect() === frame, 'Moving feature frame');
        }
      }
    }
    styles.remove();
    for (const selector of ['.yt-main-shot img','.yt-shot img']) {
      click(selector);
      requireCondition(!document.querySelector('dialog'), 'Unexpected zoom');
      const screenshot = get(selector);
      requireCondition(getComputedStyle(screenshot).animationName === 'none' &&
        getComputedStyle(screenshot).opacity === '1' && screenshot.getAnimations().length === 0,
        'Screenshot motion or dimming');
    }
    const input = get('input');
    const enter = value => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const press = key => input.dispatchEvent(new KeyboardEvent('keydown',{key,cancelable:true}));
    enter('git');
    requireCondition(get('.yt-suggestion span:last-child').textContent === ' status', 'Suggestion');
    requireCondition(!press('Tab') && input.value === 'git status' && press('Tab'), 'Accept once');
    enter('yatt d');
    press('Escape');
    requireCondition(get('.yt-suggestion').hidden && input.value === 'yatt d', 'Dismiss');
    enter('yatt do');
    press('ArrowRight');
    requireCondition(input.value === 'yatt doctor', 'Complete using Right Arrow');
    enter('yattfetch');
    get('form').requestSubmit();
    requireCondition(get('.yt-output').textContent.includes('RAM'), 'Demo command');
    document.documentElement.dataset.check = 'passed';
  } catch (error) {
    document.documentElement.dataset.check = 'failed';
    document.documentElement.dataset.reason = error.message;
    throw error;
  }
})();
