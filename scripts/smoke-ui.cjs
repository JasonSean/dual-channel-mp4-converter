'use strict';

// Run with pnpm exec electron scripts/smoke-ui.cjs, using an isolated profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { app, Menu, nativeTheme, dialog } = require('electron');
const { version } = require('../package.json');

app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'dual-mp4-smoke-')));
const timeout = setTimeout(() => {
  console.error('UI smoke test timed out');
  app.exit(1);
}, 60000);
let about;
dialog.showMessageBox = async (_window, options) => { about = options; };

app.once('browser-window-created', (_event, window) => {
  const wc = window.webContents;
  const run = code => wc.executeJavaScript(code);
  wc.setBackgroundThrottling(false);
  window.once('show', async () => {
    try {
      assert.equal(await run('document.documentElement.lang'), 'zh-CN');
      assert.equal(await run('document.querySelector("#app-version").textContent'), 'v' + version);
      await run('document.querySelector("[name=theme][value=light]").click()');
      assert.equal(await run('document.documentElement.dataset.theme'), 'light');
      window.setSize(1040, 700);
      await run(`
        document.querySelector('[name=theme][value=dark]').click();
        const selector = document.querySelector('#language');
        selector.value = 'en';
        selector.dispatchEvent(new Event('change'));
        document.querySelector('#app-version').click();
      `);
      await new Promise(resolve => setTimeout(resolve, 300));
      assert.equal(about?.title, 'About Dual-Channel MP4 Converter');
      assert.equal(Menu.getApplicationMenu().items[1].label, 'File');
      assert.equal(nativeTheme.themeSource, 'dark');
      await new Promise(resolve => {
        wc.once('did-finish-load', resolve);
        wc.reload();
      });
      assert.equal(await run('document.documentElement.lang'), 'en');
      assert.equal(await run('document.documentElement.dataset.theme'), 'dark');
      assert.equal(await run('document.querySelector("#app-version").textContent'), 'v' + version);
      assert.ok(await run(`document.querySelector('.brand-copy').getBoundingClientRect().right <
        document.querySelector('.language').getBoundingClientRect().left`));
      console.log('UI smoke test passed', process.platform, process.arch, version);
      clearTimeout(timeout);
      app.exit(0);
    } catch (error) {
      console.error(error);
      app.exit(1);
    }
  });
});
require('../src/main.cjs');
