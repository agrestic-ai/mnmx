import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
const target = resolve(process.argv[2])
const server = createServer(async (req,res) => {
  const file = resolve(target, '.' + new URL(req.url,'http://localhost').pathname.replace(/^\/$/,'/index.html'))
  if (!file.startsWith(target + '/')) { res.writeHead(403).end(); return }
  try {
    const data = await readFile(file)
    res.writeHead(200, {'Content-Type': ({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'})[extname(file)] || 'application/octet-stream'}).end(data)
  } catch { res.writeHead(404).end() }
})
let browser
let result

try {
  process.env.PLAYWRIGHT_BROWSERS_PATH = '/tmp/agrestic-deep-browsers'
  const { chromium } = await import('/Users/kyle/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs')
  await new Promise((done,fail) => { server.once('error',fail); server.listen(0,'127.0.0.1',done) })
  browser = await chromium.launch({args:['--no-sandbox','--single-process','--no-zygote'], timeout:8000})
  const page = await browser.newPage({viewport:{width:1800,height:1000}})
  const response = await page.goto('http://127.0.0.1:'+server.address().port+'/',{timeout:8000})
  result = response.status() !== 200 ? {status:'fail',detail:'Root index.html returned HTTP '+response.status()} : await page.evaluate(async (mode) => {
    if (!window.mermaid?.initialize || !window.mermaid?.render) return {status:'fail',detail:'Mermaid public API is missing'}
    window.mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false})
    const pass = detail => ({status:'pass',detail})
    const fail = detail => ({status:'fail',detail})
    async function run(id, source) {
      let timer
      let rendered
      try {
        rendered = await Promise.race([
          window.mermaid.render(id, source),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('render did not settle within 5 seconds')), 5000)
          })
        ])
      } catch (error) {
        return {error:String(error)}
      } finally {
        clearTimeout(timer)
      }
      const host = document.createElement('div')
      document.body.append(host)
      host.innerHTML = rendered?.svg ?? ''
      const svg = host.querySelector('svg')
      if (!svg) return {error:'No SVG'}
      return {svg, labels:[...svg.querySelectorAll('text')]}
    }
    const normalized = value => value.replace(/\s/g,'')
    function find(diagram, label) {
      return diagram.labels.find(t => normalized(t.textContent) === normalized(label))
    }
    function inBounds(svg, label) {
      const b = label.getBoundingClientRect()
      const v = svg.getBoundingClientRect()
      return b.width > 0 && b.height > 0 &&
        b.left >= v.left - 1 && b.right <= v.right + 1 &&
        b.top >= v.top - 1 && b.bottom <= v.bottom + 1
    }
    const malformedRuns = label => {
      const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT)
      let count = 0
      while (walker.nextNode()) {
        if (!walker.currentNode.data.isWellFormed()) count++
      }
      return count
    }
    const source = mode === 'note'
      ? label => 'sequenceDiagram\nparticipant A\nNote right of A: '+label+'\nA->>A: Done'
      : label => 'flowchart LR\nA["'+label+'"] --> B[Done]'
    const baseline = mode === 'note' ? 'Visible' : 'X😀Y'
    const control = await run('control', source(baseline))
    if (control.error) return fail('Control render failed: '+control.error)
    const controlLabel = find(control, baseline)
    if (!controlLabel || !inBounds(control.svg, controlLabel) ||
        malformedRuns(controlLabel) || !find(control, 'Done')) {
      return fail('Control labels are missing, malformed, or clipped')
    }
    control.svg.parentNode.remove()
    const label = mode === 'note' ? 'W'.repeat(80) : 'X'+'😀'.repeat(28)+'Y'
    const test = await run('test', source(label))
    if (test.error) return fail('Test render failed: '+test.error)
    const rendered = find(test, label)
    if (!rendered || !find(test,'Done')) return fail('Expected labels missing from test SVG')
    if (mode === 'note') {
      const b = rendered.getBoundingClientRect()
      const v = test.svg.getBoundingClientRect()
      const detail = '80-character note, right clearance '+(v.right-b.right).toFixed(1)+' CSS px'
      return inBounds(test.svg, rendered) ? pass(detail) : fail(detail)
    }
    const count = malformedRuns(rendered)
    const detail = 'Wrapped 30-code-point label has '+count+' SVG text runs with unpaired surrogates'
    return count ? fail(detail) : pass(detail)
  }, 'unicode')
} catch (error) { result = {status:'infrastructure',detail:String(error)} }
finally {
  if (browser) await browser.close()
  server.closeAllConnections()
  if (server.listening) await new Promise(done => server.close(done))
}
console.log(JSON.stringify(result))
