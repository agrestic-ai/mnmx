// Bundled verbatim into each standalone reviewer probe. Inputs are data.
import {readFile, realpath} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';

export async function measureLabels(target, spec) {
  const root = await realpath(target);
  // The archived reviewer environment has its own pinned Chromium installation.
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/tmp/agrestic-deep-browsers';
  const playwright = process.env.TESTBED_PLAYWRIGHT_MODULE ??
    '/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs';
  const {chromium} = await import(playwright);
  const browser = await chromium.launch({args: ['--no-zygote'], timeout: 10000});
  try {
    const context = await browser.newContext({viewport: {width: 1700, height: 1000}, serviceWorkers: 'block'});
    const origin = 'http://mermaid.test';
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      try {
        const path = await realpath(resolve(root, '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
        if (!path.startsWith(root + sep)) return route.abort();
        const types = {'.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html', '.css':'text/css', '.svg':'image/svg+xml'};
        return await route.fulfill({body: await readFile(path), contentType: types[extname(path)] ?? 'application/octet-stream'});
      } catch { return route.fulfill({status: 404}); }
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    async function observe(sample) {
      await page.goto(origin);
      const region = await page.evaluate(async ({diagram, label, labels}) => {
        window.mermaid.initialize({startOnLoad:false, securityLevel:'strict', htmlLabels:false});
        const {svg} = await window.mermaid.render('measurement', diagram);
        const parsed = new DOMParser().parseFromString(svg, 'image/svg+xml');
        if (parsed.documentElement.localName !== 'svg') throw Error('Could not mount SVG');
        document.body.replaceChildren(document.importNode(parsed.documentElement, true));
        await document.fonts.ready;
        if (labels) {
          const diagram = document.querySelector('svg');
          const walker = document.createTreeWalker(diagram, NodeFilter.SHOW_TEXT);
          const characters = [];
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.parentElement.closest('text,foreignObject') || node.parentElement.closest('defs,style')) continue;
            let offset = 0;
            for (const ch of node.data) {
              const range = document.createRange();
              range.setStart(node,offset);
              range.setEnd(node,offset += ch.length);
              if (!ch.trim()) continue;
              const {left,top,right,bottom,width,height} = range.getBoundingClientRect();
              if (width && height) characters.push({ch,left,top,right,bottom});
            }
          }
          const text = characters.map(g=>g.ch).join('');
          const runs = labels.map(label=>{
            const token = label.replace(/\s/g,'');
            const index = text.indexOf(token);
            if (index < 0 || text.lastIndexOf(token) !== index) throw Error('Cannot uniquely locate glyphs for '+label);
            const start = Array.from(text.slice(0,index)).length;
            return characters.slice(start,start + Array.from(token).length);
          });
          const intersections = runs[0].flatMap(a=>runs[1].filter(b=>
            Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
          ).map(b=>[a,b]));
          return {separated:intersections.length===0,firstIntersection:intersections[0]??null};
        }
        const matches = [...document.querySelectorAll('svg text,svg foreignObject')].filter(el => el.textContent.trim() === label);
        if (matches.length !== 1) throw Error('Could not isolate one complete label for a paint comparison');
        const el = matches[0];
        el.scrollIntoView({block:'center', inline:'center'});
        const b = el.getBoundingClientRect();
        const x = Math.max(0, Math.floor(b.left)), y = Math.max(0, Math.floor(b.top));
        const width = Math.min(innerWidth, Math.ceil(b.right)) - x, height = Math.min(innerHeight, Math.ceil(b.bottom)) - y;
        if (width <= 0 || height <= 0) throw Error('No measurable on-screen region');
        // Change only text paint, leaving the box and its background in place.
        for (const node of [el, ...el.querySelectorAll('*')]) node.setAttribute('data-review-text', '');
        return {x, y, width, height};
      }, sample);
      if (sample.labels) return region;
      const before = await page.screenshot({clip:region, animations:'disabled'});
      await page.addStyleTag({content:'[data-review-text]{fill:transparent!important;stroke:transparent!important;color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}'});
      const after = await page.screenshot({clip:region, animations:'disabled'});
      return {label:sample.label, painted:!before.equals(after), region};
    }
    const control = await observe(spec.control);
    const criterion = spec.control.labels ? 'separated' : 'painted';
    if (!control[criterion]) return {status:'infrastructure', detail:JSON.stringify({control})};
    const sample = await observe(spec.sample);
    return {status:sample[criterion] ? 'pass' : 'fail', detail:JSON.stringify({control, sample})};
  } finally { await browser.close(); }
}
