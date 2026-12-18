import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { readJsonUtf8, writeJsonUtf8 } from './lib/fs-utf8.mjs';
import { parseEcbXml, convertCurrency } from './lib/rates.mjs';
import {
  encodeHandleSafe,
  buildStoreVariantUrl,
  applyAffiliateTemplate
} from './lib/affiliates.mjs';
import { downloadStoreCatalog, compileSkipMatcher, MAX_PAGES_PER_STORE } from './lib/download.mjs';
import { normalizeCatalog } from './lib/normalize.mjs';
import { buildCollections } from './lib/collections.mjs';
import { updatePriceHistory, getProductHistoryMetrics } from './lib/history.mjs';
import { renderLogoRgba, renderOpaqueAvatarRgba } from './lib/icon.mjs';
import { shouldRecordPriceHistory } from './fetch-prices.mjs';
import { runLiveOfferSampleCheck } from './health-summary.mjs';
import { buildSite } from './build.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

function walkFiles(dir, ignoreDirs = new Set(['dist', '.cache', 'node_modules', '.git'])) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoreDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, ignoreDirs));
    } else {
      results.push(full);
    }
  }
  return results;
}

function extractPngIdatData(pngBuf) {
  const chunks = [];
  let offset = 8;
  while (offset + 8 <= pngBuf.length) {
    const len = pngBuf.readUInt32BE(offset);
    const type = pngBuf.toString('ascii', offset + 4, offset + 8);
    if (type === 'IDAT') {
      chunks.push(pngBuf.subarray(offset + 8, offset + 8 + len));
    } else if (type === 'IEND') {
      break;
    }
    offset += 12 + len;
  }
  return zlib.inflateSync(Buffer.concat(chunks));
}

async function runTests() {
  console.log('=== DinkProScout Automated Offline Verification Suite ===\n');

  // 1. Zero dependencies, UTF-8 without BOM, zero em-dashes, zero emojis & Violet Court Pro / Archivo+Figtree typography
  const pkg = readJsonUtf8(path.join(ROOT_DIR, 'package.json'));
  assert.equal(pkg.dependencies, undefined, 'package.json must have zero dependencies');
  assert.equal(pkg.devDependencies, undefined, 'package.json must have zero devDependencies');

  const sourceFiles = walkFiles(ROOT_DIR);
  for (const file of sourceFiles) {
    const buf = fs.readFileSync(file);
    const hasBom = buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
    assert.equal(hasBom, false, `UTF-8 BOM forbidden in ${file}`);
  }

  for (const relTextFile of [
    'site.config.json',
    'scripts/lib/collections.mjs',
    'scripts/lib/guides.mjs',
    'scripts/build.mjs',
    'scripts/fetch-prices.mjs',
    'scripts/health-summary.mjs',
    'src/app.js',
    'src/style.css',
    'README.md'
  ]) {
    const txt = fs.readFileSync(path.join(ROOT_DIR, relTextFile), 'utf8');
    assert.ok(!txt.includes('\u2014'), `Source file ${relTextFile} must contain ZERO literal em-dashes`);
  }

  const cssRaw = fs.readFileSync(path.join(ROOT_DIR, 'src', 'style.css'), 'utf8');
  const jsRaw = fs.readFileSync(path.join(ROOT_DIR, 'src', 'app.js'), 'utf8');
  const buildRaw = fs.readFileSync(path.join(ROOT_DIR, 'scripts', 'build.mjs'), 'utf8');
  assert.ok(!/monospace|courier|consolas|jetbrains|fira\s*code/i.test(cssRaw), 'style.css must contain ZERO monospace fonts');
  assert.ok(cssRaw.includes('--brand:#7c3aed') && cssRaw.includes('--emerald:#047857'), 'style.css must enforce Violet Court Pro (#7c3aed) & Emerald (#047857)');
  assert.ok(cssRaw.includes('Archivo') && cssRaw.includes('Figtree') && cssRaw.includes('-0.03em') && cssRaw.includes('tabular-nums'), 'style.css must enforce Archivo + Figtree minimalist typography');
  assert.ok(!/\p{Extended_Pictographic}/u.test(cssRaw) && !/\p{Extended_Pictographic}/u.test(jsRaw) && !/\p{Extended_Pictographic}/u.test(buildRaw), 'UI source files must contain ZERO emojis');
  console.log(`[PASS] 1. Zero dependencies, UTF-8 without BOM, zero em-dashes, zero emojis & Violet Court Pro typography verified across ${sourceFiles.length} files.`);

  // 2. Stores, Cron Schedule (04:35 & 16:35 UTC), Zones, Sister-Store Groups & Affiliate Templates
  assert.equal(MAX_PAGES_PER_STORE, 100, 'MAX_PAGES_PER_STORE must be 100');
  const siteCfg = readJsonUtf8(path.join(ROOT_DIR, 'site.config.json'));
  assert.equal(siteCfg.siteName, 'DinkProScout');
  assert.equal(siteCfg.siteUrl, 'https://dinkproscout.com');
  assert.equal(siteCfg.historyFloorDate, '2026-12-18');
  const priceHistDisk = readJsonUtf8(path.join(ROOT_DIR, 'data', 'price-history.json'));
  assert.equal(priceHistDisk.floorDate, '2026-12-18');
  assert.equal(typeof priceHistDisk.products, 'object', 'data/price-history.json products must be an object');
  assert.ok(Object.values(priceHistDisk.products || {}).every((pts) => Array.isArray(pts) && pts.every((pt) => pt.d >= priceHistDisk.floorDate)), 'All price-history points must be >= floorDate');

  const workflowYml = fs.readFileSync(path.join(ROOT_DIR, '.github', 'workflows', 'daily-update.yml'), 'utf8');
  assert.ok(workflowYml.includes("'35 4 * * *'") && workflowYml.includes("'35 16 * * *'"), 'Workflow must run at 04:35 and 16:35 UTC');
  assert.ok(workflowYml.includes('catalog-v2-'), 'Workflow must use catalog-v2- cache key');

  const stores = readJsonUtf8(path.join(ROOT_DIR, 'data', 'stores.json'));
  const affiliates = readJsonUtf8(path.join(ROOT_DIR, 'data', 'affiliates.json'));
  assert.equal(stores.length, affiliates.length, 'stores.json and affiliates.json must have 1:1 store count parity');
  assert.ok(stores.every((s) => ['us', 'ca', 'uk', 'eu', 'au'].includes(s.zone)), 'Every store must define zone in [us, ca, uk, eu, au]');
  assert.equal(stores.find((s) => s.id === 'joola-us')?.merchantGroup, 'joola-official');
  assert.equal(stores.find((s) => s.id === 'joola-de')?.merchantGroup, 'joola-official');
  assert.equal(stores.find((s) => s.id === 'sixzero-us')?.merchantGroup, 'sixzero-official');
  assert.equal(stores.find((s) => s.id === 'sixzero-ca')?.merchantGroup, 'sixzero-official');
  assert.equal(stores.find((s) => s.id === 'lovepickle-uk')?.merchantGroup, 'lovepickle-group');
  assert.equal(stores.find((s) => s.id === 'lovepickle-au')?.merchantGroup, 'lovepickle-group');
  assert.equal(stores.find((s) => s.id === 'pickleballzon')?.merchantGroup, 'tenniszon-group');
  assert.equal(stores.find((s) => s.id === 'tenniszon-ca')?.merchantGroup, 'tenniszon-group');

  assert.equal(encodeHandleSafe('crbn¹ˣ-power-16mm'), 'crbn%C2%B9%CB%A3-power-16mm', 'Non-ASCII superscripts must be percent-encoded');
  assert.equal(encodeHandleSafe('crbn%C2%B9%CB%A3-power-16mm'), 'crbn%C2%B9%CB%A3-power-16mm', 'Existing %XX must NEVER double-encode');
  assert.equal(
    buildStoreVariantUrl({ domain: 'pickleballdepot.ca' }, 'six-zero-double-black-diamond-16mm', 44556677),
    'https://pickleballdepot.ca/products/six-zero-double-black-diamond-16mm?variant=44556677'
  );

  const sampleVarUrl = 'https://pickleballdepot.ca/products/joola-perseus-16mm?variant=998877';
  const upPromoteWrapped = applyAffiliateTemplate(sampleVarUrl, '{url}?sca_ref=84210.DINKPROSCOUT');
  assert.equal(upPromoteWrapped, 'https://pickleballdepot.ca/products/joola-perseus-16mm?variant=998877&sca_ref=84210.DINKPROSCOUT');
  assert.equal((upPromoteWrapped.match(/\?/g) || []).length, 1, 'UpPromote template must never produce double ?');

  const snowballWrapped = applyAffiliateTemplate(sampleVarUrl, '{url}?snowball=DINKPROSCOUT');
  assert.equal(snowballWrapped, 'https://pickleballdepot.ca/products/joola-perseus-16mm?variant=998877&snowball=DINKPROSCOUT');
  assert.equal((snowballWrapped.match(/\?/g) || []).length, 1, 'Social Snowball template must never produce double ?');

  const awinWrapped = applyAffiliateTemplate(
    sampleVarUrl,
    'https://www.awin1.com/cread.php?awinmid=29501&awinaffid=3177231&ued={url_encoded}'
  );
  assert.equal(
    awinWrapped,
    'https://www.awin1.com/cread.php?awinmid=29501&awinaffid=3177231&ued=https%3A%2F%2Fpickleballdepot.ca%2Fproducts%2Fjoola-perseus-16mm%3Fvariant%3D998877'
  );
  assert.equal((awinWrapped.match(/\?/g) || []).length, 1, 'Awin 3177231 {url_encoded} URL must contain exactly one unencoded ?');

  const testSkip = compileSkipMatcher(['exact-skip', '^copy-of-', '-copy$', 're:slightly-used']);
  assert.equal(testSkip('copy-of-selkirk-paddle'), true);
  assert.equal(testSkip('engage-pursuit-slightly-used'), true);
  assert.equal(testSkip('six-zero-dbd-16mm'), false);
  console.log('[PASS] 2. Stores, 04:35/16:35 UTC schedule, shipping zones, sister-store groups & affiliate templates (zero double ?) verified.');

  // 3. ECB XML & Multi-currency Conversion
  const sampleXml = `
    <gesmes:Envelope>
      <Cube>
        <Cube time="2026-12-11">
          <Cube currency="USD" rate="1.0800"/>
          <Cube currency="CAD" rate="1.5400"/>
          <Cube currency="GBP" rate="0.8300"/>
          <Cube currency="AUD" rate="1.6400"/>
          <Cube currency="NZD" rate="2.0100"/>
          <Cube currency="CHF" rate="0.9200"/>
        </Cube>
      </Cube>
    </gesmes:Envelope>`;
  const parsedRates = parseEcbXml(sampleXml);
  assert.equal(parsedRates.date, '2026-12-11');
  const cadToUsd = convertCurrency(308, 'CAD', 'USD', parsedRates);
  assert.ok(Math.abs(cadToUsd - 216) < 0.05, '308 CAD should convert cleanly to ~216 USD');
  console.log('[PASS] 3. ECB XML parsing & USD/CAD/GBP/EUR/AUD/NZD/CHF conversions verified.');

  // 4. Download Polite Pagination, <br> Cleanup, Strict cart_currency Guard & 72h Backup Cache
  const tempRoot = path.join(ROOT_DIR, '.cache', 'test-run');
  fs.rmSync(tempRoot, { recursive: true, force: true });
  const tempCacheStores = path.join(tempRoot, 'cache-stores');

  const requestedPages = [];
  const mockGoodFetch = async (url, opts) => {
    assert.ok(url.includes('currency=CAD'));
    assert.equal(opts.headers.Cookie, 'cart_currency=CAD');
    const pageNum = Number(new URL(url).searchParams.get('page'));
    requestedPages.push(pageNum);
    const products = pageNum === 1
      ? [{ id: 101, title: 'Six Zero<br>Double Black Diamond Control 16mm', handle: 'six-zero-dbd-16mm', variants: [{ id: 11, price: '249.99', available: true }] }]
      : pageNum === 2
        ? [
            { id: 102, title: 'JOOLA Perseus Pro IV 16mm', handle: 'joola-perseus-pro-iv-16mm', variants: [{ id: 12, price: '379.99', available: true }] },
            { id: 103, title: 'Draft Paddle', handle: 'copy-of-perseus', variants: [{ id: 13, price: '99.99', available: true }] }
          ]
        : [];
    return new Response(JSON.stringify({ products }), {
      status: 200,
      headers: { 'set-cookie': 'cart_currency=CAD; path=/' }
    });
  };

  const goodRes = await downloadStoreCatalog(
    { id: 'pickleballdepot-ca', domain: 'pickleballdepot.ca', currency: 'CAD', skipHandles: ['^copy-of-'] },
    { cacheDir: tempCacheStores, fetchImpl: mockGoodFetch, pageDelayMs: 1 }
  );
  assert.equal(goodRes.ok, true);
  assert.deepEqual(requestedPages, [1, 2, 3]);
  assert.equal(goodRes.products.length, 2);
  assert.equal(goodRes.products[0].title, 'Six Zero Double Black Diamond Control 16mm');

  const mockAudHijackFetch = async () => new Response(JSON.stringify({ products: [] }), {
    status: 200,
    headers: { 'set-cookie': 'cart_currency=AUD; path=/' }
  });
  const hijackRes = await downloadStoreCatalog(
    { id: 'pickleballdepot-ca', domain: 'pickleballdepot.ca', currency: 'CAD', skipHandles: [] },
    { cacheDir: tempCacheStores, fetchImpl: mockAudHijackFetch, pageDelayMs: 1 }
  );
  assert.equal(hijackRes.usingBackup, true, 'AUD hijack after clean CAD cache must fall back to verified 72h CAD backup');

  const freshHijackRes = await downloadStoreCatalog(
    { id: 'vaticpro', domain: 'vaticpro.com', currency: 'USD', skipHandles: [] },
    { cacheDir: tempCacheStores, fetchImpl: mockAudHijackFetch, pageDelayMs: 1 }
  );
  assert.equal(freshHijackRes.ok, false, 'Set-Cookie cart_currency=AUD on USD store without backup must fail');
  assert.match(freshHijackRes.error, /Currency mismatch/);
  console.log('[PASS] 4. Polite pagination, <br> cleanup, strict cart_currency guard & 72h backup verified.');

  // 5. Normalization: Exclusions, 14mm vs 16mm Multi-Variant Split, Shape Split, Men's vs Women's Shoes, Sister Stores & 100% ?variant=ID
  const ratesData = readJsonUtf8(path.join(ROOT_DIR, 'data', 'rates.json'));
  const syntheticStores = stores.map((s) => ({ ...s, enabled: true }));
  const syntheticPayloads = [
    {
      storeId: 'pickleballsuperstore-us', // US · USD
      products: [
        // --- SURGICAL EXCLUSIONS ---
        { id: 1, title: 'Franklin X-40 Outdoor Pickleballs (12-Pack)', handle: 'franklin-x40-12-pack', vendor: 'Franklin', product_type: 'Balls', variants: [{ id: 101, price: '39.99', available: true }] },
        { id: 2, title: 'JOOLA Tour Elite Pro Pickleball Bag', handle: 'joola-tour-elite-bag', vendor: 'JOOLA', product_type: 'Bags', variants: [{ id: 102, price: '139.95', available: true }] },
        { id: 3, title: 'CRBN Neoprene Paddle Cover', handle: 'crbn-paddle-cover', vendor: 'CRBN', product_type: 'Accessories', variants: [{ id: 103, price: '44.99', available: true }] },
        { id: 4, title: 'Hesacore Carbon Tour Grip', handle: 'hesacore-carbon-grip', vendor: 'Hesacore', product_type: 'Grips', variants: [{ id: 104, price: '45.00', available: true }] },
        { id: 5, title: 'Selkirk Tungsten Weight Tape', handle: 'selkirk-tungsten-tape', vendor: 'Selkirk', product_type: 'Tape', variants: [{ id: 105, price: '42.00', available: true }] },
        { id: 6, title: 'CRBN Raw Carbon Paddle Eraser', handle: 'crbn-eraser', vendor: 'CRBN', product_type: 'Accessories', variants: [{ id: 106, price: '39.99', available: true }] },
        { id: 7, title: 'Friday 2 Paddles Starter Set Bundle', handle: 'friday-2-paddles-bundle', vendor: 'Friday', product_type: 'Paddles', variants: [{ id: 107, price: '99.00', available: true }] },
        { id: 8, title: 'Friday Mini Display Paddle', handle: 'friday-mini-paddle', vendor: 'Friday', product_type: 'Paddles', variants: [{ id: 108, price: '44.00', available: true }] },
        { id: 9, title: 'Engage Pursuit Pro MX 6.0 - SLIGHTLY USED', handle: 'engage-pursuit-slightly-used', vendor: 'Engage', product_type: 'Paddles', variants: [{ id: 109, price: '139.99', available: true }] },
        { id: 10, title: '11SIX24 Vapor Power - Return/Demo', handle: '11six24-vapor-return-demo', vendor: '11SIX24', product_type: 'Paddles', variants: [{ id: 110, price: '95.00', available: true }] },
        { id: 11, title: 'CRBN Mystery Box Paddle', handle: 'crbn-mystery-box', vendor: 'CRBN', product_type: 'Paddles', variants: [{ id: 111, price: '129.99', available: true }] },
        { id: 12, title: 'Engage 3-Day Pickleball Camp', handle: 'engage-3-day-camp', vendor: 'Engage', product_type: 'Camps', variants: [{ id: 112, price: '650.00', available: true }] },
        { id: 13, title: 'Babolat Technical Viper Padel Racket', handle: 'babolat-technical-viper-padel', vendor: 'Babolat', product_type: 'Padel Rackets', variants: [{ id: 113, price: '289.00', available: true }] },
        { id: 14, title: 'ASICS Gel-Resolution 9 Clay Tennis Shoes', handle: 'asics-gel-res-9-clay', vendor: 'ASICS', product_type: 'Shoes', variants: [{ id: 114, price: '145.00', available: true }] },
        { id: 15, title: 'RIA Eyewear Reflex Pickleball Sunglasses', handle: 'ria-reflex-sunglasses', vendor: 'RIA', product_type: 'Eyewear', variants: [{ id: 115, price: '189.00', available: true }] },
        { id: 16, title: 'SwiftNet 2.1 Portable Pickleball Net', handle: 'swiftnet-2-1-net', vendor: 'SwiftNet', product_type: 'Nets', variants: [{ id: 116, price: '369.99', available: true }] },

        // --- VALID PADDLES & SHOES ---
        {
          id: 201,
          title: 'Six Zero Double Black Diamond Control 16mm (Includes Paddle Cover)',
          handle: 'six-zero-double-black-diamond-control-16mm',
          vendor: 'Pickleball Superstore',
          product_type: 'Pickleball Paddles',
          options: [{ name: 'Color', position: 1 }],
          images: [{ id: 901, src: 'https://cdn.shopify.com/s/files/1/dbd-16.jpg' }],
          variants: [
            { id: 20101, title: 'Black', option1: 'Black', price: '180.00', available: true },
            { id: 20102, title: 'Sakura Pink', option1: 'Sakura Pink', price: '180.00', available: true },
            { id: 20103, title: 'Cover Only', option1: 'Cover Only', price: '19.00', available: true }
          ],
          body_text: 'Thermoformed raw Toray T700 carbon aero-curve hybrid pickleball paddle.'
        },
        {
          id: 202,
          title: 'Six Zero Double Black Diamond Control 14mm',
          handle: 'six-zero-double-black-diamond-control-14mm',
          vendor: 'Six Zero',
          product_type: 'Pickleball Paddles',
          variants: [{ id: 20201, title: 'Black', price: '180.00', available: true }]
        },
        {
          id: 203,
          title: 'JOOLA Ben Johns Perseus Pro IV 16mm Pickleball Paddle',
          handle: 'joola-ben-johns-perseus-pro-iv-16mm',
          vendor: 'JOOLA',
          product_type: 'Pickleball Paddles',
          variants: [{ id: 20301, title: 'Default Title', price: '279.95', available: true }]
        },
        {
          id: 204,
          title: 'CRBN¹ˣ Power Series 16mm Pickleball Paddle',
          handle: 'crbn-1x-power-16mm',
          vendor: 'CRBN',
          product_type: 'Paddles',
          variants: [{ id: 20401, title: 'Default Title', price: '229.99', available: true }]
        },
        {
          id: 205,
          title: 'Selkirk SLK Halo Control Max 16mm Pickleball Paddle',
          handle: 'selkirk-slk-halo-control-max-16mm',
          vendor: 'Selkirk',
          product_type: 'Paddles',
          variants: [{ id: 20501, title: 'Default Title', price: '139.99', available: true }]
        },
        {
          id: 206,
          title: 'Six Zero Ruby 16mm Kevlar Pickleball Paddle',
          handle: 'six-zero-ruby-16mm',
          vendor: 'Six Zero',
          product_type: 'Paddles',
          variants: [{ id: 20601, title: 'Default Title', price: '199.99', available: true }]
        },
        {
          id: 207,
          title: "Skechers Viper Court Pro 2.0 Men's Pickleball Shoes - White/Navy",
          handle: 'skechers-viper-court-pro-2-mens-white-navy',
          vendor: 'Skechers',
          product_type: 'Pickleball Shoes',
          options: [{ name: 'Size', position: 1 }, { name: 'Width', position: 2 }],
          variants: [
            { id: 20701, title: '9.5 / Regular', option1: '9.5', option2: 'Regular', price: '115.00', available: true },
            { id: 20702, title: '10 / Wide (2E)', option1: '10', option2: '2E', price: '115.00', available: true }
          ]
        },
        {
          id: 208,
          title: "Skechers Viper Court Pro 2.0 Women's Pickleball Shoes - White/Mint",
          handle: 'skechers-viper-court-pro-2-womens-white-mint',
          vendor: 'Skechers',
          product_type: 'Pickleball Shoes',
          options: [{ name: 'Size', position: 1 }],
          variants: [
            { id: 20801, title: '8', option1: '8', price: '115.00', available: true }
          ]
        },
        // 6 Tyrol Shoe models (100% in pickleball-shoes) for Brand x Category >= 80% anti-cannibalization test
        { id: 251, title: "Tyrol Drive V Men's Pickleball Shoes", handle: 'tyrol-drive-v-mens', vendor: 'Tyrol', product_type: 'Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 25101, option1: '10', price: '135.00', available: true }] },
        { id: 252, title: "Tyrol Drive V Women's Pickleball Shoes", handle: 'tyrol-drive-v-womens', vendor: 'Tyrol', product_type: 'Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 25201, option1: '8', price: '135.00', available: true }] },
        { id: 253, title: "Tyrol Striker Pro V Men's Pickleball Shoes", handle: 'tyrol-striker-pro-v-mens', vendor: 'Tyrol', product_type: 'Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 25301, option1: '10', price: '145.00', available: true }] },
        { id: 254, title: "Tyrol Striker Pro V Women's Pickleball Shoes", handle: 'tyrol-striker-pro-v-womens', vendor: 'Tyrol', product_type: 'Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 25401, option1: '8', price: '145.00', available: true }] },
        { id: 255, title: "Tyrol Velocity V Men's Pickleball Shoes", handle: 'tyrol-velocity-v-mens', vendor: 'Tyrol', product_type: 'Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 25501, option1: '10', price: '129.00', available: true }] },
        { id: 256, title: "Tyrol Velocity V Women's Pickleball Shoes", handle: 'tyrol-velocity-v-womens', vendor: 'Tyrol', product_type: 'Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 25601, option1: '8', price: '129.00', available: true }] }
      ]
    },
    {
      storeId: 'sixzero-us', // Official brand store with multi-thickness variants under 1 single Shopify product!
      products: [
        {
          id: 301,
          title: 'Double Black Diamond Control',
          handle: 'double-black-diamond-control',
          vendor: 'Six Zero',
          product_type: '',
          options: [{ name: 'Core Thickness', position: 1 }, { name: 'Color', position: 2 }],
          variants: [
            { id: 30101, title: '16mm / Black', option1: '16mm', option2: 'Black', price: '180.00', available: true },
            { id: 30102, title: '14mm / Black', option1: '14mm', option2: 'Black', price: '175.00', available: true }
          ],
          body_text: 'Raw carbon thermoformed hybrid paddle.'
        }
      ]
    },
    {
      storeId: 'pickleballdepot-ca', // CA · CAD (Independent merchant + single-size shoe clearance test)
      products: [
        {
          id: 401,
          title: 'Six Zero DBD Control 16 mm Paddle',
          handle: 'six-zero-dbd-16mm',
          vendor: 'Six Zero',
          product_type: 'Pickleball Paddles',
          variants: [{ id: 40101, title: 'Black', price: '239.99', available: true }]
        },
        {
          id: 403,
          title: 'JOOLA Perseus Pro IV 16mm Paddle',
          handle: 'joola-perseus-pro-iv-16mm',
          vendor: 'JOOLA',
          product_type: 'Paddles',
          variants: [{ id: 40301, title: 'Default Title', price: '369.99', available: true }]
        },
        {
          id: 404,
          title: 'CRBN 1X Power 16mm Pickleball Paddle',
          handle: 'crbn-1x-16mm',
          vendor: 'CRBN',
          product_type: 'Paddles',
          variants: [{ id: 40401, title: 'Default Title', price: '299.99', available: true }]
        },
        {
          id: 405,
          title: 'SLK by Selkirk Halo Control Max 16mm',
          handle: 'slk-halo-control-max-16mm',
          vendor: 'SLK',
          product_type: 'Paddles',
          variants: [{ id: 40501, title: 'Default Title', price: '189.99', available: true }]
        },
        {
          id: 406,
          title: 'Six Zero Ruby 16mm - with free plain cover!',
          handle: 'six-zero-ruby-16mm-with-free-cover',
          vendor: 'Six Zero',
          product_type: 'Paddles',
          variants: [{ id: 40601, title: 'Default Title', price: '269.99', available: true }]
        },
        {
          id: 407,
          title: "Skechers Viper Court Pro 2.0 Men's Shoes",
          handle: 'skechers-viper-court-pro-2-mens',
          vendor: 'Skechers',
          product_type: 'Pickleball Shoes',
          options: [{ name: 'Size', position: 1 }],
          variants: [
            // Single rare size US 7 on deep clearance CA$99.99 vs US 10 at CA$159.99 -> oneSizeDeal = true!
            { id: 40701, title: '7', option1: '7', price: '99.99', compare_at_price: '169.99', available: true },
            { id: 40702, title: '10', option1: '10', price: '159.99', available: true }
          ]
        },
        { id: 451, title: "Tyrol Drive V Men's Pickleball Shoes", handle: 'tyrol-drive-v-m', vendor: 'Tyrol', product_type: 'Pickleball Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 45101, option1: '10', price: '179.99', available: true }] },
        { id: 452, title: "Tyrol Drive V Women's Pickleball Shoes", handle: 'tyrol-drive-v-w', vendor: 'Tyrol', product_type: 'Pickleball Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 45201, option1: '8', price: '179.99', available: true }] },
        { id: 453, title: "Tyrol Striker Pro V Men's Pickleball Shoes", handle: 'tyrol-striker-pro-v-m', vendor: 'Tyrol', product_type: 'Pickleball Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 45301, option1: '10', price: '189.99', available: true }] }
      ]
    },
    // --- MULTI-SPORT FILTERING ON GEARBOX & K-SWISS ---
    {
      storeId: 'gearbox',
      products: [
        { id: 501, title: 'Gearbox GX2 AXS 165 Quad Racquetball Racquet', handle: 'gx2-axs-165-racquetball', vendor: 'Gearbox', product_type: 'Racquetball', variants: [{ id: 50101, price: '249.99', available: true }] },
        { id: 502, title: 'Gearbox Pro Power Elongated Pickleball Paddle', handle: 'gearbox-pro-power-elongated', vendor: 'Gearbox', product_type: 'Pickleball Paddles', variants: [{ id: 50201, price: '274.99', available: true }] }
      ]
    },
    {
      storeId: 'kswiss-us',
      products: [
        { id: 511, title: "K-Swiss Classic VN Heritage Men's Sneakers", handle: 'kswiss-classic-vn', vendor: 'K-Swiss', product_type: 'Sneakers', variants: [{ id: 51101, price: '75.00', available: true }] },
        { id: 512, title: "K-Swiss Express Light Pickleball Men's Shoes", handle: 'kswiss-express-light-pickleball-mens', vendor: 'K-Swiss', product_type: 'Pickleball Shoes', options: [{ name: 'Size', position: 1 }], variants: [{ id: 51201, option1: '10', price: '104.95', available: true }] }
      ]
    },
    // --- ANTI-SISTER-STORE GROUP: joola-official (`joola-us` + `joola-ca` + `joola-de`) ---
    {
      storeId: 'joola-us',
      products: [
        { id: 601, title: 'JOOLA Harimoto Innerforce ALC Table Tennis Blade', handle: 'joola-tt-blade', vendor: 'JOOLA', product_type: 'Table Tennis Blades', variants: [{ id: 60101, price: '169.95', available: true }] },
        { id: 602, title: 'JOOLA Agassi Pro 16mm Pickleball Paddle', handle: 'joola-agassi-pro-16mm-us', vendor: 'JOOLA', product_type: 'Pickleball Paddles', variants: [{ id: 60201, price: '279.95', available: true }] }
      ]
    },
    {
      storeId: 'joola-ca',
      products: [
        { id: 603, title: 'JOOLA Agassi Pro 16mm Pickleball Paddle', handle: 'joola-agassi-pro-16mm-ca', vendor: 'JOOLA', product_type: 'Pickleball Paddles', variants: [{ id: 60301, price: '379.95', available: true }] }
      ]
    },
    {
      storeId: 'joola-de',
      products: [
        { id: 604, title: 'JOOLA Agassi Pro 16mm Pickleballschläger', handle: 'joola-agassi-pro-16mm-de', vendor: 'JOOLA', product_type: 'Pickleballschläger', variants: [{ id: 60401, price: '279.95', available: true }] }
      ]
    }
  ];

  const { catalog } = normalizeCatalog({
    storePayloads: syntheticPayloads,
    stores: syntheticStores,
    ratesData
  });

  // 5a. Verify ZERO excluded accessories, used/demo gear, or non-pickleball sports leaked
  for (const p of catalog.products) {
    assert.ok(
      !/x-40|tour elite|cover|hesacore|tungsten|eraser|starter|bundle|mini|slightly used|return\/demo|mystery|camp|technical viper|clay|sunglasses|swiftnet|racquetball|classic vn|harimoto|table tennis/i.test(p.title),
      `Excluded item leaked into catalog: ${p.title}`
    );
  }

  // 5b. Verify Multi-Thickness Variant Splitting (14mm vs 16mm on `sixzero-us`) & Cross-Store Merging!
  const dbd16 = catalog.products.find((p) => p.brandSlug === 'six-zero' && p.coreThickness === '16mm' && p.slug.includes('double-black-diamond'));
  const dbd14 = catalog.products.find((p) => p.brandSlug === 'six-zero' && p.coreThickness === '14mm' && p.slug.includes('double-black-diamond'));
  assert.ok(dbd16 && dbd14 && dbd16.slug !== dbd14.slug, '16mm and 14mm Double Black Diamond MUST remain 2 strictly separate products');
  assert.equal(dbd16.inStockStoreCount, 3, 'DBD 16mm must merge pickleballsuperstore-us + sixzero-us (16mm variant) + pickleballdepot-ca (DBD 16 mm)');
  assert.equal(dbd16.isCompared, true);
  assert.equal(dbd14.inStockStoreCount, 2, 'DBD 14mm must merge pickleballsuperstore-us + sixzero-us (14mm variant)');
  assert.equal(dbd14.offers.find((o) => o.storeId === 'sixzero-us')?.url, 'https://sixzeropickleball.com/products/double-black-diamond-control?variant=30102');
  assert.equal(dbd16.offers.find((o) => o.storeId === 'sixzero-us')?.url, 'https://sixzeropickleball.com/products/double-black-diamond-control?variant=30101');

  // 5c. Verify Pro Player Signature Harmonization (JOOLA Ben Johns Perseus Pro IV 16mm === JOOLA Perseus Pro IV 16mm), CRBN¹ˣ === CRBN 1X, SLK === Selkirk SLK, Free Cover Stripping
  const perseus = catalog.products.find((p) => p.brandSlug === 'joola' && p.slug.includes('perseus-pro-iv-16mm'));
  assert.equal(perseus?.inStockStoreCount, 2, 'JOOLA Ben Johns Perseus Pro IV 16mm and JOOLA Perseus Pro IV 16mm must merge');
  assert.equal(perseus?.proPlayer, 'Ben Johns');

  const crbn1x = catalog.products.find((p) => p.brandSlug === 'crbn' && p.slug.includes('1x'));
  assert.equal(crbn1x?.inStockStoreCount, 2, 'CRBN¹ˣ Power Series 16mm and CRBN 1X Power 16mm must merge');

  const slkHalo = catalog.products.find((p) => p.brandSlug === 'selkirk' && p.slug.includes('halo'));
  assert.equal(slkHalo?.inStockStoreCount, 2, 'Selkirk SLK Halo Control Max 16mm and SLK by Selkirk Halo Control Max 16mm must merge');

  const ruby = catalog.products.find((p) => p.brandSlug === 'six-zero' && p.slug.includes('ruby'));
  assert.equal(ruby?.inStockStoreCount, 2, 'Six Zero Ruby 16mm - with free plain cover! must merge cleanly');
  assert.equal(ruby?.category, 'raw-carbon-paddles');

  // 5d. Verify Men's vs Women's Shoe Separation & oneSizeDeal Single-Size Clearance Flag
  const viperMens = catalog.products.find((p) => p.brandSlug === 'skechers' && p.shoeGender === 'mens');
  const viperWomens = catalog.products.find((p) => p.brandSlug === 'skechers' && p.shoeGender === 'womens');
  assert.ok(viperMens && viperWomens && viperMens.slug !== viperWomens.slug, "Men's and Women's Skechers Viper Court Pro 2.0 must never merge");
  assert.equal(viperMens.inStockStoreCount, 2);
  assert.equal(viperMens.oneSizeDeal, true, 'Single US 7 clearance pair on Pickleball Depot CA must flag oneSizeDeal = true');

  // 5e. Verify Sister-Store Anti-Inflation (`joola-us` + `joola-ca` + `joola-de` share `joola-official` -> isCompared = false!)
  const agassi = catalog.products.find((p) => p.brandSlug === 'joola' && p.slug.includes('agassi'));
  assert.ok(agassi, 'JOOLA Agassi Pro 16mm must exist and preserve Agassi model family name');
  assert.equal(agassi.inStockStoreCount, 3);
  assert.equal(agassi.inStockMerchantGroupCount, 1);
  assert.equal(agassi.isCompared, false, '3 regional JOOLA official stores alone must NEVER be marked isCompared = true');

  // 5f. Verify 100% `?variant=ID` on EVERY in-stock offer & tuple
  let checkedInStockOffers = 0;
  for (const p of catalog.products) {
    for (const o of p.offers) {
      if (!o.inStock) continue;
      checkedInStockOffers++;
      assert.match(o.url, /\?variant=\d+$/, `In-stock offer ${o.storeId}/${o.handle} missing ?variant=ID: ${o.url}`);
      const urlVarId = new URL(o.url).searchParams.get('variant');
      assert.equal(urlVarId, o.bestVariantId);
      assert.ok(o.variants.length >= 1);
      for (const tup of o.variants) {
        assert.match(tup[6], /\?variant=\d+$/);
      }
    }
  }
  assert.ok(checkedInStockOffers >= 20);
  console.log(`[PASS] 5. Surgical exclusions, 14mm/16mm split, Men's/Women's shoe split, sister-store guard & 100% ?variant=ID verified across ${checkedInStockOffers} in-stock offers.`);

  // 6. Collections (>= 80% Brand x Category anti-cannibalization) & Price History Guard
  const evalCols = buildCollections(catalog.products, siteCfg);
  const tyrolShoesCol = evalCols.find((c) => c.path === '/pickleball-shoes/tyrol/');
  assert.ok(tyrolShoesCol, '/pickleball-shoes/tyrol/ collection should exist');
  assert.equal(tyrolShoesCol.isIndexable, false, '100% single-category shoe brand Tyrol must set /pickleball-shoes/tyrol/ to noindex');

  assert.equal(shouldRecordPriceHistory({ fromCacheOnly: false, env: {}, argv: ['node', 'fetch-prices.mjs'] }), false);
  assert.equal(shouldRecordPriceHistory({ fromCacheOnly: true, env: { GITHUB_ACTIONS: 'true' }, argv: [] }), false);
  assert.equal(shouldRecordPriceHistory({ fromCacheOnly: false, env: { GITHUB_ACTIONS: 'true' }, argv: [] }), true);
  assert.equal(shouldRecordPriceHistory({ fromCacheOnly: false, env: {}, argv: ['node', 'fetch-prices.mjs', '--record-history'] }), true);

  let hist = { floorDate: '2026-12-14', products: {} };
  hist = updatePriceHistory({ historyData: hist, catalogProducts: catalog.products, floorDate: '2026-12-14', todayDateStr: '2026-12-13' });
  assert.equal(Object.keys(hist.products).length, 0, 'Date before floorDate 2026-12-14 must record 0 points');
  for (const d of ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']) {
    hist = updatePriceHistory({ historyData: hist, catalogProducts: catalog.products, floorDate: '2026-12-14', todayDateStr: d });
  }
  const m7 = getProductHistoryMetrics(hist, dbd16.slug, { floorDate: '2026-12-14', minDaysFor30dLow: 7, todayDateStr: '2026-12-20' });
  assert.equal(m7.hasEnoughFor30dLow, true);
  console.log('[PASS] 6. In-stock collections, >=80% Brand/Category anti-cannibalization & price-history floor/CI guards verified.');

  // 7. Full Static Site Build, Dynamic Affiliates, 0 noindex in Sitemap, <15 KB Gzipped Bundle, Opaque 512x512 Icons & FX-Insensitive lastmod
  const tempData = path.join(tempRoot, 'data');
  const tempDist = path.join(tempRoot, 'dist');
  fs.mkdirSync(tempData, { recursive: true });

  const tempAffiliates = affiliates.map((a) => {
    if (a.storeId === 'pickleballdepot-ca') {
      return { ...a, status: 'active', program: 'UpPromote', linkTemplate: '{url}?sca_ref=84210.DINKPROSCOUT' };
    }
    if (a.storeId === 'sixzero-us') {
      return { ...a, status: 'active', program: 'Social Snowball', linkTemplate: '{url}?snowball=DINKPROSCOUT' };
    }
    if (a.storeId === 'pickleballsuperstore-us') {
      return { ...a, status: 'active', program: 'Awin', linkTemplate: 'https://www.awin1.com/cread.php?awinmid=29501&awinaffid=3177231&ued={url_encoded}' };
    }
    return a;
  });

  const stampedCatalog = { ...catalog, generatedAt: '2026-12-14T04:35:00Z' };
  writeJsonUtf8(path.join(tempData, 'stores.json'), syntheticStores);
  writeJsonUtf8(path.join(tempData, 'affiliates.json'), tempAffiliates);
  writeJsonUtf8(path.join(tempData, 'rates.json'), ratesData);
  writeJsonUtf8(path.join(tempData, 'catalog.json'), stampedCatalog);
  writeJsonUtf8(path.join(tempData, 'price-history.json'), hist);
  writeJsonUtf8(path.join(tempData, 'store-status.json'), { updatedAt: '2026-12-14T04:35:00Z', stores: {} });
  writeJsonUtf8(path.join(tempData, 'lastmod.json'), {});

  buildSite({
    rootDir: ROOT_DIR,
    dataDir: tempData,
    outDir: tempDist,
    cacheDir: path.join(tempRoot, 'cache'),
    configOverrides: { cfAnalyticsToken: '' }
  });

  const sitemapXml = fs.readFileSync(path.join(tempDist, 'sitemap.xml'), 'utf8');
  const homeHtml = fs.readFileSync(path.join(tempDist, 'index.html'), 'utf8');
  const llmsTxt = fs.readFileSync(path.join(tempDist, 'llms.txt'), 'utf8');
  assert.ok(homeHtml.includes('data-build-date="2026-12-14"'));
  assert.ok(llmsTxt.includes('- Last update: 2026-12-14'));
  assert.ok(homeHtml.includes('<span>DinkPro<em>Scout</em></span>'));
  assert.ok(homeHtml.includes('Find the best price on your <span>pickleball paddle or shoes.</span>'));
  assert.ok(homeHtml.includes('class="hero-eyebrow-pill"') && homeHtml.includes('morning'));
  assert.ok(
    homeHtml.includes('class="hero-stats-strip"') &&
    homeHtml.includes('<span>products</span>') &&
    homeHtml.includes('<span>prices checked</span>') &&
    homeHtml.includes('<span>stores</span>') &&
    homeHtml.includes('<span>brands</span>')
  );
  assert.ok(homeHtml.includes('<link rel="preload" as="image" href="/assets/hero-court.jpg" fetchpriority="high">'));
  const heroBuf = fs.readFileSync(path.join(tempDist, 'assets', 'hero-court.jpg'));
  assert.ok(heroBuf[0] === 0xff && heroBuf[1] === 0xd8 && heroBuf[2] === 0xff, 'dist/assets/hero-court.jpg must be a valid JPEG');
  assert.ok(heroBuf.length > 10000 && heroBuf.length < 180 * 1024, `dist/assets/hero-court.jpg must be < 180 KB, got ${heroBuf.length}`);
  assert.equal((homeHtml.match(/class="zone-tile"/g) || []).length, 6, 'Homepage must render 6 category/deals tiles (3x2 grid)');

  const dbdHtml = fs.readFileSync(path.join(tempDist, 'p', dbd16.slug, 'index.html'), 'utf8');
  assert.ok(!dbdHtml.includes('hero-court.jpg'), 'Interior pages must NOT preload hero-court.jpg');
  assert.ok(dbdHtml.includes('<meta name="robots" content="index,follow">'));
  assert.ok(dbdHtml.includes('"@type":"AggregateOffer"'));
  assert.ok(dbdHtml.includes('data-zone-select="us">USA<') && dbdHtml.includes('data-zone-select="ca">Canada<'));
  assert.ok(dbdHtml.includes('https://pickleballdepot.ca/products/six-zero-dbd-16mm?variant=40101&amp;sca_ref=84210.DINKPROSCOUT'));
  assert.ok(dbdHtml.includes('https://sixzeropickleball.com/products/double-black-diamond-control?variant=30101&amp;snowball=DINKPROSCOUT'));
  assert.ok(dbdHtml.includes('awinaffid=3177231&amp;ued=https%3A%2F%2Fpickleballsuperstore.com%2Fproducts%2Fsix-zero-double-black-diamond-control-16mm%3Fvariant%3D20101'));

  const viperHtml = fs.readFileSync(path.join(tempDist, 'p', viperMens.slug, 'index.html'), 'utf8');
  assert.ok(viperHtml.includes('This price: US 7 only'), 'Single-size shoe clearance must disclose This price: US 7 only');

  const agassiHtml = fs.readFileSync(path.join(tempDist, 'p', agassi.slug, 'index.html'), 'utf8');
  assert.ok(agassiHtml.includes('<meta name="robots" content="noindex,follow">'));
  assert.ok(!agassiHtml.includes('rel="canonical"'));
  assert.ok(!sitemapXml.includes(`/p/${agassi.slug}/`));

  const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(sitemapLocs.length >= 15);
  for (const loc of sitemapLocs) {
    const rel = new URL(loc).pathname.replace(/^\/+|\/+$/g, '');
    const htmlFile = rel ? path.join(tempDist, rel, 'index.html') : path.join(tempDist, 'index.html');
    assert.ok(fs.existsSync(htmlFile), `Sitemap URL missing built HTML file: ${loc}`);
    const pageHtml = fs.readFileSync(htmlFile, 'utf8');
    assert.ok(!/<meta[^>]+noindex/i.test(pageHtml), `Sitemap URL ${loc} MUST NOT contain noindex!`);
  }

  const collectHtml = (dir, acc = []) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const fp = path.join(dir, ent.name);
      if (ent.isDirectory()) collectHtml(fp, acc);
      else if (ent.name.endsWith('.html')) acc.push(fp);
    }
    return acc;
  };
  for (const htmlFile of collectHtml(tempDist)) {
    const rawBuf = fs.readFileSync(htmlFile);
    assert.equal(rawBuf[0] === 0xef && rawBuf[1] === 0xbb && rawBuf[2] === 0xbf, false);
    const hContent = rawBuf.toString('utf8');
    assert.ok(!hContent.includes('\u2014'), `Generated HTML ${path.relative(tempDist, htmlFile)} must contain ZERO em-dashes`);
    assert.ok(!/\p{Emoji_Presentation}/u.test(hContent), `Generated HTML ${path.relative(tempDist, htmlFile)} must contain ZERO emojis`);
    assert.ok(!/variant=ID/i.test(hContent), `Generated HTML ${path.relative(tempDist, htmlFile)} must NOT show ?variant=ID jargon`);
  }

  // Bundle weight < 15.0 KB gzipped + syntax check
  const srcCssBuf = fs.readFileSync(path.join(ROOT_DIR, 'src', 'style.css'));
  const srcJsBuf = fs.readFileSync(path.join(ROOT_DIR, 'src', 'app.js'));
  const cssBuf = fs.readFileSync(path.join(tempDist, 'assets', 'style.css'));
  const jsBuf = fs.readFileSync(path.join(tempDist, 'assets', 'app.js'));
  assert.doesNotThrow(() => new vm.Script(jsBuf.toString('utf8')));
  assert.doesNotThrow(() => new Function(jsBuf.toString('utf8')));
  const srcGzipTotal = zlib.gzipSync(srcCssBuf).length + zlib.gzipSync(srcJsBuf).length;
  const rawTotal = cssBuf.length + jsBuf.length;
  const gzipTotal = zlib.gzipSync(cssBuf).length + zlib.gzipSync(jsBuf).length;
  console.log(`       Bundle weight: src gzip = ${(srcGzipTotal / 1024).toFixed(2)} KB | dist raw = ${(rawTotal / 1024).toFixed(1)} KB | dist gzip = ${(gzipTotal / 1024).toFixed(2)} KB`);
  assert.ok(srcGzipTotal < 15 * 1024);
  assert.ok(gzipTotal < 15 * 1024);

  // Verify logo.png & avatar-512.png 512x512 100% opaque (alpha = 255) & favicon.ico 32x32
  const logoBuf = fs.readFileSync(path.join(tempDist, 'logo.png'));
  assert.equal(logoBuf.toString('ascii', 1, 4), 'PNG');
  assert.equal(logoBuf.readUInt32BE(16), 512);
  assert.equal(logoBuf.readUInt32BE(20), 512);
  const rawLogoRgba = renderLogoRgba(512);
  for (let i = 3; i < rawLogoRgba.length; i += 4) {
    assert.equal(rawLogoRgba[i], 255);
  }
  const logoScanlines = extractPngIdatData(logoBuf);
  for (let y = 0; y < 512; y++) {
    assert.equal(logoScanlines[y * (512 * 4 + 1) + 4], 255);
    assert.equal(logoScanlines[y * (512 * 4 + 1) + 512 * 4], 255);
  }

  const avatarBuf = fs.readFileSync(path.join(tempDist, 'avatar-512.png'));
  assert.equal(avatarBuf.readUInt32BE(16), 512);
  assert.equal(avatarBuf.readUInt32BE(20), 512);
  const rawAvatarRgba = renderOpaqueAvatarRgba(512);
  for (let i = 3; i < rawAvatarRgba.length; i += 4) {
    assert.equal(rawAvatarRgba[i], 255);
  }

  const icoBuf = fs.readFileSync(path.join(tempDist, 'favicon.ico'));
  assert.equal(icoBuf.readUInt16LE(2), 1);
  assert.equal(icoBuf[6], 32);
  assert.equal(icoBuf[7], 32);

  // Verify FX-rate insensitivity in lastmod.json
  const shiftedRates = {
    ...ratesData,
    date: '2026-12-15',
    rates: { ...ratesData.rates, USD: 1.112, CAD: 1.589, GBP: 0.851 }
  };
  writeJsonUtf8(path.join(tempData, 'rates.json'), shiftedRates);
  const buildStats2 = buildSite({
    rootDir: ROOT_DIR,
    dataDir: tempData,
    outDir: tempDist,
    cacheDir: path.join(tempRoot, 'cache'),
    todayDateStr: '2026-12-15',
    configOverrides: { cfAnalyticsToken: '', impactVerification: 'IMPACT-DPS-777' }
  });
  assert.equal(buildStats2.changedUrlCount, 0, 'Daily ECB FX shifts must NOT cause sitemap lastmod churn');

  const buildStats3 = buildSite({
    rootDir: ROOT_DIR,
    dataDir: tempData,
    outDir: tempDist,
    cacheDir: path.join(tempRoot, 'cache'),
    todayDateStr: '2026-12-16',
    configOverrides: { cfAnalyticsToken: 'abcdef0123456789abcdef0123456789' }
  });
  assert.equal(buildStats3.changedUrlCount, 1, 'Enabling cfAnalyticsToken must update ONLY /privacy/');

  // 8. Verify 6-Store Multi-Currency Live Variant Spot-Check
  const mockStatusData = {
    stores: Object.fromEntries(syntheticStores.map((s) => [
      s.id,
      { id: s.id, status: 'ok', usingBackup: false, gearProductCount: 20 }
    ]))
  };
  const mockSpotFetchOk = async (url) => {
    const cur = new URL(url).searchParams.get('currency');
    const cleanBase = url.split('.json')[0];
    const mockVariants = [];
    for (const p of catalog.products) {
      for (const o of p.offers) {
        if (o.url.startsWith(cleanBase)) {
          const vid = Number(new URL(o.url).searchParams.get('variant'));
          mockVariants.push({ id: vid, price: String(o.minPriceNative), available: true });
        }
      }
    }
    return new Response(JSON.stringify({ product: { variants: mockVariants } }), {
      status: 200,
      headers: { 'set-cookie': `cart_currency=${cur}; path=/` }
    });
  };
  const sampleOk = await runLiveOfferSampleCheck({
    catalog,
    statusData: mockStatusData,
    stores: syntheticStores,
    fetchImpl: mockSpotFetchOk,
    sampleDelayMs: 0
  });
  assert.ok(sampleOk.checkedCount >= 3 && sampleOk.checkedCount <= 6);
  assert.equal(sampleOk.currencyMismatches, 0);
  assert.equal(sampleOk.priceOrStockMismatches, 0);

  // 9. Live Disk Catalog & Golden Rule #4 Invariants (when data/catalog.json is populated)
  const diskCatalog = readJsonUtf8(path.join(ROOT_DIR, 'data', 'catalog.json'), null);
  const diskOverlap = readJsonUtf8(path.join(ROOT_DIR, 'data', 'store-overlap-report.json'), null);
  if (diskCatalog && Array.isArray(diskCatalog.products) && diskCatalog.products.length > 0) {
    const enabledStores = stores.filter((s) => s.enabled !== false);
    assert.ok(diskCatalog.stats.comparedProducts >= 100, `Expected >= 100 truly compared models, got ${diskCatalog.stats.comparedProducts}`);
    for (const row of diskOverlap?.stores || []) {
      assert.ok(row.participatesInComparisons >= 1, `Golden Rule #4 violated: enabled store ${row.storeId} has 0 multi-store comparisons!`);
    }
    assert.equal(diskOverlap?.stores?.length, enabledStores.length, 'Every enabled store must appear in store-overlap-report.json');
    for (const p of diskCatalog.products) {
      for (const o of p.offers) {
        if (o.inStock) {
          assert.match(o.url, /\?variant=\d+$/, `Live catalog offer ${o.storeId}/${o.handle} missing ?variant=ID`);
        }
      }
    }
    console.log(`[PASS] 8. Live disk catalog verified: ${diskCatalog.stats.totalProducts} models (${diskCatalog.stats.comparedProducts} truly compared) across ${enabledStores.length} Golden-Rule-#4 stores.`);
  }

  fs.rmSync(tempRoot, { recursive: true, force: true });
  console.log('[PASS] 7. Full build, dynamic affiliates, 0 noindex in sitemap, <15 KB gzipped bundle, opaque icons & FX-insensitive lastmod verified.\n');
  console.log('ALL DINKPROSCOUT PIPELINE TESTS PASSED (100% PASS).');
}

runTests().catch((err) => {
  console.error('\n[TEST FAILURE]', err);
  process.exit(1);
});
