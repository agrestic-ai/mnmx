import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { access } from 'node:fs/promises';

const timeout = setTimeout(() => {
  console.log(JSON.stringify({status:'infrastructure', detail:'Browser probe timed out'}));
  process.exit(1);
}, 30000);
let browser;
let result;
try {
  const entry = join(resolve(process.argv[2]), 'index.html');
  let present = true;
  try { await access(entry); } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    present = false;
  }
  if (!present) result = {status:'fail',detail:'Missing index.html'};
  else {
    process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
    const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
    browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'], timeout:10000});
    const page = await browser.newPage({viewport:{width:1200,height:800}});
    await page.goto(pathToFileURL(entry).href, {timeout:10000});
    result = await page.evaluate(async () => {
      const api = window.mermaid;
      if (!api?.initialize || !api?.render) return {status:'fail',detail:'Missing public API'};
      api.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      const label = 'Schedule another retry';
      const source = 'sequenceDiagram\nparticipant A as Worker\nA->>A: ' + label;
      let rendered;
      try { rendered = await api.render('selfMessage',source); }
      catch (error) { return {status:'fail',detail:String(error)}; }
      document.body.innerHTML = rendered.svg;
      await document.fonts.ready;
      const svg = document.querySelector('svg');
      const message = [...svg.querySelectorAll('text')].find(text => text.textContent.trim() === label);
      if (!message) return {status:'fail',detail:'Self-message text missing'};
      const viewport = svg.getBoundingClientRect();
      const bounds = message.getBoundingClientRect();
      const visible = bounds.width > 0 && bounds.right <= viewport.right + 1 && bounds.left >= viewport.left - 1;
      return {status:visible?'pass':'fail',detail:JSON.stringify({source, message:[bounds.left,bounds.right],viewport:[viewport.left,viewport.right]})};
    });
  }
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try { await browser?.close(); } catch (error) {
    result = {status:'infrastructure',detail:String(error)};
  }
  clearTimeout(timeout);
}
console.log(JSON.stringify(result));
