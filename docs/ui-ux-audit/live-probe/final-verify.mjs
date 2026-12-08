import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'http://localhost:3000';
const OUT_DIR = path.resolve('docs/ui-ux-audit/live-probe');
const OUT_JSON = path.join(OUT_DIR, process.env.PROBE_OUT || 'final-verify.json');
const axeSource = fs.readFileSync(path.resolve('node_modules/axe-core/axe.min.js'), 'utf8');
const viewports = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 812 },
};

const targets = [
  ['/', 'home', 'public', ['desktop', 'mobile']],
  ['/services', 'services', 'public', ['desktop']],
  ['/tracking', 'tracking', 'public', ['desktop', 'mobile']],
  ['/auth/signin', 'signin', 'public', ['desktop', 'mobile']],
  ['/auth/simple-login', 'simple-login', 'public', ['desktop']],
  ['/dashboard', 'dashboard', 'dashboard', ['desktop']],
  ['/dashboard/shipments', 'shipments', 'dashboard', ['desktop']],
  ['/dashboard/invoices', 'invoices', 'dashboard', ['desktop']],
  ['/dashboard/customers', 'customers', 'dashboard', ['desktop']],
  ['/dashboard/documents', 'documents', 'dashboard', ['desktop']],
  ['/dashboard/tracking', 'dashboard-tracking', 'dashboard', ['desktop']],
  ['/dashboard/mcp', 'mcp', 'dashboard', ['desktop']],
  ['/dashboard/finance', 'finance', 'dashboard', ['desktop']],
  ['/dashboard/finance/reports', 'finance-reports', 'dashboard', ['desktop']],
  ['/dashboard/finance/transfers', 'finance-transfers', 'dashboard', ['desktop']],
  ['/dashboard/finance/office-expenses', 'finance-office-expenses', 'dashboard', ['desktop']],
  ['/dashboard/finance/companies', 'finance-companies', 'dashboard', ['desktop']],
  ['/dashboard/finance/banking', 'finance-banking', 'dashboard', ['desktop']],
];
const requestedTargets = (process.env.PROBE_TARGETS || '')
  .split(',')
  .map((name) => name.trim())
  .filter(Boolean);
const selectedTargets = requestedTargets.length
  ? targets.filter(([, name]) => requestedTargets.includes(name))
  : targets;
if (selectedTargets.length === 0) {
  throw new Error(`No probe targets matched: ${requestedTargets.join(', ')}`);
}

function metricsInPage() {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false;
    // Check ancestors too: opacity/visibility on a wrapper hides descendants.
    for (let node = el; node && node !== document.documentElement; node = node.parentElement) {
      const s = getComputedStyle(node);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
    }
    return true;
  };
  const txt = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  const describe = (el) => {
    const id = el.id ? `#${el.id}` : '';
    const cls = typeof el.className === 'string' && el.className ? '.' + el.className.split(/\s+/).slice(0, 2).join('.') : '';
    return `${el.tagName.toLowerCase()}${id}${cls}`;
  };
  const main = document.querySelector('main') || document.body;
  const overflow = document.documentElement.scrollWidth - window.innerWidth;
  const offenders = [];
  if (overflow > 1) {
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > window.innerWidth + 2 && r.width < window.innerWidth * 3) {
        offenders.push({ el: describe(el), right: Math.round(r.right), width: Math.round(r.width), text: txt(el).slice(0, 60) });
      }
    }
  }
  const unlabeled = [];
  for (const el of document.querySelectorAll('input, select, textarea')) {
    if (!visible(el)) continue;
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (['hidden', 'submit', 'button', 'image', 'reset'].includes(type)) continue;
    const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label');
    if (!labelled) unlabeled.push({ el: describe(el), type, placeholder: el.getAttribute('placeholder') || '' });
  }
  const unnamed = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"], [role="link"]')) {
    if (!visible(el)) continue;
    const name = (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || txt(el) || (el.querySelector('img[alt]')?.getAttribute('alt')) || '').trim();
    if (!name) unnamed.push({ el: describe(el), html: el.outerHTML.slice(0, 140) });
  }
  const interactive = [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])')].filter(visible);
  const small = [];
  for (const el of interactive) {
    // A checkbox wrapped in a label is clicked through the label: measure the effective target.
    const box = el.matches('input') && el.closest('label') ? el.closest('label') : el;
    const r = box.getBoundingClientRect();
    if (r.width >= 24 && r.height >= 24) continue;
    // WCAG 2.5.8 inline exception: links inside a sentence are exempt.
    const cs = getComputedStyle(el);
    if (el.matches('a[href]') && cs.display === 'inline' && txt(el)) continue;
    small.push({ el: describe(el), w: Math.round(r.width), h: Math.round(r.height), text: txt(el).slice(0, 40) });
  }
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(visible).map((h) => ({ level: Number(h.tagName[1]), text: txt(h).slice(0, 80) }));
  const skips = [];
  let prev = 0;
  for (const h of headings) {
    if (prev && h.level > prev + 1) skips.push(`${prev}->${h.level}: ${h.text}`);
    prev = h.level;
  }
  const text = txt(main);
  return {
    title: document.title,
    h1: headings.filter((h) => h.level === 1).map((h) => h.text),
    headingSkips: skips,
    headings: headings.slice(0, 30),
    mainTextLength: text.length,
    mainTextExcerpt: text.slice(0, 500),
    errorStateText: (text.match(/(couldn.?t load|failed to load|something went wrong|unable to load|error loading)/i) || [])[0] || null,
    overflow,
    overflowOffenders: offenders.slice(0, 10),
    unlabeledInputs: unlabeled.slice(0, 20),
    unnamedControls: unnamed.slice(0, 12),
    smallTargetsUnder24Count: small.length,
    smallTargetsUnder24: small.slice(0, 30),
    tables: document.querySelectorAll('table').length,
    tableRows: document.querySelectorAll('tbody tr').length,
  };
}

async function runAxe(page) {
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    const r = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
    });
    return r.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.length,
      targets: v.nodes.slice(0, 40).map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary || '').split('\n').slice(0, 4).join(' | ') })),
    }));
  });
}

const results = [];
const write = () => fs.writeFileSync(OUT_JSON, JSON.stringify(results, null, 2));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
let storageState;
try {
  const authCtx = await browser.newContext({ viewport: viewports.desktop });
  const authPage = await authCtx.newPage();
  await authPage.goto(BASE + '/auth/signin', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await authPage.waitForTimeout(2000);
  await authPage.evaluate(async () => {
    const csrf = await (await fetch('/api/auth/csrf')).json();
    await fetch('/api/auth/callback/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ csrfToken: csrf.csrfToken, loginCode: 'C24FBSUX', callbackUrl: '/dashboard', json: 'true' }),
    }).catch(() => {});
  });
  storageState = await authCtx.storageState();
  await authCtx.close();
} catch (e) {
  console.log('AUTH ERROR', String(e).slice(0, 300));
}

const started = Date.now();
for (const [route, name, scope, viewportNames] of selectedTargets) {
  for (const vp of viewportNames) {
    const ctx = await browser.newContext({ viewport: viewports[vp], locale: 'en-US', storageState });
    const page = await ctx.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failures = [];
    const onConsole = (m) => { if (m.type() === 'error') consoleErrors.push(m.text().replace(/\n/g, ' ').slice(0, 500)); };
    const onPageError = (e) => pageErrors.push(String(e).slice(0, 400));
    const onFailed = (r) => { if (r.url().includes('localhost')) failures.push(`${r.method()} ${r.url().slice(0, 150)} :: ${r.failure()?.errorText}`); };
    const onResponse = (r) => { if (r.url().includes('localhost') && r.status() >= 400) failures.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 150)}`); };
    page.on('console', onConsole);
    page.on('pageerror', onPageError);
    page.on('requestfailed', onFailed);
    page.on('response', onResponse);
    let navError = null;
    let metrics = null;
    let axe = null;
    try {
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 120000 });
      await page.waitForTimeout(2200);
      for (let i = 0; i < 8; i++) {
        const busy = await page.evaluate(() => document.querySelectorAll('.animate-pulse, [data-skeleton], [aria-busy="true"], .MuiSkeleton-root').length);
        if (busy === 0) break;
        await page.waitForTimeout(1000);
      }
      // Let page content mount (dashboard pages render their h1 after data loads).
      // Playwright's 'visible' ignores opacity, so wait for an effectively visible h1
      // (own and ancestor opacity/visibility) to avoid measuring mid-entrance-animation.
      await page.waitForFunction(() => {
        const h1 = document.querySelector('h1');
        if (!h1) return false;
        const r = h1.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) return false;
        for (let node = h1; node && node !== document.documentElement; node = node.parentElement) {
          const s = getComputedStyle(node);
          if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
        }
        return true;
      }, null, { timeout: 15000 }).catch(() => {});
      // Let entrance animations finish so contrast/visibility checks see the final state.
      for (let i = 0; i < 15; i++) {
        const running = await page.evaluate(() =>
          document.getAnimations().filter((a) => {
            if (a.playState !== 'running') return false;
            const timing = a.effect && typeof a.effect.getTiming === 'function' ? a.effect.getTiming() : null;
            return !timing || timing.iterations !== Infinity;
          }).length,
        );
        if (running === 0) break;
        await page.waitForTimeout(400);
      }
      metrics = await page.evaluate(metricsInPage);
      axe = await runAxe(page);
    } catch (e) {
      navError = String(e).slice(0, 400);
    }
    page.off('console', onConsole);
    page.off('pageerror', onPageError);
    page.off('requestfailed', onFailed);
    page.off('response', onResponse);
    results.push({
      route,
      name,
      scope,
      viewport: vp,
      finalUrl: page.url().replace(BASE, ''),
      navError,
      metrics,
      axe,
      consoleErrors: [...new Set(consoleErrors)].slice(0, 12),
      pageErrors: [...new Set(pageErrors)].slice(0, 8),
      localFailures: [...new Set(failures)].slice(0, 12),
    });
    write();
    const summary = `[${results.length}] ${route} @ ${vp} -> ${page.url().replace(BASE, '')} h1=${metrics?.h1?.length ?? '?'} axe=${axe?.length ?? '?'} small=${metrics?.smallTargetsUnder24Count ?? '?'} overflow=${metrics?.overflow ?? '?'} console=${new Set(consoleErrors).size}`;
    console.log(summary);
    await ctx.close();
  }
}
await browser.close();
console.log(`DONE ${results.length} probes in ${Math.round((Date.now() - started) / 1000)}s -> ${OUT_JSON}`);
