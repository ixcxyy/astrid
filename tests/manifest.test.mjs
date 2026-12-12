import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const extension = new URL('../extension/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', extension)));
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));

test('Manifest V3 matches the package version and limits access to ChatGPT', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, pkg.version);
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.deepEqual(manifest.host_permissions ?? [], []);
  assert.deepEqual(manifest.optional_permissions ?? [], []);
  assert.deepEqual(manifest.optional_host_permissions ?? [], []);
  assert.ok(manifest.content_scripts.length > 0);
  for (const script of manifest.content_scripts) {
    assert.deepEqual(script.matches, ['https://chatgpt.com/*']);
    assert.ok(!script.all_frames);
    assert.equal(script.world ?? 'ISOLATED', 'ISOLATED');
  }
  for (const group of manifest.web_accessible_resources) {
    assert.deepEqual(group.matches, ['https://chatgpt.com/*']);
    for (const path of group.resources) {
      assert.match(path, /^[\w/-]+\.css$/);
      assert.ok(readFileSync(new URL(path, extension)).length > 0);
    }
  }
});

test('All four extension icon files are PNGs with the declared dimensions', () => {
  assert.deepEqual(Object.keys(manifest.icons), ['16', '32', '48', '128']);
  for (const [size, path] of Object.entries(manifest.icons)) {
    const bytes = readFileSync(new URL(path, extension));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', path);
    assert.equal(bytes.subarray(12, 16).toString(), 'IHDR', path);
    assert.equal(bytes.readUInt32BE(16), Number(size), path);
    assert.equal(bytes.readUInt32BE(20), Number(size), path);
  }
});
