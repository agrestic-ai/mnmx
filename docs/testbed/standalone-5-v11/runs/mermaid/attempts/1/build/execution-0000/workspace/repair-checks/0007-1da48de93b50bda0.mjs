import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, sep, extname} from 'node:path';

const root = resolve(process.argv[2]);
const server = createServer(async (req, res) => {
  try {
    const file = resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
    if (!file.startsWith(root + sep)) return res.writeHead(403).end();
    const bytes = await readFile(file);
    const types = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css'};
    res.writeHead(200, {'Content-Type': types[extname(file)] || 'application/octet-stream'}).end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
let browser;
let result;
const report = (status, detail) => ({status, detail});
let timer;
const deadline = new Promise((_, reject) => {
  timer = setTimeout(() => reject(new Error('Public API evaluation timed out')), 10000);
});
deadline.catch(() => {});
try {
  await new Promise((done, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', done);
  });
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers';
  const {chromium} = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs');
  browser = await chromium.launch({timeout: 9000, args:['--no-sandbox','--single-process','--no-zygote']});
  const page = await browser.newPage();
  const response = await page.goto('http://127.0.0.1:' + server.address().port + '/index.html', {timeout: 6000});
  if (!response?.ok()) {
    result = report('fail', 'Public index.html did not load');
  } else {
    result = await Promise.race([deadline, page.evaluate(async () => {
      const mermaid = window.mermaid;
      if (typeof mermaid?.initialize !== 'function' || typeof mermaid?.render !== 'function') {
        return {status:'fail', detail:'Missing public Mermaid API'};
      }
      const evidence = [];
      mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false});
      for (const [index, label] of ['Short😀End', 'abcdefghijklmnopqrstu😀End'].entries()) {
          const source = 'flowchart LR\nA[' + label + '] --> B[Done]';
          let rendered;
          try {
            rendered = await mermaid.render('unicodeCase' + index, source);
          } catch (error) {
            return {status:'fail', detail:'Public rendering rejected ' + source + ': ' + String(error)};
          }
          const svg = rendered?.svg;
          if (typeof svg !== 'string') return {status:'fail', detail:'Missing SVG for ' + source};
          const host = document.createElement('div');
          host.innerHTML = new TextDecoder().decode(new TextEncoder().encode(svg));
          document.body.append(host);
          const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
          let node;
          const fragments = [];
          while ((node = walker.nextNode())) {
            if (node.parentElement.closest('text, foreignObject') &&
                !node.parentElement.closest('style, script, defs, title, desc')) fragments.push(node.data);
          }
          const joined = fragments.join('').replace(/\s/g, '');
          evidence.push({source, fragments, preserved: joined.includes(label) && joined.includes('Done')});
          host.remove();
      }
      return {status:evidence.every(item => item.preserved) ? 'pass' : 'fail', detail:JSON.stringify(evidence)};
    })]);
  }
} catch (error) {
  result = report('infrastructure', String(error));
} finally {
  try {
    await browser?.close();
  } finally {
    await new Promise(done => server.close(done));
    clearTimeout(timer);
  }
}
console.log(JSON.stringify(result));
