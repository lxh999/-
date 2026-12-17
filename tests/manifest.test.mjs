import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

const manifest = readJson('src/manifest.json');
const pkg = readJson('package.json');

test('manifest opens the UI in the side panel, never as a native action popup window', () => {
  // Native extension popup windows can leave ghost thumbnails in the Windows 11 Task View /
  // Alt+Tab switcher after they close. The side panel is embedded in the browser window instead.
  assert.equal(manifest.version, pkg.version);
  assert.equal(manifest.action.default_popup, undefined, 'action.default_popup must stay unset');
  assert.equal(manifest.side_panel && manifest.side_panel.default_path, 'popup.html');
  assert.ok(manifest.permissions.includes('sidePanel'), 'sidePanel permission is required');
  assert.ok(manifest.commands && manifest.commands._execute_action, 'Alt+Shift+Y command stays bound to the action');
  assert.ok(fs.existsSync(path.join(root, 'src/popup/popup.html')));
});

test('manifest keeps the permissions the translator needs at runtime', () => {
  for (const permission of ['storage', 'activeTab', 'scripting', 'tabCapture', 'offscreen', 'contextMenus']) {
    assert.ok(manifest.permissions.includes(permission), `missing permission ${permission}`);
  }
  assert.ok(manifest.minimum_chrome_version, 'minimum_chrome_version must stay pinned');
});
