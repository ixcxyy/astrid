import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { Script } from 'node:vm';
import { crc32, deflateRawSync } from 'node:zlib';

const root = join(import.meta.dirname, '..');
const files = new Map();

// Keep build inputs inside extension/. Never follow links or include browser metadata.
function collect(folder = '') {
  const dir = join(root, 'extension', folder);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const name = posix.join(folder, entry.name);
    if (name === '_metadata' || ['.DS_Store', 'Thumbs.db'].includes(entry.name)) continue;
    assert(/^[\w-][\w.-]*$/.test(entry.name), `Unsafe path: ${name}`);
    if (entry.isDirectory()) {
      collect(name);
      continue;
    }
    assert(entry.isFile() && /\.(css|html|js|json|png|svg|txt|woff2)$/.test(name),
      `Unexpected file in extension/: ${name}`);
    const data = readFileSync(join(dir, entry.name));
    assert(data.length, `Empty file: ${name}`);
    if (name.endsWith('.js')) new Script(data.toString(), { filename: name });
    files.set(name, data);
  }
}

function validate() {
  const manifest = JSON.parse(files.get('manifest.json'));
  const { version, action, icons, content_scripts: scripts } = manifest;
  assert.equal(manifest.manifest_version, 3);
  assert(typeof version === 'string' && /^\d{1,5}(\.\d{1,5}){0,3}$/.test(version)
    && version.split('.').every(n => String(Number(n)) === n && Number(n) <= 65535)
    && /[1-9]/.test(version), 'Invalid extension version');
  assert(scripts?.length && scripts.some(group => group.js?.length), 'Missing content scripts');
  const button = action.default_icon ?? {};
  const paths = [
    action.default_popup,
    ...Object.values(icons),
    ...(typeof button === 'string' ? [button] : Object.values(button)),
    ...scripts.flatMap(group => [...(group.js ?? []), ...(group.css ?? [])]),
    ...(manifest.web_accessible_resources ?? []).flatMap(group => group.resources),
  ];
  if (manifest.background) paths.push(manifest.background.service_worker);
  for (const path of paths) assert(files.has(path), `Missing manifest resource: ${path}`);

  const popup = files.get(action.default_popup).toString();
  for (const [, ref] of popup.matchAll(/<(?:script|link|img)\b[^>]*?\s(?:src|href)=["']([^"']+)["']/gi)) {
    const path = posix.resolve('/', posix.dirname(action.default_popup), ref).slice(1);
    assert(files.has(path), `Missing popup resource: ${ref}`);
  }
  return version;
}

// ZIP32. Each central directory record reuses the corresponding local header
// fields. Fixed dates and sorted names keep the result independent of file mtimes.
function zip() {
  const body = [];
  const directory = [];
  let offset = 0;
  for (const path of [...files.keys()].sort()) {
    const name = Buffer.from(path);
    const data = files.get(path);
    const compressed = deflateRawSync(data, { level: 9 });
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50);
    local.writeUInt16LE(20, 4); // ZIP 2.0
    local.writeUInt16LE(0x800, 6); // UTF-8
    local.writeUInt16LE(8, 8); // DEFLATE
    local.writeUInt16LE(0x21, 12); // 1980-01-01
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    body.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += local.length + name.length + compressed.length;
  }
  const index = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(files.size, 8);
  end.writeUInt16LE(files.size, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...body, index, end]);
}

collect();
const version = validate();
files.set('LICENSE', readFileSync(join(root, 'LICENSE')));
const archive = zip();
const output = `dist/astrid-${version}.zip`;
mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, output), archive);
console.log(`${output} (${files.size} files, ${archive.length} bytes)`);
console.log('SHA-256', createHash('sha256').update(archive).digest('hex'));
