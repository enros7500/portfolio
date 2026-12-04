// Smoke check for the SEO + open-source-projects changes.
// Usage: node seo-projects-check.cjs <url>
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const url = process.argv[2] || 'http://127.0.0.1:4210/';
const exe = process.env.CHROME_PATH || 'C:\\Users\\Enros\\AppData\\Local\\ms-playwright\\chromium-1255\\chrome-win64\\chrome.exe';
const failures = [];
const check = (c, m) => { if (!c) failures.push(m); };

(async () => {
  // 1) Assets reachable
  for (const asset of ['llms.txt', 'portfolio.json', 'sitemap.xml', 'robots.txt', 'shots/suffice-panel.png', 'shots/savedex-explore.png']) {
    const res = await fetch(url + asset);
    check(res.ok, `asset ${asset} -> HTTP ${res.status}`);
  }

  const browser = await chromium.launch({ executablePath: exe });

  // 2) No-JS crawl: static fallback visible with links
  {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'load' });
    const fallback = await page.evaluate(() => {
      const root = document.querySelector('.static-fallback');
      if (!root) return null;
      const text = root.innerText;
      return {
        h1: root.querySelector('h1')?.textContent.trim(),
        links: [...root.querySelectorAll('a')].map(a => a.getAttribute('href')),
        visible: root.getBoundingClientRect().height > 100,
      };
    });
    check(fallback, 'no-JS: .static-fallback present');
    if (fallback) {
      check(/Enrique Imbernón/.test(fallback.h1 || ''), 'no-JS: h1 name');
      check(fallback.links.includes('https://github.com/enros7500'), 'no-JS: GitHub profile link');
      check(fallback.links.includes('https://github.com/enros7500/savedex'), 'no-JS: savedex repo link');
      check(fallback.links.includes('https://enros7500.github.io/suffice/'), 'no-JS: suffice demo link');
      check(fallback.visible, 'no-JS: fallback rendered with height');
    }
    await ctx.close();
  }

  // 3) JS crawl: app boots, 6 projects, links, contact GitHub
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(url, { waitUntil: 'load' });
    // boot: reduced-motion or skip
    const skip = page.locator('.skip');
    if (await skip.count()) { try { await skip.click({ timeout: 3000 }); } catch {} }
    await page.waitForSelector('#identity-title', { timeout: 10000 });
    await page.evaluate(() => localStorage.clear());

    const counts = await page.evaluate(() => ({
      steps: document.querySelectorAll('#projects .content-step').length,
      titles: [...document.querySelectorAll('#projects h3')].map(h => h.textContent.trim()),
      githubLinks: [...document.querySelectorAll('#projects .project-links a[href*="github.com"]')].map(a => a.getAttribute('href')),
      demoLinks: [...document.querySelectorAll('#projects .project-links a[href*="github.io"]')].map(a => a.getAttribute('href')),
      contactGithub: !!document.querySelector('#contact .contact-actions a[href*="github.com/enros7500"]'),
      heroGithub: !!document.querySelector('#profile .contact-actions a[href*="github.com/enros7500"]'),
      fallbackGone: !document.querySelector('.static-fallback'),
      expTitle: document.querySelector('#experience h3')?.textContent.trim(),
      shots: [...document.querySelectorAll('#projects .oss-shot')].map(img => ({ src: img.getAttribute('src'), lazy: img.loading === 'lazy' })),
      terminal: document.querySelectorAll('#projects .oss-terminal').length,
      metaLinks: document.querySelectorAll('#projects .oss-meta a').length,
      shotMetas: document.querySelectorAll('#projects-3 .oss-meta, #projects-4 .oss-meta').length,
      shotLinks: [...document.querySelectorAll('#projects .oss-shot-link')].map(a => ({ href: a.getAttribute('href'), target: a.getAttribute('target'), hint: !!a.querySelector('.oss-open-hint') })),
      dataDiagramGone: !document.querySelector('#projects .data-diagram'),
      liveDots: document.querySelectorAll('#projects .project-links .live-dot').length,
      captions: document.querySelectorAll('#projects .visual-caption').length,
    }));
    check(counts.fallbackGone, 'JS: Angular replaced static fallback');
    check(counts.steps === 5, `JS: 5 project steps (got ${counts.steps})`);
    check(JSON.stringify(counts.titles) === JSON.stringify(['Angular modernization', 'Multi-repository releases', 'Suffice', 'SaveDex', 'SaveDex Extractor']), `JS: project order (got ${counts.titles.join(', ')})`);
    check(counts.githubLinks.length === 3, `JS: 3 GitHub repo links (got ${counts.githubLinks.length})`);
    check(counts.demoLinks.length === 2, `JS: 2 demo links (got ${counts.demoLinks.length})`);
    check(counts.contactGithub, 'JS: GitHub in contact section');
    check(counts.heroGithub, 'JS: GitHub in hero actions');
    check(counts.shots.length === 2 && counts.shots.every(s => s.src?.startsWith('shots/') && s.lazy), 'JS: 2 lazy screenshots referenced');
    check(counts.terminal === 1, `JS: 1 terminal sketch (got ${counts.terminal})`);
    check(counts.metaLinks === 0, 'JS: sketch tags are not links');
    check(counts.shotMetas === 0, 'JS: no tag row under the screenshots');
    check(counts.shotLinks.length === 2 && counts.shotLinks.every(l => l.href?.includes('github.io') && l.target === '_blank' && l.hint), `JS: 2 clickable screenshots linking to demos (got ${JSON.stringify(counts.shotLinks)})`);
    check(counts.dataDiagramGone, 'JS: removed Performance-at-scale diagram');
    check(counts.liveDots === 2, `JS: 2 live-dot indicators on demo links (got ${counts.liveDots})`);
    check(counts.captions === 2, `JS: conceptual caption only on the 2 professional cards (got ${counts.captions})`);
    console.log(JSON.stringify(counts, null, 2));

    // 4) ES language copy
    await page.click('.language-switch button[lang="es"]');
    await page.waitForTimeout(1000);
    const es = await page.evaluate(() => ({
      demo: document.querySelector('#projects .project-links a[href*="github.io"]')?.textContent.trim(),
      kinds: [...document.querySelectorAll('#projects .project-kind')].map(k => k.textContent.trim()),
    }));
    check(/Demo en vivo/.test(es.demo || ''), 'ES: demo label translated');
    check(es.kinds.some(k => /CÓDIGO ABIERTO|Código abierto/i.test(k)), 'ES: open-source kind translated');

    await page.screenshot({ path: 'projects-4.png', fullPage: false });
    await page.close();
  }

  await browser.close();
  if (failures.length) { console.error('FAILURES:\n- ' + failures.join('\n- ')); process.exit(1); }
  console.log('ALL CHECKS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
