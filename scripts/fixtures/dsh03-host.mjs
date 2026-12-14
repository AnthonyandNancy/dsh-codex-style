import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';

const WEB_ASSET_PREFIX = 'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/';
const PACKAGE_PREFIX = 'dsh/node_modules/';
const CLIENT_FILE = /^client(?:\.[A-Za-z0-9][A-Za-z0-9._-]*)?\.js$/;

function openAsar(filename) {
  assert.ok(filename && fs.existsSync(filename), `DSH_ASAR is unavailable: ${filename || '<unset>'}`);
  const fd = fs.openSync(filename, 'r');
  try {
    const head = Buffer.alloc(8);
    fs.readSync(fd, head, 0, 8, 0);
    const headerSize = head.readUInt32LE(4);
    const headerBytes = Buffer.alloc(headerSize);
    fs.readSync(fd, headerBytes, 0, headerSize, 8);
    const header = JSON.parse(headerBytes.subarray(8, 8 + headerBytes.readUInt32LE(4)).toString('utf8'));
    const files = new Map();
    const walk = (node, prefix = '') => {
      for (const [name, item] of Object.entries(node.files ?? {})) {
        const key = prefix ? `${prefix}/${name}` : name;
        item.files ? walk(item, key) : files.set(key, item);
      }
    };
    walk(header);
    let closed = false;
    return {
      files,
      read(key) {
        const item = files.get(key);
        assert.ok(item, `ASAR member not found: ${key}`);
        const bytes = Buffer.alloc(item.size);
        fs.readSync(fd, bytes, 0, item.size, 8 + headerSize + Number(item.offset));
        return bytes;
      },
      close() {
        if (closed) return;
        fs.closeSync(fd);
        closed = true;
      },
    };
  } catch (error) {
    fs.closeSync(fd);
    throw error;
  }
}

function packageName(specifier) {
  if (specifier.startsWith('@')) return specifier.split('/').slice(0, 2).join('/');
  return specifier.split('/')[0];
}

function packageSourceKeys(asar, packageId) {
  const prefix = `${PACKAGE_PREFIX}${packageId}/lib/`;
  return [...asar.files.keys()]
    .filter(key => key.startsWith(prefix) && CLIENT_FILE.test(path.basename(key)) && path.basename(key) !== 'client.node.js')
    .sort((left, right) => {
      const leftRoot = path.basename(left) === 'client.js' ? 0 : 1;
      const rightRoot = path.basename(right) === 'client.js' ? 0 : 1;
      return leftRoot - rightRoot || left.localeCompare(right);
    });
}

function externalDependencies(source) {
  const dependencies = new Set();
  for (const match of source.matchAll(/\brequire\((['"`])([^'"`]+)\1\)/g)) {
    const specifier = match[2];
    if (!specifier.startsWith('.')) dependencies.add(packageName(specifier));
  }
  return dependencies;
}

function staticLinkedHost(indexSource) {
  const bootstrap = indexSource.match(/(?:const|let|var)\s+[$\w]+=globalThis\.dshDesktopBoot/);
  const staticModules = indexSource.match(/function ([$\w]+)\(\)\{return Object\.values\(\{"@deepseek-ai\/cordis":/);
  const loader = indexSource.match(/async function [$\w]+\(([$\w]+)\)\{const\{ctx:([$\w]+),manifest:[$\w]+,onEntryState:[$\w]+\}=\1;await \2\.plugin\(([$\w]+)\);/);
  const end = bootstrap?.index;
  assert.ok(end >= 0, 'DSH hashed entry static module marker is unavailable');
  assert.ok(staticModules && loader, 'DSH hashed entry static modules/Loader seam is unavailable');
  return `${indexSource.slice(0, end)}\nwindow.__dsh03StaticModules=${staticModules[1]}();\nwindow.__dsh03Loader=${loader[3]};\n`;
}

function routeScriptUrl(packageId, file) {
  return `/dsh03-module/${encodeURIComponent(packageId)}/${file}`;
}

// Expose package-local components at their captured factory boundary. Keep the
// registration id, dependencies, provides and metadata in the original source.
function exposeFactory(source, packageId, names) {
  if (!names) return source;
  const symbols = names.split(',').map(name => name.trim());
  assert.ok(symbols.every(name => /^[$A-Z_a-z][$\w]*$/.test(name)), `invalid fixture symbols for ${packageId}`);
  const records = [];
  new Script(source).runInNewContext({ window: { __ModuleLoader__: { load: record => records.push(record) } } });
  const record = records.find(item => item.id === packageId && !item.chunk);
  assert.ok(record, `entry registration not found: ${packageId}`);
  const factory = record.factory.toString();
  const end = factory.lastIndexOf('return module.exports');
  assert.ok(end >= 0, `captured entry factory has no export return: ${packageId}`);
  assert.ok(source.includes(factory), `captured entry factory is not in source: ${packageId}`);
  const exposed = factory.slice(0, end) + `module.exports.fixture={${symbols.join(',')}};` + factory.slice(end);
  return source.replace(factory, () => exposed);
}

function buildHostScript({ staticSource, packageUrls, manifestRows, hostVersion }) {
  const urls = JSON.stringify(packageUrls);
  const boot = JSON.stringify({
    rev: 'dsh03-fixture',
    release: { version: hostVersion },
    entries: manifestRows,
    batches: [{ phase: 'application', url: '/fixture-boot.js?rev=dsh03-fixture', rev: 'dsh03-fixture', entries: manifestRows.map(row => row.id) }],
  });
  return `${staticSource}
window.__ModuleLoader__={mode:'queue',pendingQueue:[],load(record){this.pendingQueue.push(record)}};
for(const url of ${urls}) await import(url);
const target=window.__ModuleLoader__;
const clientRecord=target.pendingQueue.find(record=>record.id==='@deepseek-ai/dsh-client-modules');
if(!clientRecord) throw new Error('DSH client-modules registration was not captured');
const clientExports=clientRecord.factory(() => { throw new Error('client-modules bootstrap require is unavailable'); });
const system=clientExports.createClientModuleSystem(target,{id:'@fixture/shell',exports:{}},{
  boot:${boot},
  staticModules:window.__dsh03StaticModules,
  loadBundle:async()=>{},
  resolveAsset:reference=>'/fixture-asset/'+reference,
});
window.__dsh03System=system;
const documentStyles=new (system.materialize('@deepseek-ai/dsh-client-ui-renderer').exports.fixture.DocumentStyles)(document.head,system);
documentStyles.mount();
window.__dsh03DocumentStyles=documentStyles;
window.__dsh03Apply=async(ctx,id)=>{
  if(ctx.get('loader')===undefined){
    await ctx.plugin(window.__dsh03Loader).await();
    ctx.loader.internal=system;
  }
  const entryId=await ctx.loader.create({name:id});
  const entry=ctx.loader.resolve(entryId);
  if(entry?.fiber===undefined) throw new Error('DSH Loader did not create a fiber for '+id);
  await entry.fiber.await();
  return entry;
};
window.fixtureModules=new Proxy(Object.create(null),{get(_target,key){
  if(typeof key!=='string') return undefined;
  try{return system.materialize(key).exports}catch(error){
    if(key==='then') return undefined;
    throw error;
  }
}});
window.dsh03Contract=()=>{
  const style=[...document.querySelectorAll('style[data-plugin][data-path]')];
  const outlet=[...document.querySelectorAll('[data-slot]')].find(node=>getComputedStyle(node).display==='contents');
  return {
    available:true,
    runtime:true,
    outlet:Boolean(outlet),
    item:Boolean(document.querySelector('[data-slot-item][data-plugin]')),
    hoc:Boolean(document.querySelector('[data-slot-children]')),
    factory:Boolean(document.querySelector('[data-slot-factory]')),
    documentStyles:style.length>0,
  };
};
window.__dsh03Ready=true;
`;
}

export function createDsh03Host(filename, { packages = [], expose = {} } = {}) {
  const asar = openAsar(filename);
  try {
    const indexJsKey = [...asar.files.keys()].find(key => key.startsWith(WEB_ASSET_PREFIX) && /^index-.*\.js$/.test(path.basename(key)));
    const indexCssKey = [...asar.files.keys()].find(key => key.startsWith(WEB_ASSET_PREFIX) && /^index-.*\.css$/.test(path.basename(key)));
    assert.ok(indexJsKey && indexCssKey, 'hashed DSH web assets are required');

    const packageIds = new Set([
      '@deepseek-ai/dsh-client-modules', '@deepseek-ai/dsh-client-ui-react', '@deepseek-ai/dsh-client-ui-renderer',
      ...packages.map(packageName),
    ]);
    const fixtureExports = {
      ...expose,
      '@deepseek-ai/dsh-client-ui-renderer': ['DocumentStyles', expose['@deepseek-ai/dsh-client-ui-renderer']].filter(Boolean).join(','),
    };
    const sources = new Map();
    const queue = [...packageIds];
    while (queue.length > 0) {
      const packageId = queue.shift();
      if (sources.has(packageId)) continue;
      const keys = packageSourceKeys(asar, packageId);
      assert.ok(keys.length > 0, `DSH client package has no lib/client*.js: ${packageId}`);
      const entries = keys.map(key => ({
        key,
        file: path.basename(key),
        source: exposeFactory(asar.read(key).toString('utf8'), packageId, path.basename(key) === 'client.js' ? fixtureExports[packageId] : ''),
      }));
      sources.set(packageId, entries);
      const dependencies = new Set(entries.flatMap(entry => [...externalDependencies(entry.source)]));
      for (const dependency of dependencies) {
        if (dependency.startsWith('@deepseek-ai/') && packageSourceKeys(asar, dependency).length > 0 && !sources.has(dependency)) queue.push(dependency);
      }
    }

    const packageUrls = [];
    const routes = new Map();
    for (const [packageId, entries] of sources) {
      for (const entry of entries) {
        const url = routeScriptUrl(packageId, entry.file);
        packageUrls.push(url);
        routes.set(url, ['text/javascript', entry.source]);
      }
      const assetPrefix = `${PACKAGE_PREFIX}${packageId}/lib/assets/`;
      const assetTypes = { '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
      for (const key of asar.files.keys()) {
        if (!key.startsWith(assetPrefix)) continue;
        const reference = `plugins/${packageId}/assets/${key.slice(assetPrefix.length)}`;
        const type = assetTypes[path.extname(key)] ?? 'application/octet-stream';
        const content = asar.read(key);
        routes.set('/fixture-asset/' + reference, [type, content]);
        routes.set('/fixture-asset/' + reference.replace(/@(?=[^/]*$)/g, '%40'), [type, content]);
      }
    }
    const manifestRows = [...sources.keys()].map(id => {
      const declaration = JSON.parse(asar.read(`${PACKAGE_PREFIX}${id}/package.json`).toString('utf8')).dsh?.client;
      return {
        id,
        url: `/??${id}/client.js&rev=dsh03-fixture`,
        rev: 'dsh03-fixture',
        inject: declaration?.inject ?? [],
        external: declaration?.external ?? [],
        immediately: declaration?.immediately === true,
      };
    });
    const hostVersion = JSON.parse(asar.read(`${PACKAGE_PREFIX}@deepseek-ai/dsh-client-modules/package.json`).toString('utf8')).version;
    assert.equal(typeof hostVersion, 'string', 'DSH client-modules package version is required');
    const staticSource = staticLinkedHost(asar.read(indexJsKey).toString('utf8'));
    routes.set('/host.js', ['text/javascript', buildHostScript({ staticSource, packageUrls, manifestRows, hostVersion })]);
    routes.set('/host.css', ['text/css', asar.read(indexCssKey)]);
    routes.set('/', ['text/html', '<!doctype html><html><head><link rel="stylesheet" href="/host.css"></head><body><main id="fixture"></main><script type="module" src="/host.js"></script></body></html>']);
    let closed = false;
    return {
      routes,
      packageIds: [...sources.keys()],
      hostVersion,
      close: () => {
        if (closed) return;
        closed = true;
        routes.clear();
        asar.close();
      },
    };
  } catch (error) {
    asar.close();
    throw error;
  }
}

export function assertDsh03SlotContract(contract) {
  assert.equal(contract?.available, true, 'DSH 0.3 fixture did not expose a contract result');
  assert.equal(contract.runtime, true, 'DSH 0.3 module runtime did not initialize');
  return contract;
}
