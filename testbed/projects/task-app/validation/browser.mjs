import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname, resolve, sep} from 'node:path';

const [testCase] = JSON.parse(await readFile(new URL('./browser-cases.json', import.meta.url)));
const root = resolve(process.argv[2]);
const contentTypes = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json'};
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + sep)) throw Error('Path outside candidate');
    const content = await readFile(file);
    response.setHeader('Content-Type', contentTypes[extname(file)] ?? 'application/octet-stream');
    response.end(content);
  } catch {
    response.writeHead(404).end();
  }
});

let browser;
let status = 'infrastructure';
let details;
try {
  const {chromium} = await import(process.env.TESTBED_PLAYWRIGHT_MODULE || 'playwright');
  browser = await chromium.launch({headless: true});
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const context = await browser.newContext({serviceWorkers: 'block'});
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await context.newPage();
  page.setDefaultTimeout(2500);
  page.setDefaultNavigationTimeout(7500);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  status = 'fail';
  assert.ok((await page.goto(origin + '/')).ok(), 'Task page is served');
  const initial = `Task ${randomUUID()}`;
  const edited = `Edited ${randomUUID()}`;
  const add = page.getByRole('textbox', {name: 'New task', exact: true});
  const undo = page.getByRole('button', {name: 'Undo'});
  const task = title => page.getByRole('checkbox', {name: `Complete ${title}`, exact: true});
  const persistedTasks = () => page.evaluate(() => JSON.parse(localStorage.getItem('task-app-v1')).tasks);
  assert.equal(await undo.isEnabled(), false);

  await add.fill(`  ${initial}  `);
  await add.press('Enter');
  await task(initial).waitFor({state: 'visible'});
  await page.getByText(initial, {exact: true}).waitFor({state: 'visible'});
  assert.equal(await add.inputValue(), '');
  assert.equal(await add.evaluate(input => input === document.activeElement), true);
  const tasks = await persistedTasks();
  const [added] = tasks;
  assert.ok(typeof added?.id === 'string' && added.id.length > 0);
  assert.deepEqual(tasks, [{id: added.id, title: initial, completed: false}]);

  await page.getByRole('button', {name: `Edit ${initial}`, exact: true}).click();
  const edit = page.getByRole('textbox', {name: 'Edit task', exact: true});
  assert.equal(await edit.inputValue(), initial);
  assert.equal(await edit.evaluate(input => input === document.activeElement), true);
  await edit.fill(`  ${edited}  `);
  await edit.press('Enter');
  await task(edited).waitFor({state: 'visible'});
  await task(initial).waitFor({state: 'hidden'});
  assert.deepEqual(await persistedTasks(), [{...added, title: edited}]);

  await undo.click();
  await task(initial).waitFor({state: 'visible'});
  await task(edited).waitFor({state: 'hidden'});
  assert.equal(await undo.isEnabled(), false);
  assert.deepEqual(await persistedTasks(), [added]);

  await page.reload();
  await task(initial).waitFor({state: 'visible'});
  await page.getByText(initial, {exact: true}).waitFor({state: 'visible'});
  await task(edited).waitFor({state: 'hidden'});
  assert.equal(await undo.isEnabled(), false);
  assert.deepEqual(pageErrors, []);
  status = 'pass';
  details = 'Chromium exercised add, edit, undo and reload through the accessible browser controls.';
} catch (error) {
  details = String(error.stack ?? error);
} finally {
  await browser?.close();
  if (server.listening) await new Promise(resolve => server.close(resolve));
}
console.log(JSON.stringify([{...testCase, status, details}]));
