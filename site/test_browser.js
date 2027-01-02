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
    const input = get('.yt-prompt input');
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
    const execute = cmd => { enter(cmd); get('.yt-prompt').requestSubmit(); };
    const height = get('.yt-window').offsetHeight;
    enter('doc');
    press('Tab');
    requireCondition(input.value === 'docker ps', 'Lens completion');
    for (const lang of ['en','ru']) {
      if (page.lang !== lang) click('[data-lang]');
      click('[data-example="docker ps"]');
      const commands = Array.from(get('.yt-samples').options, option => option.value).filter(Boolean);
      requireCondition(commands.length >= 9, 'Lens examples');
      for (const cmd of commands) {
        execute(cmd);
        requireCondition(get('.lens-list [data-lens-index]'), 'Lens result '+cmd);
        requireCondition(get('.yt-window').offsetHeight === height, 'Demo layout shift '+cmd);
        requireCondition(get('.yt-terminal').scrollWidth <= get('.yt-terminal').clientWidth+1, 'Demo overflow '+cmd);
      }
      click('[data-theme]');
    }
    execute('docker ps');
    const filter = get('.lens-filter');
    const search = get('.lens-query');
    requireCondition(filter.offsetHeight === search.offsetHeight &&
      parseFloat(getComputedStyle(filter).paddingRight) >= 20, 'Lens field alignment and arrow spacing');
    for (const control of [filter,search]) {
      control.focus({preventScroll:true});
      const style = getComputedStyle(control);
      requireCondition(document.activeElement === control && style.outlineStyle === 'none' &&
        style.boxShadow === 'none', 'Lens must keep focus inside the field');
    }
    click('.lens-table th button');
    requireCondition(get('.lens-table td').textContent === 'api', 'Docker sort');
    search.value = 'redis';
    search.dispatchEvent(new Event('input'));
    requireCondition(page.querySelectorAll('.lens-table tbody tr').length === 1, 'Lens filter');
    click('.lens-zoom');
    requireCondition(get('.yt-expanded .lens'), 'Expand Lens');
    click('.lens-text');
    requireCondition(get('.lens-source-row.picked').textContent.includes('redis'), 'Expanded source');
    click('.lens-zoom');
    click('.lens-jump');
    requireCondition(get('.yt-highlight').textContent.includes('redis'), 'Source mapping');
    click('.yt-reopen');
    requireCondition(get('.lens-query').value === 'redis', 'Keep Lens state');
    click('.lens-settings');
    click('[data-pref="autoLens"]');
    click('[data-pref="autoPeek"]');
    click('[data-pref="sections"]');
    execute('cat app.json');
    requireCondition(get('.yt-sections .yt-source') && !get('.lens'), 'Manual Lens');
    click('.yt-reopen');
    requireCondition(get('.lens-tree'), 'JSON tree');
    execute('npm run build');
    requireCondition(get('.yt-peek').hidden, 'Manual Peek');
    click('.yt-open-peek');
    click('[data-folder="docs"]');
    requireCondition(!get('.yt-peek').hidden && get('.yt-last').textContent === 'ls', 'Background task');
    click('.yt-origin');
    requireCondition(get('.yt-last').textContent === 'npm run build', 'Return to task');
    click('.yt-stop');
    requireCondition(get('.yt-stop').hidden, 'Stop Peek');
    click('.yt-restart');
    requireCondition(!get('.yt-stop').hidden, 'Restart Peek');
    click('.yt-compact');
    requireCondition(get('.yt-mini'), 'Compact Peek');
    click('.yt-close');
    click('.yt-config');
    click('[data-pref="autoPeek"]');
    // The Pages check dumps the DOM immediately. Advance only the sample clock.
    const interval = window.setInterval;
    let tick, now = 0;
    try {
      Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
      window.setInterval = fn => { tick=fn; return 0; };
      execute('npm run build');
      requireCondition(!get('.yt-peek').hidden && !get('.yt-mini'), 'New task in Peek');
      now += 7000;
      tick();
      requireCondition(get('.yt-progress').textContent === '50%', 'Build progress');
      now += 7000;
      tick();
      requireCondition(get('.yt-done.yt-mini') && get('.yt-stop').hidden, 'Collapse on success');
      execute('npm test');
      click('.yt-compact');
      now += 6000;
      tick();
      requireCondition(get('.yt-failed') && !get('.yt-mini') && get('.yt-current').textContent.includes('503'),
        'Expand on failure');
      click('.yt-close');
    } finally {
      delete performance.now;
      window.setInterval = interval;
    }
    execute('echo <img src=x>');
    requireCondition(!get('.yt-output img') && get('.yt-output').textContent === '<img src=x>', 'Literal echo');
    execute('clear');
    requireCondition(get('.yt-block').hidden, 'Clear demo');
    document.documentElement.dataset.check = 'passed';
  } catch (error) {
    document.documentElement.dataset.check = 'failed';
    document.documentElement.dataset.reason = error.message;
    throw error;
  }
})();
