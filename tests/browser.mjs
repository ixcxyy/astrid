// Run the actual unpacked extension in a clean browser profile. No requests reach ChatGPT.
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const fixture = await readFile(new URL('fixture.html',import.meta.url),'utf8');
const ext = resolve(process.env.ASTRID_EXTENSION || 'extension');
const executablePath = process.env.ASTRID_BROWSER || chromium.executablePath();
const screenshots = process.argv.includes('--screenshots');
const context = await chromium.launchPersistentContext('', {
  executablePath, headless: true, viewport:{width:1440,height:940}, colorScheme:'light',
  args:['--disable-lcd-text','--disable-extensions-except=' + ext,'--load-extension=' + ext],
});
context.setDefaultTimeout(4500);
const page = context.pages()[0];
const errors = [];
page.on('pageerror', err => errors.push(err.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
await context.route('https://chatgpt.com/**',r => r.fulfill({contentType:'text/html',body:fixture}));
const loc = css => page.locator(css);
const side = loc('#astrid-root');
const btn = name => side.getByRole('button',{name,exact:true});
const chat = title => side.getByRole('link',{name:title,exact:true});
const click = name => btn(name).click();
const rightClick = el => el.click({button:'right'});
const menu = name => side.locator('dialog').getByRole('button',{name,exact:true}).click();
const until = (fn,arg) => page.waitForFunction(fn,arg);
const waitLayout = value => until(v => (document.documentElement.dataset.astridLayout || '') === v,value);
const cdp = await context.newCDPSession(page);
const worlds = new Map();
cdp.on('Runtime.executionContextCreated',({context}) => worlds.set(context.id,context.name));
cdp.on('Runtime.executionContextDestroyed',({executionContextId}) => worlds.delete(executionContextId));
cdp.on('Runtime.executionContextsCleared',() => worlds.clear());
await cdp.send('Runtime.enable');

// The shipped sidebar uses a closed shadow root. Expose it to the test driver on the
// synthetic page only. This avoids shipping a development switch in the extension.
async function inspectSidebar() {
  await side.waitFor({state:'attached'});
  const {root} = await cdp.send('DOM.getDocument',{depth:1});
  const {nodeId} = await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#astrid-root'});
  const {node} = await cdp.send('DOM.describeNode',{nodeId,depth:1,pierce:true});
  for (const [executionContextId,name] of worlds) {
    if (name && !name.toLowerCase().includes('playwright')) continue;
    const {object} = await cdp.send('DOM.resolveNode',{backendNodeId:node.shadowRoots[0].backendNodeId,executionContextId});
    await cdp.send('Runtime.callFunctionOn',{
      objectId:object.objectId,
      functionDeclaration:'function(){Object.defineProperty(this.host,"shadowRoot",{value:this})}'
    });
  }
}
async function shot(name) {
  if (!screenshots) return;
  await page.mouse.move(900,910);
  await page.waitForTimeout(300);
  await page.screenshot({path:'docs/' + name + '.png',animations:'disabled'});
}
async function centered(expectedWidth) {
  const box = await loc('main').boundingBox();
  for (const selector of ['article .mx-auto','form[data-type]']) {
    const rect = await loc(selector).first().boundingBox();
    assert.ok(Math.abs(rect.x + rect.width/2 - box.x - box.width/2) < 1, selector + ' centered in main');
    if (expectedWidth) assert.equal(rect.width,expectedWidth);
  }
}
async function run() {
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id = new URL(worker.url()).hostname;
  console.log('Testing',context.browser()?.version(),executablePath);
  await page.goto('https://chatgpt.com/c/11111111-1111-4111-8111-111111111101');
  await inspectSidebar();
  await waitLayout('full');
  await centered(780);
  assert.equal((await loc('main').boundingBox()).x,290);
  assert.equal(await side.locator('.chat-link').count(),12);
  await rightClick(chat('Meine Leseliste'));
  await menu('Als Favorit · lokal');
  await side.locator('.star').waitFor();
  await rightClick(chat('Wochenplanung'));
  await menu('Anpinnen · lokal');
  await side.locator('.pin').waitFor();
  await rightClick(btn('Studio Nord'));
  await menu('Darstellung · lokal');
  await click('Rakete');
  await click('Speichern');
  await rightClick(btn('Masterarbeit'));
  await menu('Darstellung · lokal');
  await click('Studium');
  await click('Türkis');
  await click('Speichern');
  await click('Studio Nord');
  await chat('Neue Bildsprache').waitFor();
  await shot('full-experience');
  console.log('Full Experience, project tree and context menus OK');

  const popup = await context.newPage();
  popup.on('pageerror',err => errors.push(err.message));
  await popup.goto('chrome-extension://' + id + '/popup/index.html');
  await popup.getByText('Sidebar Only',{exact:true}).click();
  await page.bringToFront();
  await waitLayout('sidebar');
  await centered(740);
  assert.equal(await popup.locator('[name=chatWidth]').isDisabled(),true);
  await page.emulateMedia({colorScheme:'dark'});
  await side.locator('[data-theme=dark]').waitFor({state:'attached'});
  await shot('sidebar-only');
  await page.emulateMedia({colorScheme:'light'});
  await click('Einstellungen');
  await side.getByText('Full Experience',{exact:true}).click();
  await waitLayout('full');
  await shot('einstellungen');
  await side.locator('input[name=chatWidth]').press('ArrowRight');
  await centered(781);
  await side.locator('input[name=fontSize]').press('ArrowRight');
  assert.equal(await loc('.markdown').evaluate(node => getComputedStyle(node).fontSize),'17px');
  await side.locator('input[name=sidebarWidth]').press('ArrowRight');
  await side.locator('.as-swatch[title=Petrol]').click();
  await side.locator('input[name=animations]').click();
  await side.locator('input[name=compact]').click();
  await side.locator('input[name=focus]').click();
  await click('Einstellungen schließen');
  await centered(781);
  assert.equal((await loc('main').boundingBox()).x,0);
  await click('Fokusmodus beenden');
  await page.reload();
  await inspectSidebar();
  await waitLayout('full');
  await side.locator('.pin').waitFor();
  await side.locator('.star').waitFor();
  assert.equal((await loc('main').boundingBox()).x,291);
  assert.equal(await side.locator('.astrid').getAttribute('data-compact'),'true');
  assert.equal(await side.locator('.astrid').getAttribute('data-motion'),'false');
  assert.equal(await loc('html').evaluate(x=>x.style.getPropertyValue('--astrid-accent')),'#0a8279');
  await popup.locator('.as-restore').click();
  await waitLayout('');
  assert.equal((await loc('main').boundingBox()).x,260);
  assert.equal(await side.locator('.sidebar').isVisible(),false);
  await popup.locator('.as-enable').click();
  await waitLayout('full');
  await popup.close();
  console.log('Layout, popup, themes, focus, restore and saved preferences OK');

  await click('Seitenleiste schließen');
  assert.equal((await loc('main').boundingBox()).x,58);
  await click('Seitenleiste öffnen');
  const grab = await side.locator('.resize').boundingBox();
  await page.mouse.move(grab.x+4,200);
  await page.mouse.down();
  await page.mouse.move(350,200,{steps:10});
  await page.mouse.up();
  await until(() => document.querySelector('main').getBoundingClientRect().x === 350);
  await centered(781);
  await page.setViewportSize({width:390,height:780});
  await click('Astrid öffnen');
  await side.locator('.brand button').click();
  await centered();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.setViewportSize({width:1440,height:940});
  await click('Chats sortieren');
  await menu('Name');
  await until(()=>document.querySelector('#astrid-root').shadowRoot.querySelector('.group:last-child a').title === 'Ein Wochenende in Kopenhagen');
  await click('Chats sortieren');
  await menu('Datum');
  await side.getByText('Heute',{exact:true}).waitFor();
  await page.keyboard.press('Alt+k');
  await page.keyboard.type('ITaLieN');
  assert.equal(await side.locator('.chat-link').count(),1);
  await page.keyboard.press('Escape');
  await chat('Meine Leseliste').waitFor();
  console.log('Collapsed rail, resizing, mobile, search and sorting OK');

  await click('Projekt erstellen');
  await menu('Lokaler Ordner');
  await side.getByPlaceholder('Ordnername').fill('Reiseplanung');
  await click('Erstellen');
  await btn('Reiseplanung').waitFor();
  await chat('Zugreise durch Italien').dragTo(btn('Reiseplanung'));
  await side.locator('.tree').getByText('Zugreise durch Italien',{exact:true}).waitFor();
  await rightClick(chat('Zugreise durch Italien'));
  await menu('Lokal umbenennen');
  await side.getByPlaceholder('Lokaler Name').fill('Interrail');
  await menu('Speichern');
  await chat('Interrail').waitFor();
  await click('Hinzufügen zu Reiseplanung');
  await menu('Anweisungen · lokal');
  await side.locator('textarea').fill('Umstiege vermeiden');
  await menu('Speichern');
  await click('Hinzufügen zu Reiseplanung');
  await menu('Dokumente · lokal');
  const upload = side.locator('input[type=file]');
  await upload.setInputFiles({name:'Ticket.txt',mimeType:'text/plain',buffer:Buffer.from('Beispiel')});
  const [download] = await Promise.all([page.waitForEvent('download'),click('Ticket.txt')]);
  assert.equal(await readFile(await download.path(),'utf8'),'Beispiel');
  await menu('Schließen');
  await click('Hinzufügen zu Reiseplanung');
  await menu('Im Projekt suchen');
  await side.locator('.search-input').fill('Ticket');
  await btn('Ticket.txt').waitFor();
  await side.locator('.search-input').fill('Umstiege');
  await btn('Anweisungen').waitFor();
  await click('Suche schließen');
  await rightClick(btn('Reiseplanung'));
  await menu('Ordner löschen');
  await menu('Ordner löschen');
  await btn('Reiseplanung').waitFor({state:'detached'});
  await chat('Interrail').waitFor();
  console.log('Drag-and-drop, aliases, local files, notes and project search OK');

  await page.evaluate(() => {
    document.querySelector('.markdown').append(document.querySelector('#code-example').content.cloneNode(true));
    document.querySelector('#history').prepend(chat(17,'Neuer Testchat',0));
    history.pushState({},'','/c/11111111-1111-4111-8111-111111111117');
  });
  await side.locator('a[aria-current=page][title="Neuer Testchat"]').waitFor();
  assert.equal(await loc('pre').evaluate(el=>getComputedStyle(el).borderRadius),'15px');
  await click('ChatGPT-Navigation');
  await waitLayout('');
  await click('Zurück zu Astrid');
  await waitLayout('full');
  await testNativeActions();
  assert.deepEqual(errors,[]);
  console.log('SPA navigation, native controls, app detection and code blocks OK');
}

// Model the public controls Astrid dispatches to, including the project picker and SPA navigation.
async function testNativeActions() {
  await page.evaluate(() => {
    const record = key => { document.body.dataset.lastAction = key; };
    const nav = document.querySelector('#stage-slideover-sidebar');
    nav.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link) {
        event.preventDefault();
        if (link.id !== 'search-chats') history.pushState({},'',link.href);
        record(link.id || 'link');
      } else if (event.target.id === 'new-project') record('new-project');
      else if (event.target.dataset.testid === 'conversation-options-button') {
        const menu = document.createElement('div');
        menu.role = 'menu';
        for (const [command, label] of [['move','In Projekt verschieben'],['rename','Umbenennen'],['remove','Aus Projekt entfernen']]) {
          const entry = document.createElement('button');
          entry.role = 'menuitem';
          entry.textContent = label;
          entry.onclick = () => {
            menu.remove();
            if (command !== 'move') return record(command);
            const picker = document.createElement('div');
            picker.role = 'menu';
            const target = document.createElement('button');
            target.dataset.projectId = 'g-p-' + 'b'.repeat(32);
            target.role = 'menuitem';
            target.onclick = () => { picker.remove(); record('move'); };
            picker.append(target);
            document.body.append(picker);
          };
          menu.append(entry);
        }
        document.body.append(menu);
      }
    });
    for (const cmd of ['project-add-files-button','project-settings-button']) {
      const b = document.createElement('button');
      b.dataset.testid = cmd;
      b.onclick = () => record(cmd);
      document.querySelector('main').append(b);
    }
  });
  const recorded = key => until(value=>document.body.dataset.lastAction===value,key);
  await click('Projekt erstellen');
  await menu('ChatGPT-Projekt');
  await recorded('new-project');
  await side.locator('.new-chat').click();
  await recorded('new-chat');
  await side.locator('.search-input').focus();
  await click('In ChatGPT suchen');
  await recorded('search-chats');
  await click('Suche schließen');
  await click('Hinzufügen zu Studio Nord');
  await menu('Dateien hinzufügen');
  await recorded('project-add-files-button');
  assert.ok(page.url().endsWith('-studio-nord/project'));
  await click('Hinzufügen zu Studio Nord');
  await menu('Projektanweisungen');
  await recorded('project-settings-button');
  await click('Hinzufügen zu Studio Nord');
  await menu('Neuer Chat');
  await until(()=>document.activeElement.id === 'prompt-textarea');
  await rightClick(chat('Neue Bildsprache'));
  await menu('In ChatGPT umbenennen');
  await recorded('rename');
  await click('Zurück zu Astrid');
  await rightClick(chat('Neue Bildsprache'));
  await menu('Aus Projekt entfernen');
  await menu('Entfernen');
  await recorded('remove');
  await click('Zurück zu Astrid');
  await chat('Fotobuch gestalten').dragTo(btn('Masterarbeit'));
  await menu('Weiter zu ChatGPT');
  await recorded('move');
  await click('Zurück zu Astrid');
  await click('Projekt erstellen');
  await menu('Lokaler Ordner');
  await side.getByPlaceholder('Ordnername').fill('Testordner');
  await menu('Erstellen');
  await click('Hinzufügen zu Testordner');
  await menu('Neuer Chat');
  await recorded('new-chat');
  await page.evaluate(() => {
    const row = chat(19,'Neuer Ordnerchat',0);
    document.querySelector('#history').prepend(row);
    history.pushState({},'',row.querySelector('a').href);
  });
  await side.locator('.tree').getByText('Neuer Ordnerchat').waitFor();
  await page.evaluate(()=>history.pushState({},'','/auth/login'));
  await waitLayout('');
  await page.evaluate(()=>history.pushState({},'','/'));
  await waitLayout('full');
}
try { await run(); }
catch (error) {
  console.error(errors);
  await page.screenshot({path:'test-results/failure.png'}).catch(()=>{});
  throw error;
} finally { await context.close(); }
