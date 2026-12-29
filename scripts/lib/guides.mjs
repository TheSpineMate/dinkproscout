import { formatMoney } from './rates.mjs';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function computeStatsForSubset(products) {
  const inStock = products.filter((p) => p.inStock && Number.isFinite(p.minPriceUsd));
  if (inStock.length === 0) {
    return { count: products.length, compared: 0, minUsd: null, medianUsd: null };
  }
  const sortedPrices = inStock.map((p) => p.minPriceUsd).sort((a, b) => a - b);
  const mid = Math.floor(sortedPrices.length / 2);
  const medianUsd = sortedPrices.length % 2 === 0
    ? (sortedPrices[mid - 1] + sortedPrices[mid]) / 2
    : sortedPrices[mid];

  return {
    count: inStock.length,
    compared: inStock.filter((p) => p.isCompared).length,
    minUsd: sortedPrices[0],
    medianUsd: Math.round(medianUsd)
  };
}

function renderTopComparedLinks(products, heading, limit = 4) {
  const compared = products.filter((p) => p.isCompared && !p.oneSizeDeal && !p.isJunior).slice(0, limit);
  const pool = compared.length >= 2 ? compared : products.filter((p) => p.isCompared).slice(0, limit);
  if (pool.length === 0) return '';
  const items = pool.map((p) => (
    `<li><a href="/p/${escapeHtml(p.slug)}/"><strong>${escapeHtml(p.title)}</strong></a> · from <span data-price-amount="${p.minPriceUsd}" data-price-currency="USD">${formatMoney(p.minPriceUsd, 'USD')}</span> (${p.inStockStoreCount} shops in stock)</li>`
  )).join('');
  return `<div class="guide-live-box"><h4>${escapeHtml(heading)}</h4><ul>${items}</ul></div>`;
}

/**
 * Returns 3 hand-written pickleball pro-shop buying guides backed by live DinkProScout catalog numbers.
 * Strictly zero AI filler, zero emojis, and zero em-dashes.
 */
export function buildGuides(catalog, config) {
  const products = catalog?.products || [];
  const totalModels = catalog?.stats?.totalProducts || 0;
  const totalCompared = catalog?.stats?.comparedProducts || 0;
  const storeCount = catalog?.stats?.totalStores || 60;

  const powerPaddles = products.filter((p) => p.category === 'power-paddles');
  const hybridPaddles = products.filter((p) => p.category === 'hybrid-paddles');
  const controlPaddles = products.filter((p) => p.category === 'control-paddles');
  const rawCarbonPaddles = products.filter((p) => p.category === 'raw-carbon-paddles');
  const pickleballShoes = products.filter((p) => p.category === 'pickleball-shoes');

  const statsPower = computeStatsForSubset(powerPaddles);
  const statsHybrid = computeStatsForSubset(hybridPaddles);
  const statsControl = computeStatsForSubset(controlPaddles);
  const statsRaw = computeStatsForSubset(rawCarbonPaddles);
  const statsShoes = computeStatsForSubset(pickleballShoes);

  const fmtStat = (s, fallback = 'checked 2x daily') => (
    s.minUsd != null
      ? `from ${formatMoney(s.minUsd, 'USD')} (median ~${formatMoney(s.medianUsd, 'USD', { wholeIfClean: true })}, ${s.count} in-stock models)`
      : fallback
  );

  return [
    {
      slug: '14mm-vs-16mm-pickleball-paddle-thickness-guide',
      path: '/guides/14mm-vs-16mm-pickleball-paddle-thickness-guide/',
      title: '14mm vs. 16mm Pickleball Paddle Core Thickness Guide (Pop, Reset Dwell Time & Twist Weight)',
      metaTitle: `14mm vs 16mm Pickleball Paddle Guide (Pop, Control & Twist Weight) | ${config.siteName}`,
      metaDescription: `Compare 13mm-14mm vs. 16mm-20mm pickleball paddle cores, understand how thickness changes kitchen resets and hand speed, and check live prices across ${storeCount} shops.`,
      readingMinutes: 5,
      shortSummary: '13mm-14mm pop vs. 16mm-20mm plush kitchen resets',
      summary: 'Why a 2-millimeter core difference changes your third-shot drops and kitchen counters more than any marketing buzzword.',
      faqs: [
        ['Should I choose a 14mm or 16mm pickleball paddle?', 'Choose 16mm if you want easier third-shot drops, plush kitchen resets, and higher off-center twist stability (used by ~75% of all-court players). Pick 14mm if you already have soft hands and want faster reload pop in net firefights.'],
        ['What does thermoformed mean on a pickleball paddle?', 'Thermoformed paddles fuse the carbon face around the edge with foam-injected perimeter walls, increasing pop and edge stability compared to classic cold-pressed paddles.'],
        ['Who benefits from a 20mm thick pickleball core?', 'Control specialists, reset-heavy doubles builders, and players protecting sore elbows get the softest ball pocketing from 19mm-20mm cores.']
      ],
      bodyHtml: `
        <p class="guide-lead">
          Two versions of the exact same paddle family (for example a 14mm and a 16mm Double Black Diamond or Perseus) often cost the same price yet behave like two different instruments at the kitchen line. Inspect our interactive 3D core cutaway below.
        </p>
        <div data-guide-lab="pickleball-core-3d"></div>
        ${totalModels > 0 ? `<p class="guide-stat-callout">Live catalog check: we currently track <strong>${totalModels} pickleball paddle &amp; shoe models</strong> (${totalCompared} compared across 2+ independent merchants) across <strong>${storeCount} shops</strong>.</p>` : ''}

        <h2>1. Side-by-Side: 12.7mm-14mm vs. 16mm vs. 19mm-20mm Cores</h2>
        <div class="table-wrap">
          <table class="guide-table">
            <thead>
              <tr>
                <th>Core Thickness</th>
                <th>On-Court Physics</th>
                <th>Who Plays Best With It</th>
                <th>Live Catalog Prices</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong><a href="/power-paddles/14mm/">12.7mm - 14mm (Thin Power)</a></strong></td>
                <td>Stiffer face deflection · Lower swing weight · Instant rebound pop</td>
                <td>Aggressive net finishers, fast counter-punchers, and doubles players who thrive in firefights.</td>
                <td>${escapeHtml(fmtStat(statsPower))}</td>
              </tr>
              <tr>
                <td><strong><a href="/hybrid-paddles/16mm/">16mm Thermoformed / Hybrid</a></strong></td>
                <td>Balanced dwell time + foam-injected perimeter stability</td>
                <td>75% of 3.5 to 5.0+ all-court players wanting reliable drops without giving up baseline drives.</td>
                <td>${escapeHtml(fmtStat(statsHybrid))}</td>
              </tr>
              <tr>
                <td><strong><a href="/control-paddles/">16mm Non-Thermo &amp; 19mm-20mm</a></strong></td>
                <td>Maximum shock absorption · High twist weight · Softest ball pocketing</td>
                <td>Builders who win points resetting heavy drives into the kitchen, plus players protecting sore elbows.</td>
                <td>${escapeHtml(fmtStat(statsControl))}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="guide-caption">Live catalog check: prices and availability verified twice daily across ${storeCount} specialist shops on ${config.siteName}.</p>

        <h2>2. Why 16mm Often Feels Easier Under Pressure</h2>
        <p>
          Thicker polypropylene honeycomb cells flex more gradually across a wider surface area when a 50 mph drive hits your paddle face. That extra millisecond of dwell time does two practical things:
        </p>
        <ul>
          <li><strong>Higher Twist Weight on Off-Center Blocks:</strong> When a body speedup catches your paddle an inch toward the edge guard, a 16mm core resists twisting in your fingers far better than a thin 13mm or 14mm frame, keeping defensive blocks inside the baseline instead of dying in the tape.</li>
          <li><strong>Less Pop Surprise on Dinks:</strong> Thin 14mm thermoformed paddles return energy fast even on a short compact stroke. If your third-shot drops and cross-court dinks tend to float six inches too high for opponents to attack, moving to a 16mm core immediately calms the rebound down.</li>
        </ul>

        <h2>3. When 14mm (or 12.7mm) Wins</h2>
        <p>
          Choose a 14mm or 12.7mm core when you already own soft hands on resets and want faster reload speed at the kitchen line. Removing 2mm of core depth shaves roughly 2 to 4 points off swing weight, letting you snap backhand flicks and counter-volleys milliseconds faster. And if a 14mm frame feels slightly unstable near the bottom corners, 3 grams of tungsten tape at 4 and 8 o'clock restores twist weight without sacrificing its crisp pop.
        </p>
        <p>
          Because 14mm and 16mm models play so differently, ${escapeHtml(config.siteName)} <strong>never merges</strong> different core thicknesses onto the same product page.
        </p>
        ${renderTopComparedLinks(controlPaddles, 'Top 16mm+ Control & Reset Paddles Compared Across 2+ Shops')}
      `
    },
    {
      slug: 'pickleball-paddle-shapes-and-surfaces-guide',
      path: '/guides/pickleball-paddle-shapes-and-surfaces-guide/',
      title: 'Elongated vs. Hybrid vs. Widebody Paddles & Raw T700 Carbon vs. Kevlar Explained',
      metaTitle: `Elongated vs Hybrid vs Widebody Paddles & Raw Carbon vs Kevlar | ${config.siteName}`,
      metaDescription: `Compare Elongated (16.5"), Hybrid (16.2"), and Widebody (16" x 8") pickleball paddle shapes, plus Raw Toray T700 Carbon vs. DuPont Kevlar vs. Titanium weaves.`,
      readingMinutes: 5,
      shortSummary: '16.5" elongated vs. aero hybrid vs. widebody & Kevlar',
      summary: 'How half an inch of paddle length shifts swing weight from 112 to 122, and what Kevlar and titanium weaves actually change versus raw T700 carbon.',
      faqs: [
        ['What is the difference between Elongated, Hybrid, and Widebody paddles?', 'Elongated (16.5" x 7.5") maximizes reach and drive power; Widebody (16" x 8") offers the widest sweet spot and fastest hand speed; Hybrid (16.2" x 7.7") splits the difference for all-court doubles.'],
        ['Is Kevlar better than Raw T700 Carbon for spin?', 'Both deliver elite peel-ply topspin; T700 carbon feels crisper and lower-launching while DuPont Kevlar mutes vibration for a plusher, higher-arcing roll volley.'],
        ['What handle length do I need for a two-handed backhand?', 'Look for a 5.3-inch to 5.75-inch handle on a Hybrid or Elongated frame so your top hand does not crowd the throat.']
      ],
      bodyHtml: `
        <p class="guide-lead">
          USAP rules cap total pickleball paddle length plus width at <strong>24.0 inches</strong>. Switch paddle shapes and surface weaves in our 3D geometry lab below to see swing weight, sweet-spot shape, and spin trade-offs live.
        </p>
        <div data-guide-lab="pickleball-shape-3d"></div>

        <h2>1. The 24-Inch Geometry Trade-Off: Elongated vs. Hybrid vs. Widebody</h2>
        <div class="table-wrap">
          <table class="guide-table">
            <thead>
              <tr>
                <th>Paddle Shape</th>
                <th>Typical Dimensions</th>
                <th>Typical Swing Weight</th>
                <th>Best Match</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong><a href="/raw-carbon-paddles/elongated/">Elongated</a></strong> (Invikta, V7, Perseus, Hurache-X, MX)</td>
                <td>16.5" x 7.5" · 5.5"+ handle</td>
                <td>117 - 124 (highest plow-through)</td>
                <td>Singles players, two-handed backhand drivers, and tennis converts wanting maximum reach and topspin whip. (${escapeHtml(fmtStat(statsRaw))})</td>
              </tr>
              <tr>
                <td><strong><a href="/hybrid-paddles/">Hybrid</a></strong> (DBD, Flash, J2K, Vapor, Hyperion)</td>
                <td>16.2" - 16.3" x 7.7" · Curved top</td>
                <td>113 - 117 (balanced all-court)</td>
                <td>Doubles players wanting 90% of elongated reach with noticeably faster hand speed in kitchen exchanges. (${escapeHtml(fmtStat(statsHybrid))})</td>
              </tr>
              <tr>
                <td><strong><a href="/control-paddles/widebody/">Standard / Widebody</a></strong> (Scorpeus, Epic, S2, Pegasus)</td>
                <td>15.8" - 16.0" x 8.0" - 8.2"</td>
                <td>108 - 113 (fastest reload)</td>
                <td>Hand-speed specialists, defensive walls, and players who hit closer to the center-low sweet spot. (${escapeHtml(fmtStat(statsControl))})</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="guide-caption">Live catalog check: prices and availability verified twice daily across ${storeCount} specialist shops on ${config.siteName}.</p>

        <h2>2. Surface Weaves Decoded: Raw T700 Carbon vs. Kevlar vs. Titanium</h2>
        <p>
          Almost every modern competitive paddle uses a <strong>peel-ply textured resin texture</strong> cured directly into the top cloth rather than spray-on grit that wears smooth in three weeks. What sits underneath that peel-ply texture tunes stiffness and launch angle:
        </p>
        <ul>
          <li><strong>Raw Toray T700 / T800 Carbon Fiber:</strong> Crisp, direct, high-stiffness feedback with predictable low-to-medium launch angle. Still the gold standard across pro tour power and control lines.</li>
          <li><strong><a href="/raw-carbon-paddles/kevlar/">100% DuPont Kevlar &amp; Carbon-Kevlar Weaves</a> (Six Zero Ruby, Honolulu J2K, 11SIX24 Hurache-X Kevlar):</strong> Aramid fibers are slightly tougher under shear impact and mute high-frequency vibration, producing a plusher, slightly higher-arcing topspin pocket that holds the ball a fraction longer on roll volleys.</li>
          <li><strong>Electroplated PET "Titanium" Weave (J2Ti, Shogun):</strong> Despite the nickname, this is a metallic-coated polyester/carbon cloth interwoven for elastic dwell time, sitting cleanly between crisp T700 carbon and plush Kevlar.</li>
        </ul>

        <h2>3. Handle Length Check for Two-Handed Backhands</h2>
        <p>
          Before ordering, check handle length alongside head shape. A traditional 5.0-inch handle cramps a two-handed backhand drive or twoey dink; look for <strong>5.3" to 5.5"</strong> handles on hybrids (like Vatic Flash, Six Zero DBD, 11SIX24 Vapor) or <strong>5.5" to 6.0"</strong> handles on elongated frames (like Paddletek TKO-CX, CRBN 1X, JOOLA Perseus).
        </p>
        ${renderTopComparedLinks(rawCarbonPaddles, 'High-Spin Raw Carbon & Kevlar Paddles Compared Right Now')}
      `
    },
    {
      slug: 'pickleball-court-shoes-sizing-and-stability-guide',
      path: '/guides/pickleball-court-shoes-sizing-and-stability-guide/',
      title: 'Pickleball Court Shoes Guide: Why Running Shoes Roll Ankles & How to Size Hard-Court Outsoles',
      metaTitle: `Pickleball Court Shoes Guide (Hard-Court Grip, Wide 2E/4E & Sizing) | ${config.siteName}`,
      metaDescription: `See why running shoes cause ankle sprains in pickleball, compare hard-court outsoles and Wide 2E/4E toe boxes, and filter live shoe prices by exact size across ${storeCount} shops.`,
      readingMinutes: 4,
      shortSummary: 'Lateral outriggers, hard-court rubber & 2E/4E wide fits',
      summary: 'Why cushioned running foam tips sideways on split-steps, which brands build true 2E/4E wide toe boxes, and how to find your exact size at the lowest price.',
      faqs: [
        ['Why should I not wear running shoes for pickleball?', 'Running shoes have tall, narrow heels made for forward jogging; planting sideways on acrylic hard courts compresses that tall foam and causes rolled ankles.'],
        ['Which pickleball shoes offer true Wide (2E) and Extra Wide (4E) fits?', 'Tyrol Drive V, Skechers Viper Court Pro Wide, K-Swiss Wide 2E, and New Balance 996 2E/4E are built on genuinely wide court lasts.'],
        ['How long do pickleball court shoe outsoles last?', 'Dedicated high-abrasion hard-court rubber (Goodyear, Michelin, AHAR+) lasts 3 to 4 times longer than regular sneaker foam on gritty acrylic courts.']
      ],
      bodyHtml: `
        <p class="guide-lead">
          More club pickleball injuries happen from wearing running sneakers on acrylic hard courts than from any other equipment mistake. Compare anti-roll lateral outriggers and convert your US / EU / UK wide fit below.
        </p>
        <div data-guide-lab="pickleball-shoe-fit"></div>

        <h2>1. Four Features That Separate True Pickleball Court Shoes</h2>
        <p>
          Dedicated <a href="/pickleball-shoes/">pickleball and hard-court shoes</a> (${escapeHtml(fmtStat(statsShoes))}) are engineered around lateral braking and split-steps:
        </p>
        <ul>
          <li><strong>Lateral Forefoot Outrigger:</strong> A flared rubber flange extending past your pinky toe creates a wide anti-roll platform on hard side lunges.</li>
          <li><strong>Midfoot Torsion Shank:</strong> A carbon or TPU bridge under the arch prevents the shoe from twisting in half when pushing off diagonally toward a lob or drop shot.</li>
          <li><strong>High-Abrasion Hard-Court Rubber &amp; Toe Drag Guard:</strong> Pickleball courts are coated with silica grit mixed into acrylic paint (essentially fine sandpaper). Standard sneaker foam shreds in four weeks, whereas Goodyear, Michelin, AHAR+, and DragGuard compounds resist toe-drag wear for months.</li>
          <li><strong>Lower Stack Height:</strong> Keeping your heel and forefoot closer to the court gives instant split-step balance at the kitchen line.</li>
        </ul>

        <h2>2. Quick Fit &amp; Toe-Box Guide by Brand</h2>
        <div class="table-wrap">
          <table class="guide-table">
            <thead>
              <tr>
                <th>Foot Shape</th>
                <th>Models Known for This Fit</th>
                <th>Quick Browse</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Medium / Snug Lockdown Fit</strong></td>
                <td>Babolat Jet Mach 3, ASICS Solution Speed FF, Selkirk CourtStrike Pro, Adidas Barricade</td>
                <td><a href="/pickleball-shoes/">All Pickleball Shoes</a></td>
              </tr>
              <tr>
                <td><strong>Generous Natural Forefoot (Regular D/B)</strong></td>
                <td>K-Swiss Hypercourt Express 2 &amp; Express Light Pickleball, Diadem Court Burst, Acacia DinkShot, Montis Drop</td>
                <td><a href="/pickleball-shoes/mens/">Men's</a> · <a href="/pickleball-shoes/womens/">Women's</a></td>
              </tr>
              <tr>
                <td><strong>True Wide (2E) &amp; Extra Wide (4E)</strong></td>
                <td>Tyrol Drive V &amp; Striker Pro V (built on wide court lasts), Skechers Viper Court Pro Wide, K-Swiss Wide 2E, New Balance 996 2E/4E</td>
                <td><a href="/pickleball-shoes/wide-fit/">Wide Fit (2E / 4E)</a></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="guide-caption">Live catalog check: prices and availability verified twice daily across ${storeCount} specialist shops on ${config.siteName}.</p>

        <h2>3. Never Fall for "From $69" Single-Size Traps</h2>
        <p>
          Many footwear shops advertise a huge clearance price on the search results page when the only pair left in the warehouse is a Men's US 7 or US 14. On ${escapeHtml(config.siteName)}, we flag single-size clearance offers explicitly and let you filter every grid and comparison table by your exact <strong>US, UK, or EU shoe size</strong> and <strong>Regular, 2E, or 4E width</strong>, linking straight to the variant in stock.
        </p>
        ${renderTopComparedLinks(pickleballShoes, 'Top Pickleball Court Shoes Compared by Size Across 2+ Shops')}
      `
    }
  ];
}
