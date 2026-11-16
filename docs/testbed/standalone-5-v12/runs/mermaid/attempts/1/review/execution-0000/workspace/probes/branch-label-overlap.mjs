import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
const root = resolve(process.argv[2]);
let server, browser;
let timer;
let result;
try {
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
      if (!path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
      const data = await readFile(path);
      res.setHeader('Content-Type', path.endsWith('.html') ? 'text/html' : /\.m?js$/.test(path) ? 'text/javascript' : 'application/octet-stream');
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((ok, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', ok); });
  browser = await chromium.launch({timeout:9000,args:['--no-sandbox','--single-process','--no-zygote']});
  const page = await browser.newPage({viewport:{width:1600,height:900}});
  const response = await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', {timeout:8000});
  const measured = response.ok() ? await Promise.race([page.evaluate(async () => {
    if (!window.mermaid?.render || !window.mermaid?.initialize) return {error:'Missing public API'};
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
    const observations = [];
    for (const [index, labels] of [['Yes','No'],['Approved by the regional review committee','Rejected by the regional review committee']].entries()) {
      const source = 'flowchart TB\nA{Review} -->|' + labels[0] + '| B[Send]\nA -->|' + labels[1] + '| C[Return]\nB --> D[Archive]\nC --> D';
      let output;
      try { output = await window.mermaid.render('branch' + index,source); }
      catch (error) { return {error:String(error),source}; }
      const host = document.createElement('div');
      host.innerHTML = output.svg;
      document.body.replaceChildren(host);
      const nodes = Array.from(host.querySelectorAll('text, foreignObject'));
      const normalize = value => value.replace(/\s+/g,' ').trim();
      const bounds = labels.map(label => {
        const element = nodes.find(node => normalize(node.textContent) === label);
        if (!element) return null;
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const rectangles = [];
        while (walker.nextNode()) {
          if (!walker.currentNode.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(walker.currentNode);
          for (const r of range.getClientRects()) {
            if (r.width && r.height) rectangles.push([r.left,r.top,r.right,r.bottom]);
          }
        }
        return rectangles;
      });
      const overlap = bounds[0]?.some(a => bounds[1]?.some(b =>
        Math.min(a[2],b[2])-Math.max(a[0],b[0]) > 2 &&
        Math.min(a[3],b[3])-Math.max(a[1],b[1]) > 2));
      observations.push({labels,bounds,overlap,visible:bounds.every(b=>b?.length)});
    }
    return {observations};
  }), new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Public API evaluation timed out after 10 seconds')), 10000);
  })]) : {error:'index.html HTTP '+response.status()};
  const [control, branch] = measured.observations ?? [];
  result = {status:control?.visible && !control.overlap && branch?.visible && !branch.overlap ? 'pass':'fail',detail:JSON.stringify(measured)};
} catch (error) {
  result = {status:'infrastructure',detail:String(error)};
} finally {
  try { await browser?.close(); }
  finally { if (server?.listening) await new Promise(ok => server.close(ok)); }
  clearTimeout(timer);
}
console.log(JSON.stringify(result));
