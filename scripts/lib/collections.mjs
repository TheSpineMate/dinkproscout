/**
 * Long-tail search collections for DinkProScout (Power, Hybrid, Control 16mm+, Raw Carbon/Kevlar Paddles + Pickleball Shoes).
 * - Strictly evaluated on IN-STOCK products (`p.inStock`).
 * - Indexation threshold: `totalCount >= collectionMinTotal (6) && comparedCount >= collectionMinCompared (3) && merchantGroups.size >= 2`.
 * - Brand x Category anti-cannibalization: if >= 80% of a brand's catalog sits in one single category, `isIndexable = false`.
 */

const THICKNESS_NOTES = {
  '14mm': 'Thinner 14mm polymer and foam cores rebound faster off the face for crisp hand speed, punch volleys, and put-away pop at the kitchen line.',
  '16mm': 'Plush 16mm cores increase ball dwell time and torsional stability, absorbing pace on third-shot drops, blocks, and defensive resets.'
};

const SHAPE_NOTES = {
  elongated: '16.5-inch by 7.5-inch elongated frames add extra reach on wide dinks, two-handed backhand leverage, and higher tip velocity on drives.',
  hybrid: 'Curved aero-top 16.2-inch to 16.3-inch hybrid paddles lower drag for rapid hand battles while keeping a generous mid-high sweet spot.',
  widebody: 'Classic 16-inch by 8-inch+ widebody paddles maximize twist weight and horizontal forgiveness on off-center blocks at the non-volley zone.'
};

const FACE_NOTES = {
  'raw-carbon': 'Peel-ply textured Toray T700 and raw carbon fiber faces grip the ball cleanly for heavy topspin drives and dipping third-shot drops.',
  kevlar: 'Woven DuPont Kevlar and carbon-aramid hybrid faces combine high spin retention with a slightly softer, more connected impact feel.',
  thermoformed: 'Unibody thermoformed paddles with foam-injected perimeter walls expand the sweet spot edge-to-edge and boost baseline power.',
  'foam-core': 'Next-generation full-foam and propulsion-core paddles built to eliminate honeycomb core crush while maintaining tournament pop.'
};

function getOfferCheapestCombo(offer, d1, d2, d3) {
  if (!offer?.inStock || !Array.isArray(offer.variants)) return null;
  const hits = offer.variants.filter((v) => (
    (!d1 || v[0] === d1) &&
    (!d2 || v[1] === d2) &&
    (!d3 || v[2] === d3)
  ));
  if (hits.length === 0) return null;
  return hits.reduce((best, cur) => (cur[4] < best[4] ? cur : best), hits[0]);
}

export function buildCollections(catalogProducts, config) {
  const categories = config.categories || [];
  const minTotal = config.collectionMinTotal ?? 6;
  const minCompared = config.collectionMinCompared ?? 3;
  const brandMinTotal = config.brandMinTotal ?? 6;

  const specs = [];

  for (const cat of categories) {
    const cid = cat.id;
    const cname = cat.name;
    const isShoeCat = cid === 'pickleball-shoes';

    if (!isShoeCat) {
      // 1. Core Thickness Collections (`14mm`, `16mm`)
      for (const [mmSlug, mmVal, mmLabel] of [
        ['14mm', '14mm', '14mm Core'],
        ['16mm', '16mm', '16mm Core']
      ]) {
        specs.push({
          category: cid,
          slug: mmSlug,
          path: `/${cid}/${mmSlug}/`,
          shortLabel: mmLabel,
          h1Base: `${mmLabel} ${cname}`,
          contextNote: THICKNESS_NOTES[mmVal],
          predicate: (p) => p.category === cid && p.inStock && p.coreThickness === mmVal
        });
      }

      // 2. Paddle Shape Collections (`elongated`, `hybrid-shape`, `widebody`)
      for (const [shSlug, shVal, shLabel] of [
        ['elongated', 'elongated', 'Elongated'],
        ['hybrid-shape', 'hybrid', 'Hybrid Shape'],
        ['widebody', 'widebody', 'Widebody']
      ]) {
        specs.push({
          category: cid,
          slug: shSlug,
          path: `/${cid}/${shSlug}/`,
          shortLabel: shLabel,
          h1Base: `${shLabel} ${cname}`,
          contextNote: SHAPE_NOTES[shVal],
          predicate: (p) => p.category === cid && p.inStock && p.paddleShape === shVal
        });
      }

      // 3. Surface & Construction Collections (`raw-carbon`, `kevlar`, `thermoformed`, `foam-core`)
      for (const [fcSlug, fcField, fcVal, fcLabel] of [
        ['raw-carbon', 'faceMaterial', 'raw-carbon', 'Raw Carbon'],
        ['kevlar', 'faceMaterial', 'kevlar', 'Kevlar Weave'],
        ['thermoformed', 'construction', 'thermoformed', 'Thermoformed'],
        ['foam-core', 'construction', 'foam-core', 'Foam Core']
      ]) {
        specs.push({
          category: cid,
          slug: fcSlug,
          path: `/${cid}/${fcSlug}/`,
          shortLabel: fcLabel,
          h1Base: `${fcLabel} ${cname}`,
          contextNote: FACE_NOTES[fcVal],
          predicate: (p) => p.category === cid && p.inStock && p[fcField] === fcVal
        });
      }
    } else {
      // 4. Pickleball Shoes Divisions & Wide Fit (`mens`, `womens`, `wide-fit`)
      specs.push({
        category: cid,
        slug: 'mens',
        path: `/${cid}/mens/`,
        shortLabel: "Men's Shoes",
        h1Base: "Men's Pickleball Shoes",
        contextNote: "In-stock men's and unisex hard-court pickleball shoes tracked by exact US, UK, and EU size.",
        predicate: (p) => p.category === cid && p.inStock && (p.shoeGender === 'mens' || p.shoeGender === 'unisex')
      });

      specs.push({
        category: cid,
        slug: 'womens',
        path: `/${cid}/womens/`,
        shortLabel: "Women's Shoes",
        h1Base: "Women's Pickleball Shoes",
        contextNote: "Lateral-stability women's pickleball court shoes tracked live by exact in-stock size and width.",
        predicate: (p) => p.category === cid && p.inStock && p.shoeGender === 'womens'
      });

      specs.push({
        category: cid,
        slug: 'wide-fit',
        path: `/${cid}/wide-fit/`,
        shortLabel: 'Wide Fit (2E / 4E)',
        h1Base: 'Wide Fit (2E & 4E) Pickleball Shoes',
        contextNote: 'Roomy toe-box 2E Wide and 4E Extra-Wide pickleball court shoes in stock right now.',
        predicate: (p) => p.category === cid && p.inStock && Array.isArray(p.inStockWidths) && p.inStockWidths.some((w) => w.includes('Wide'))
      });

      // 5. Popular US Shoe Size Collections (`us-8`..`us-12`) with exact variant price & pre-selection
      for (const usNum of ['8', '8.5', '9', '9.5', '10', '10.5', '11', '12']) {
        const sizeLabel = `US ${usNum}`;
        const sizeSlug = `us-${usNum.replace('.', '-')}`;
        specs.push({
          category: cid,
          slug: sizeSlug,
          path: `/${cid}/${sizeSlug}/`,
          shortLabel: `Size ${sizeLabel}`,
          h1Base: `Size ${sizeLabel} Pickleball Shoes`,
          contextNote: `Every shoe below has ${sizeLabel} verified in stock today, sorted by actual ${sizeLabel} variant price.`,
          targetSpecKey: `size:${sizeLabel}`,
          comboFilter: [sizeLabel, '', ''],
          predicate: (p) => p.category === cid && p.inStock && Array.isArray(p.inStockSizes) && p.inStockSizes.includes(sizeLabel)
        });
      }
    }

    // 6. Price Tier Collections in USD (`under-100`, `under-150`, `under-200`, `under-250`)
    const priceTiers = [
      { slug: 'under-100', max: 100, label: 'Under $100', note: `Value carbon paddles and court markdowns in ${cname.toLowerCase()} in stock right now for under $100 USD.` },
      { slug: 'under-150', max: 150, label: 'Under $150', note: `Tournament-approved ${cname.toLowerCase()} priced under $150 USD across verified shops.` },
      { slug: 'under-200', max: 200, label: 'Under $200', note: `Pro-grade ${cname.toLowerCase()} and verified multi-shop deals available under $200 USD.` },
      { slug: 'under-250', max: 250, label: 'Under $250', note: `Flagship ${cname.toLowerCase()} in stock under $250 USD.` }
    ];

    for (const tier of priceTiers) {
      specs.push({
        category: cid,
        slug: tier.slug,
        path: `/${cid}/${tier.slug}/`,
        shortLabel: tier.label,
        h1Base: `${cname} ${tier.label}`,
        contextNote: tier.note,
        predicate: (p) => p.category === cid && p.inStock && p.minPriceUsd <= tier.max
      });
    }
  }

  // 7. Dynamic Brand x Category Collections (`/<category>/<brandSlug>/`)
  const brandAllTotals = new Map();
  const brandInStockTotals = new Map();
  const brandCatPairs = new Map();

  for (const p of catalogProducts) {
    if (!p.brandSlug || p.brandSlug === 'other') continue;
    brandAllTotals.set(p.brandSlug, (brandAllTotals.get(p.brandSlug) || 0) + 1);
    if (p.inStock) {
      brandInStockTotals.set(p.brandSlug, (brandInStockTotals.get(p.brandSlug) || 0) + 1);
    }
    const key = `${p.category}|${p.brandSlug}`;
    if (!brandCatPairs.has(key)) {
      brandCatPairs.set(key, { category: p.category, brand: p.brand, brandSlug: p.brandSlug, allCount: 0, inStockCount: 0 });
    }
    const entry = brandCatPairs.get(key);
    entry.allCount++;
    if (p.inStock) entry.inStockCount++;
  }

  const catNameById = new Map(categories.map((c) => [c.id, c.name]));
  const usedPaths = new Set(specs.map((s) => s.path));

  for (const pair of brandCatPairs.values()) {
    if (pair.inStockCount < 2) continue;
    const colPath = `/${pair.category}/${pair.brandSlug}/`;
    if (usedPaths.has(colPath)) continue;
    usedPaths.add(colPath);
    const cname = catNameById.get(pair.category) || 'Pickleball Gear';
    const cleanCname = /\bpickleball$/i.test(pair.brand) && /^pickleball\s+/i.test(cname)
      ? cname.replace(/^pickleball\s+/i, '')
      : cname;
    specs.push({
      category: pair.category,
      slug: pair.brandSlug,
      path: colPath,
      shortLabel: pair.brand,
      h1Base: `${pair.brand} ${cleanCname}`,
      contextNote: `Compare live prices and in-stock specs on ${pair.brand} ${cleanCname.toLowerCase()} across verified pickleball shops.`,
      isBrandCat: true,
      brandSlug: pair.brandSlug,
      pairAllCount: pair.allCount,
      predicate: (p) => p.category === pair.category && p.brandSlug === pair.brandSlug && p.inStock
    });
  }

  const evaluated = [];

  for (const spec of specs) {
    let matching = catalogProducts.filter((p) => spec.predicate(p));
    if (matching.length === 0) continue;

    const storeIds = new Set();
    const merchantGroups = new Set();
    let comparedCount = 0;
    let minPriceUsd = Infinity;

    if (spec.comboFilter) {
      const [d1, d2, d3] = spec.comboFilter;
      const enriched = [];
      for (const p of matching) {
        const pGroups = new Set();
        let pMinUsd = Infinity;
        for (const o of p.offers || []) {
          const hit = getOfferCheapestCombo(o, d1, d2, d3);
          if (!hit) continue;
          storeIds.add(o.storeId);
          const mg = o.merchantGroup || o.storeId;
          merchantGroups.add(mg);
          pGroups.add(mg);
          if (hit[4] < pMinUsd) pMinUsd = hit[4];
        }
        if (Number.isFinite(pMinUsd)) {
          if (pGroups.size >= 2) comparedCount++;
          if (pMinUsd < minPriceUsd) minPriceUsd = pMinUsd;
          enriched.push({ p, comp: pGroups.size >= 2 ? 1 : 0, groups: pGroups.size, usd: pMinUsd });
        }
      }
      if (enriched.length === 0) continue;
      enriched.sort((a, b) => b.comp - a.comp || b.groups - a.groups || a.usd - b.usd || a.p.title.localeCompare(b.p.title));
      matching = enriched.map((e) => e.p);
    } else {
      for (const p of matching) {
        if (p.isCompared) comparedCount++;
        if (p.minPriceUsd < minPriceUsd) minPriceUsd = p.minPriceUsd;
        for (const o of p.offers || []) {
          if (o.inStock) {
            storeIds.add(o.storeId);
            merchantGroups.add(o.merchantGroup || o.storeId);
          }
        }
      }
    }

    if (!Number.isFinite(minPriceUsd)) continue;

    const totalCount = matching.length;
    let isIndexable = totalCount >= minTotal && comparedCount >= minCompared && merchantGroups.size >= 2;

    if (isIndexable && spec.isBrandCat) {
      const bAll = brandAllTotals.get(spec.brandSlug) || 0;
      const bInSt = brandInStockTotals.get(spec.brandSlug) || 0;
      const ratioAll = bAll > 0 ? (spec.pairAllCount || totalCount) / bAll : 0;
      const ratioInSt = bInSt > 0 ? totalCount / bInSt : 0;
      if ((bAll >= brandMinTotal || bInSt >= brandMinTotal) && (ratioAll >= 0.8 || ratioInSt >= 0.8)) {
        isIndexable = false;
      }
    }

    evaluated.push({
      category: spec.category,
      slug: spec.slug,
      path: spec.path,
      shortLabel: spec.shortLabel,
      h1Base: spec.h1Base,
      contextNote: spec.contextNote,
      targetSpecKey: spec.targetSpecKey || null,
      comboFilter: spec.comboFilter || null,
      products: matching,
      totalCount,
      comparedCount,
      storeCount: storeIds.size,
      merchantGroupCount: merchantGroups.size,
      minPriceUsd,
      isIndexable
    });
  }

  const jaccard = (a, b) => {
    let inter = 0;
    for (const x of a) if (b.has(x)) inter++;
    const union = a.size + b.size - inter;
    return union === 0 ? 0 : inter / union;
  };
  const catInStockSets = new Map();
  for (const cat of categories) {
    catInStockSets.set(cat.id, new Set(catalogProducts.filter((p) => p.category === cat.id && p.inStock).map((p) => p.slug)));
  }
  const acceptedByCat = new Map();
  for (const col of evaluated) {
    if (!col.isIndexable) continue;
    const colSet = new Set(col.products.map((p) => p.slug));
    const catSet = catInStockSets.get(col.category) || new Set();
    const sibs = acceptedByCat.get(col.category) || [];
    if ((catSet.size >= 12 && jaccard(colSet, catSet) >= 0.9) || sibs.some((s) => jaccard(colSet, s) >= 0.9)) {
      col.isIndexable = false;
    } else {
      sibs.push(colSet);
      acceptedByCat.set(col.category, sibs);
    }
  }

  return evaluated;
}
