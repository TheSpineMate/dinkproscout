import { convertCurrency, roundUsd } from './rates.mjs';
import { buildStoreVariantUrl } from './affiliates.mjs';
import { cleanInlineTitle, compileSkipMatcher } from './download.mjs';

export const CATEGORY_FLOORS_USD = {
  'power-paddles': 38,
  'hybrid-paddles': 38,
  'control-paddles': 35,
  'raw-carbon-paddles': 38,
  'pickleball-shoes': 38
};

export const MAX_VARIANT_PRICE_USD = 949.99;

// Multi-sport stores where items MUST carry explicit pickleball proof or 100% pickleball-only signature models
const MULTI_SPORT_STORES = new Set([
  'pickleballexpress',
  'courtsidepickleball',
  'iambeachtennis',
  'gearbox',
  'diadem-us',
  'diadem-au',
  'prokennex',
  'wilson-us',
  'kswiss-us',
  'kswiss-eu',
  'acacia',
  'joola-us',
  'joola-ca',
  'joola-uk',
  'joola-de',
  'joola-fr',
  'joola-it',
  'joola-es',
  'joola-au',
  'hisports-ca',
  'racquetvault-ca',
  'racquetguys-ca',
  'controlthet-ca',
  'racketsandrunners-ca',
  'merchantoftennis-ca',
  'tenniszon-ca',
  'pdhsports-uk',
  'racketworld-uk',
  'centralsports-uk',
  'sweatband-uk',
  'paceshop-nl',
  'racketnow-eu',
  'tennisfactory-ch',
  'padelpoint-eu',
  'squashdirect-au'
]);

const STORE_DEFAULT_BRAND = {
  selkirk: 'Selkirk',
  'joola-us': 'JOOLA',
  'joola-ca': 'JOOLA',
  'joola-uk': 'JOOLA',
  'joola-de': 'JOOLA',
  'joola-fr': 'JOOLA',
  'joola-it': 'JOOLA',
  'joola-es': 'JOOLA',
  'joola-au': 'JOOLA',
  crbn: 'CRBN',
  'sixzero-us': 'Six Zero',
  'sixzero-ca': 'Six Zero',
  breadandbutter: 'Bread & Butter',
  engagepickleball: 'Engage',
  gearbox: 'Gearbox',
  vaticpro: 'Vatic Pro',
  '11six24': '11SIX24',
  honolulu: 'Honolulu',
  paddletek: 'Paddletek',
  'diadem-us': 'Diadem',
  'diadem-au': 'Diadem',
  ronbus: 'Ronbus',
  proton: 'Proton',
  volair: 'Volair',
  neonic: 'Neonic',
  chorus: 'Chorus',
  friday: 'Friday',
  gruvn: 'GRUVN',
  pickleballapes: 'Pickleball Apes',
  spartus: 'Spartus',
  holbrook: 'Holbrook',
  prokennex: 'ProKennex',
  onix: 'Onix',
  luzz: 'Luzz',
  warpingpoint: 'Warping Point',
  electrum: 'Electrum',
  hudef: 'Hudef',
  'wilson-us': 'Wilson',
  tyrol: 'Tyrol',
  acacia: 'Acacia',
  montis: 'Montis',
  cypher: 'Cypher',
  'kswiss-us': 'K-Swiss',
  'kswiss-eu': 'K-Swiss'
};

// Multi-brand retailer vendor strings (when raw.vendor matches one of these, extract brand from product title)
const RETAILER_VENDORS = new Set([
  'pickleball paddles us', 'pickleballpaddlesus', 'pickleball paddles canada', 'pickleballpaddlescanada',
  'pickleball superstore', 'pickleball superstore us', 'pickleball superstore canada', 'pickleball superstore australia',
  'pickleball chalet', 'pickleballchalet',
  'the rally shop', 'rally shop', 'therallyshop',
  'pickleball express', 'pickleballexpress',
  'courtside tennis & pickleball', 'courtside pickleball', 'courtside tennis', 'courtside',
  'i am beach tennis', 'i am beach tennis & padel', 'iambeachtennis',
  'pickleball depot', 'pickleball depot canada', 'pickleballdepot',
  'pickleballzon', 'tenniszon',
  'hisports', 'hisports canada',
  'the prairie pickleball shop', 'prairie pickleball', 'prairiepickleball',
  'racquet vault', 'racquetvault',
  'racquetguys', 'racquetguys canada', 'racquet guys',
  "control the 't' sports", 'control the t sports', 'control the t', 'controlthet',
  'rackets & runners', 'rackets and runners', 'racketsandrunners',
  'merchant of tennis', 'merchantoftennis',
  'the uk pickleball shop', 'uk pickleball shop', 'pickleball.co.uk', 'pickleball uk',
  'the pickleball store', 'the pickleball store uk', 'thepickleballstore',
  'love pickle', 'love pickle uk', 'love pickle australia', 'lovepickle',
  'volt sports', 'voltsports',
  'my pickleball shop', 'mypickleballshop',
  'pdhsports', 'pdh sports',
  'racketworld', 'racket world',
  'central sports', 'centralsports',
  'sweatband', 'sweatband.com',
  'pickleball corner', 'pickleballcorner',
  'pickleball webshop', 'pickleball-webshop',
  'pickleball eire', 'pickleballeire',
  'pro pickleball', 'pro-pickleball', 'pro pickleball switzerland',
  'pace shop', 'paceshop', 'pace-shop',
  'racketnow', 'racket now',
  'tennis factory', 'tennisfactory',
  'padel-point', 'padel point', 'tennis-point',
  'pickld', 'pickld australia',
  'mypickleball', 'mypickleball australia',
  'the pickleball studio', 'pickleball studio',
  'pickleball mania', 'pickleballmania',
  'pickleball players', 'pickleballplayers',
  'just pickleball', 'justpickleball',
  'squashdirect', 'squash direct',
  'pickleball stuff nz', 'pickleball stuff', 'pickleballstuffnz',
  'picklepower', 'pickle power', 'picklepower nz'
]);

const BRAND_DEFINITIONS = [
  { name: 'Bread & Butter', slug: 'bread-and-butter', aliases: ['bread & butter pickleball', 'bread and butter pickleball', 'bread & butter', 'bread and butter', 'bnb pickleball', 'b&b pickleball', 'bnbpickleball'] },
  { name: 'Pickleball Apes', slug: 'pickleball-apes', aliases: ['pickleball apes', 'pb apes', 'pickleballapes'] },
  { name: 'Warping Point', slug: 'warping-point', aliases: ['warping point pickleball', 'warping point', 'warpingpoint'] },
  { name: 'Six Zero', slug: 'six-zero', aliases: ['six zero pickleball', 'six zero', 'six.zero', 'sixzero', '6.0 pickleball', '6zero'] },
  { name: 'Vatic Pro', slug: 'vatic-pro', aliases: ['vatic pro pickleball', 'vatic pro', 'vaticpro', 'vatic'] },
  { name: 'Body Helix', slug: 'body-helix', aliases: ['body helix pickleball', 'body helix', 'bodyhelix'] },
  { name: 'New Balance', slug: 'new-balance', aliases: ['new balance', 'newbalance'] },
  { name: 'Ama Sport', slug: 'ama-sport', aliases: ['ama sport', 'amasport'] },
  { name: 'Selkirk', slug: 'selkirk', aliases: ['selkirk sport', 'selkirk labs', 'slk by selkirk', 'selkirk slk', 'by selkirk', 'selkirk', 'slk'] },
  { name: 'JOOLA', slug: 'joola', aliases: ['joola pickleball', 'joola usa', 'joola canada', 'joola uk', 'joola europe', 'joola australia', 'joola'] },
  { name: 'CRBN', slug: 'crbn', aliases: ['crbn pickleball', 'crbn'] },
  { name: '11SIX24', slug: '11six24', aliases: ['11six24 pickleball', '11six24'] },
  { name: 'Honolulu', slug: 'honolulu', aliases: ['honolulu pickleball company', 'honolulu pickleball co', 'honolulu pickleball', '808 pickle', '808pickle', 'honolulu'] },
  { name: 'Paddletek', slug: 'paddletek', aliases: ['paddletek pickleball', 'paddletek'] },
  { name: 'Engage', slug: 'engage', aliases: ['engage pickleball', 'engage'] },
  { name: 'Gearbox', slug: 'gearbox', aliases: ['gearbox sports', 'gearbox pickleball', 'gearbox'] },
  { name: 'Diadem', slug: 'diadem', aliases: ['diadem sports', 'diadem pickleball', 'diadem'] },
  { name: 'Ronbus', slug: 'ronbus', aliases: ['ronbus pickleball', 'ronbus'] },
  { name: 'Proton', slug: 'proton', aliases: ['proton sports', 'proton pickleball', 'proton'] },
  { name: 'Volair', slug: 'volair', aliases: ['volair pickleball', 'volair'] },
  { name: 'Neonic', slug: 'neonic', aliases: ['neonic pickleball', 'neonic'] },
  { name: 'Chorus', slug: 'chorus', aliases: ['chorus pickleball', 'chorus'] },
  { name: 'Friday', slug: 'friday', aliases: ['friday pickleball', 'friday pickle', 'friday'] },
  { name: 'GRUVN', slug: 'gruvn', aliases: ['gruvn pickleball', 'gruvn'] },
  { name: 'Spartus', slug: 'spartus', aliases: ['spartus pickleball', 'gospartus', 'spartus'] },
  { name: 'Holbrook', slug: 'holbrook', aliases: ['holbrook pickleball', 'holbrook'] },
  { name: 'ProKennex', slug: 'prokennex', aliases: ['prokennex pickleball', 'pro kennex', 'prokennex'] },
  { name: 'Onix', slug: 'onix', aliases: ['onix pickleball', 'onix sports', 'onix'] },
  { name: 'Luzz', slug: 'luzz', aliases: ['luzz pickleball', 'luzz'] },
  { name: 'Electrum', slug: 'electrum', aliases: ['electrum pickleball', 'electrum'] },
  { name: 'Hudef', slug: 'hudef', aliases: ['hudef sport', 'hudef pickleball', 'hudef'] },
  { name: 'Franklin', slug: 'franklin', aliases: ['franklin sports', 'franklin pickleball', 'franklin'] },
  { name: 'ProXR', slug: 'proxr', aliases: ['proxr pickleball', 'pro xr', 'proxr'] },
  { name: 'PIKKL', slug: 'pikkl', aliases: ['pikkl pickleball', 'pikkl'] },
  { name: 'OWL', slug: 'owl', aliases: ['owl sport', 'owl pickleball', 'owl'] },
  { name: 'Vulcan', slug: 'vulcan', aliases: ['vulcan sporting goods', 'vulcan pickleball', 'vulcan'] },
  { name: 'Gamma', slug: 'gamma', aliases: ['gamma sports', 'gamma pickleball', 'gamma'] },
  { name: 'Legacy', slug: 'legacy', aliases: ['legacy pickleball'] },
  { name: 'Mark', slug: 'mark', aliases: ['mark pickleball'] },
  { name: 'RPM', slug: 'rpm', aliases: ['rpm pickleball'] },
  { name: 'Facolos', slug: 'facolos', aliases: ['facolos pickleball', 'facolos'] },
  { name: 'Juciao', slug: 'juciao', aliases: ['juciao pickleball', 'juciao'] },
  { name: 'Zcebra', slug: 'zcebra', aliases: ['zcebra pickleball', 'zcebra'] },
  { name: 'HEAD', slug: 'head', aliases: ['head pickleball', 'head'] },
  { name: 'Babolat', slug: 'babolat', aliases: ['babolat pickleball', 'babolat'] },
  { name: 'Wilson', slug: 'wilson', aliases: ['wilson sporting goods', 'wilson pickleball', 'wilson'] },
  { name: 'Adidas', slug: 'adidas', aliases: ['adidas pickleball', 'adidas'] },
  { name: 'Yonex', slug: 'yonex', aliases: ['yonex pickleball', 'yonex'] },
  { name: 'Prince', slug: 'prince', aliases: ['prince pickleball', 'prince'] },
  { name: 'Dunlop', slug: 'dunlop', aliases: ['dunlop pickleball', 'dunlop'] },
  { name: 'Skechers', slug: 'skechers', aliases: ['skechers performance', 'skechers pickleball', 'skechers'] },
  { name: 'Tyrol', slug: 'tyrol', aliases: ['tyrol pickleball', 'tyrol'] },
  { name: 'Acacia', slug: 'acacia', aliases: ['acacia sports', 'acacia pickleball', 'acacia'] },
  { name: 'Montis', slug: 'montis', aliases: ['montis pickleball', 'montis'] },
  { name: 'Cypher', slug: 'cypher', aliases: ['cypher pickleball', 'cypher'] },
  { name: 'SQAIRZ', slug: 'sqairz', aliases: ['sqairz pickleball', 'sqairz'] },
  { name: 'K-Swiss', slug: 'k-swiss', aliases: ['k-swiss', 'kswiss', 'k swiss'] },
  { name: 'ASICS', slug: 'asics', aliases: ['asics'] },
  { name: 'Mizuno', slug: 'mizuno', aliases: ['mizuno'] },
  { name: 'Nike', slug: 'nike', aliases: ['nike'] },
  { name: 'Fila', slug: 'fila', aliases: ['fila'] },
  { name: 'Lotto', slug: 'lotto', aliases: ['lotto sport', 'lotto'] },
  { name: 'Joma', slug: 'joma', aliases: ['joma'] },
  { name: 'Diadora', slug: 'diadora', aliases: ['diadora'] },
  { name: 'Lacoste', slug: 'lacoste', aliases: ['lacoste'] },
  { name: 'Puma', slug: 'puma', aliases: ['puma'] }
];

const BRAND_BY_NAME = new Map(BRAND_DEFINITIONS.map((b) => [b.name.toLowerCase(), b]));

const PURE_PICKLEBALL_BRAND_SLUGS = new Set([
  'selkirk', 'crbn', 'six-zero', 'bread-and-butter', '11six24', 'honolulu', 'vatic-pro',
  'engage', 'paddletek', 'ronbus', 'proton', 'volair', 'neonic', 'chorus', 'friday',
  'gruvn', 'pickleball-apes', 'spartus', 'holbrook', 'onix', 'luzz', 'warping-point',
  'electrum', 'hudef', 'proxr', 'pikkl', 'owl', 'body-helix', 'legacy', 'mark', 'rpm',
  'facolos', 'juciao', 'zcebra', 'tyrol', 'montis', 'cypher'
]);

const PRO_PLAYER_SIGNATURES = [
  { canonical: 'Ben Johns', patterns: ['ben johns', 'b\\. johns'] },
  { canonical: 'Anna Leigh Waters', patterns: ['anna leigh waters', 'a\\.l\\. waters'] },
  { canonical: 'Tyson McGuffin', patterns: ['tyson mcguffin'] },
  { canonical: 'Collin Johns', patterns: ['collin johns'] },
  { canonical: 'Anna Bright', patterns: ['anna bright'] },
  { canonical: 'Simone Jardim', patterns: ['simone jardim'] },
  { canonical: 'Catherine Parenteau', patterns: ['catherine parenteau'] },
  { canonical: 'Jack Sock', patterns: ['jack sock'] },
  { canonical: 'Dylan Frazier', patterns: ['dylan frazier'] },
  { canonical: 'JW Johnson', patterns: ['jw johnson', 'j\\.w\\. johnson'] },
  { canonical: 'Federico Staksrud', patterns: ['federico staksrud'] },
  { canonical: 'James Ignatowich', patterns: ['james ignatowich'] },
  { canonical: 'Zane Navratil', patterns: ['zane navratil'] },
  { canonical: 'Connor Garnett', patterns: ['connor garnett'] },
  { canonical: 'Riley Newman', patterns: ['riley newman'] },
  { canonical: 'Dekel Bar', patterns: ['dekel bar'] },
  { canonical: 'Andrei Daescu', patterns: ['andrei daescu'] },
  { canonical: 'Andre Agassi', patterns: ['andre agassi'] },
  { canonical: 'Steffi Graf', patterns: ['steffi graf'] },
  { canonical: 'Brooke Buckner', patterns: ['brooke buckner'] }
];

// 100% Pickleball-specific paddle models (used on multi-sport stores like JOOLA, Gearbox, Diadem, Wilson, RacquetGuys)
const SIGNATURE_PICKLEBALL_PADDLE_RE = /\b(perseus|scorpeus|hyperion|magnus|agassi\s+pro|graf\s+pro|mod\s*ta[\s-]*15|radius\s+cgs|solaire\s+cfs|vision\s+cgs|vanguard|luxx|amp(?:ed)?\s+(?:invikta|epic|s2|omni)|power\s+air|slk\s+(?:halo|evo|era|omega|latitude|atlas)|boomstik|labs\s+project|bantam\s+(?:tko|alw|es|ts|ex)|tempest\s+wave|double\s+black\s+diamond|black\s+diamond\s+power|six\s+zero\s+ruby|prism\s+(?:flash|v7)|saga\s+(?:flash|v7|bloom)|hurache[\s-]*x|jelly\s+bean|vapor\s+(?:power|all\s+court|alpha)|pursuit\s+(?:pro|mx|ex|sx)|gx2\s+power|cx14[eh]|cx11[eh]|g20\s+control|gbx\s+16mm|warrior\s+(?:v2|edge|bluacore)|hush\s+paddle|edge\s+18k|vesper\s+(?:power|control)|c45|stk\s*16mm|filth\s+paddle|shogun\s+paddle|loco\s+paddle|invader\s+paddle|trufoam)\b/;

// 100% Pickleball-specific shoe models
const SIGNATURE_PICKLEBALL_SHOE_RE = /\b(viper\s+court|tyrol\s+(?:drive|striker|velocity|links)|drive\s+v|striker\s+pro\s+v|dinkshot|proshot|courtstrike|court\s+burst|pickle\s+pro|express\s+light\s+pickleball|hypercourt\s+pickleball|ultrashot\s+pickleball|tura\s+team\s+pickleball|supreme\s+pickleball|gel[\s-]*renma|volley\s+zone|volley\s+burst|jet\s+mach\s+pickleball|sfx\s*\d*\s*pickleball|motion\s+pro\s+pickleball|montis\s+drop|key211|xrz\s+pickleball)\b/;

const SHOE_COLOR_WORDS = [
  'white', 'black', 'navy', 'blue', 'red', 'orange', 'green', 'yellow', 'lime', 'neon', 'coral', 'pink',
  'purple', 'violet', 'grey', 'gray', 'silver', 'gold', 'beige', 'cream', 'sand', 'mint', 'teal', 'cyan',
  'turquoise', 'burgundy', 'maroon', 'olive', 'khaki', 'brown', 'gum', 'charcoal', 'slate', 'ice',
  'royal', 'crimson', 'magenta', 'peach', 'lavender', 'ivory', 'onyx', 'cobalt', 'aqua', 'rose',
  'espresso', 'mocha', 'geranium', 'sunset', 'sunny', 'fresh', 'indigo', 'smoke', 'smoked', 'grayish',
  'bosphorus', 'infrared', 'pearl', 'blush', 'cosmic', 'ranger', 'lunar', 'rock', 'haze', 'orchid',
  'peacoat', 'scarlet', 'ibis', 'cameo', 'amber', 'java', 'camo', 'pale', 'clear', 'natural', 'sky',
  'blanc', 'noir', 'bleu', 'rouge', 'vert', 'jaune', 'gris', 'marine',
  'weiss', 'schwarz', 'blau', 'rot', 'grun', 'gelb', 'grau'
];

// Trailing pure colorway words safe to strip ONLY after a hyphen/pipe/parens on paddles (never strips Black Diamond, Coral, Ruby, Sapphire, Black Ace!)
const PADDLE_TRAILING_COLOR_RE = /\s*(?:[-|]|\()\s*(?:sakura\s+pink|sakura|pink|purple|violet|blue|navy|sky\s+blue|teal|turquoise|aqua|mint|green|emerald|lime|neon|yellow|orange|sunset|sunrise|red|crimson|burgundy|white|prism\s+white|grey|gray|silver|gold|stealth\s+black|matte\s+black|multi(?:-color)?|rainbow)(?:\s+(?:edition|colorway|color))?\)?\s*$/i;

const GENERIC_STOPWORDS = new Set([
  'pickleball', 'pickelball', 'paddle', 'paddles', 'racket', 'rackets', 'racquet', 'racquets',
  'raquette', 'raquettes', 'schlager', 'pickleballschlager', 'pickleballpaddle',
  'shoe', 'shoes', 'footwear', 'sneaker', 'sneakers', 'court',
  'chaussure', 'chaussures', 'schuh', 'schuhe', 'schoen', 'schoenen', 'zapatilla', 'zapatillas',
  'by', 'the', 'and', 'for', 'with', 'in', 'of', 'to', 'on', 'at', 'from',
  'de', 'la', 'le', 'les', 'du', 'des', 'pour', 'avec', 'et',
  'der', 'die', 'das', 'und', 'fur', 'mit', 'van', 'voor', 'met',
  'adult', 'adults', 'unisex', 'new', 'official', 'series', 'edition', 'collection', 'model',
  'usap', 'usapa', 'upa', 'upa-a', 'approved', 'certified'
]);

const UPPERCASE_ACRONYMS = new Set([
  'JOOLA', 'CRBN', 'SLK', 'GRUVN', 'PIKKL', 'OWL', 'ASICS', 'HEAD', 'SQAIRZ', 'RPM',
  'CFS', 'CGS', 'CAS', 'CX', 'TKO', 'TKO-C', 'TKO-CX', 'ALW', 'ALW-C', 'ES-C',
  'MX', 'EX', 'SX', 'XL', 'MAX', 'DBD', 'BD', 'LUXX', 'EVO', 'PRO',
  'IV', 'III', 'II', '3S', 'C2', 'V2', 'V3', 'V7', 'J2', 'J2K', 'J2K+', 'J2TI', 'J2H', 'J2NF', 'J3', 'J3K', 'J3TI',
  'GX2', 'G20', 'CX14E', 'CX14H', 'CX11E', 'CX11H', 'GBX', 'C45', 'R1', 'R2', 'R3',
  '1X', '2X', '3X', 'T700', '3K', '12K', '18K', 'FF', '2E', '4E', 'US', 'UK', 'EU'
]);

const LOWERCASE_CONNECTORS = new Set(['and', 'or', 'for', 'with', 'of', 'in', 'on', 'to', 'by']);

export function foldAccents(str) {
  return String(str || '')
    .replace(/\u00b9/g, '1')
    .replace(/\u00b2/g, '2')
    .replace(/\u00b3/g, '3')
    .replace(/\u2074/g, '4')
    .replace(/\u02e3/g, 'x')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/ł/gi, 'l')
    .replace(/ß/g, 'ss')
    .replace(/æ/gi, 'ae')
    .replace(/œ/gi, 'oe')
    .replace(/ø/gi, 'o');
}

export function slugify(str) {
  return foldAccents(str)
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '-')
    .replace(/\.+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips included-cover / free-bonus notes and pre-order shipping tags so identical paddles merge across stores,
 * while keeping paid 2-paddle starter sets and bundles untouched so they are excluded.
 */
export function stripPromoGiftSuffix(rawTitle) {
  let t = cleanInlineTitle(rawTitle);
  if (!t) return '';

  // Normalize K-Swiss official SKU pipe format: "96312-102-M | EXPRESS LIGHT PICKLEBALL | WHITE/NAVY"
  const kswissPipe = t.match(/^\s*\d{5}-\d{3}-([mwMW])\s*\|\s*([^|]+?)(?:\s*\|\s*.+)?$/);
  if (kswissPipe) {
    const gWord = kswissPipe[1].toUpperCase() === 'W' ? "Women's" : "Men's";
    t = `K-Swiss ${kswissPipe[2].trim()} ${gWord}`;
  }

  t = t
    .replace(/\s*\|\s*(?:pre[\s-]*sale|pre[\s-]*order|ships?\s+from|shipping|fulfil+ment|estimated\s+ship|backorder).*$/i, '')
    .replace(/\s*\[(?:pre[\s-]*order|pre[\s-]*sale|ships?\s+[^\]]+|launching\s+[^\]]+|new\s+release|backorder[^\]]*)\]/gi, '')
    .replace(/\s*\((?:pre[\s-]*order|pre[\s-]*sale|ships?\s+[^)]+|shipping\s+\d[^)]*|launching\s+[^)]+|backorder[^)]*)\)/gi, '')
    // "(Includes Paddle Cover)", "(Includes Free Neoprene Cover)", "(With Cover)"
    .replace(/\s*[\[(]\s*(?:includes?|incl\.?|with|comes\s+with|free)\s+(?:a\s+)?(?:free\s+)?(?:custom\s+|neoprene\s+|plain\s+|padded\s+|protective\s+)?(?:paddle\s+)?(?:cover|case|sleeve|overgrip|eraser)[^)\]]*[)\]]/gi, '')
    // "- with free plain cover!", "+ Free Cover & Grip", "with Free Neoprene Cover"
    .replace(/\s*(?:[-+&]\s*)?(?:\bwith\b|\bw\/|\bincl\.?|\bincluding\b)?\s*(?:\d+\s*x?\s*)?(?:free|gratis|complimentary|bonus)\s+.*$/i, '')
    .replace(/\s+-\s+includes?\s+(?:neoprene\s+|paddle\s+|protective\s+)?(?:cover|case|sleeve).*$/i, '')
    .replace(/\s+-\s+(?:pre[\s-]*order|pre[\s-]*sale|free\s+shipping|shipping\s+\d+\/\d+|launching\s+\d+\/\d+)\b.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  return t;
}

function stripPromoFromHandle(handleNorm) {
  return handleNorm
    .replace(/\b(?:with|plus|includes?|incl)\s+(?:free\s+)?(?:plain\s+|neoprene\s+|paddle\s+)?(?:cover|case|sleeve|overgrips?|gift)\b.*$/i, '')
    .replace(/\b(?:pre\s*order|pre\s*sale)\b.*$/i, '')
    .trim();
}

/**
 * Strict Surgical Exclusion Check for DinkProScout:
 * Only genuine single new Pickleball Paddles and Pickleball Court Shoes pass.
 */
export function checkPickleballExclusion(raw) {
  const rawTitle = cleanInlineTitle(raw.title);
  const promoCleanTitle = stripPromoGiftSuffix(rawTitle);
  const titleNorm = foldAccents(promoCleanTitle).toLowerCase();
  const rawTitleNorm = foldAccents(rawTitle).toLowerCase();
  const rawHandleLower = String(raw.handle || '').trim().toLowerCase();
  const rawHandleNorm = foldAccents(rawHandleLower).replace(/-/g, ' ');
  const hadPromoInTitle = promoCleanTitle.length < rawTitle.length;
  const handleNorm = hadPromoInTitle ? stripPromoFromHandle(rawHandleNorm) : rawHandleNorm;
  const typeNorm = foldAccents(raw.product_type || '').toLowerCase().trim();
  const tagsNorm = foldAccents((raw.tags || []).join(' | ')).toLowerCase();

  // 0. Draft / Test / Copy handles
  if (/(?:^|-)copy(?:-of-|-|$)|(?:^|-)draft(?:-|$)|(?:^|-)test(?:-product|-|$)/i.test(rawHandleLower)) {
    return { excluded: true, reason: 'draft_test_or_copy_handle' };
  }

  const combined = `${titleNorm} | ${handleNorm} | ${typeNorm}`;
  const fullContext = `${rawTitleNorm} | ${rawHandleNorm} | ${typeNorm} | ${tagsNorm}`;

  // 1. Used, Slightly Used, Lightly Used, Ambassador Demo, Wholesale Bulk, Return/Demo, Demo/Return, Ex-Demo, Blemished, Refurbished, B-Stock, Rental
  if (
    /\b(slightly\s+used|lightly\s+used|gently\s+used|like\s+new|used|pre[\s-]*owned|second[\s-]*hand|2nd[\s-]*hand|return\s*\/?\s*demo|demo\s*\/?\s*return|ambassador\s+demo|ex[\s-]*demo|ex[\s-]*display|demo\s+paddles?|paddle\s+demos?|demo\s+program|demo\s+box|test\s+paddles?|testschlager|loaner|rental|rent\s+a|refurbished|reconditioned|b[\s-]*stock|grade\s*[abc]|factory\s+seconds?|cosmetic\s+blemish\w*|blemish(?:ed)?|cosmetic\s+defect\w*|defect\w*|damaged|cracked|open\s+box|clearance\s+used|as[\s-]*is|wholesale|box\s+of\s+\d+|case\s+of\s+\d+)\b/.test(fullContext) ||
    /(?:^|\s|\/|-)demo(?:\s|\/|-|$)/.test(`${rawTitleNorm} ${rawHandleNorm}`)
  ) {
    return { excluded: true, reason: 'used_demo_wholesale_or_blemished' };
  }

  // 2. Other Sports (Table Tennis, Padel, Beach Tennis, Racquetball, Squash, Badminton, Tennis Racquets, Broomball, Running, Golf, Soccer)
  const hasExplicitPickleballInTitleOrType = /\b(pickleball|pickelball)\b/.test(combined);
  if (
    /\b(table\s*tennis|ping[\s-]*pong|tischtennis|tennis\s+de\s+table|shakehand|penhold|pips[\s-]*in|pips[\s-]*out|tt\s+blade|tt\s+rubber|racquetball|racketball|squash|badminton|shuttlecocks?|beach\s*tennis|beachtennis|platform\s*tennis|pop\s*tennis|spec\s*tennis|padel\s+rackets?|padel\s+racquets?|padelrackets?|padelschlager|raquettes?\s+de\s+padel|palas?\s+de\s+padel|padel\s+shoes?|padelschoen\w*|padelschuhe|broomball|cornhole|floorball|unihockey|field\s*hockey|ice\s*hockey|lacrosse|golf\s+shoes?|golf\s+clubs?|baseball|softball|basketball\s+shoes?|soccer|futsal|football\s+boots?|cleats?|running\s+shoes?|trail\s+running|marathon)\b/.test(combined) ||
    (!hasExplicitPickleballInTitleOrType && /\b(padel|palas?)\b/.test(combined)) ||
    /\b(tennis\s+rackets?|tennis\s+racquets?|raquettes?\s+de\s+tennis|tennisschlager|strung|unstrung|stringing|string\s+reel|16\s*x\s*19|18\s*x\s*20|16\s*x\s*18)\b/.test(combined)
  ) {
    return { excluded: true, reason: 'other_sport' };
  }

  // 3. Clay-only, Grass-only, Indoor-Squash/Badminton gum-only, Casual Sneakers, Slides & Sandals
  if (
    /\b(clay\s+court|clay\s+shoes?|terre\s+battue|tierra\s+batida|sandplatz|grass\s+court|grass\s+shoes?|ultrashot\s+\d*\s*grass|omni\s+court|jet\s+premura|hack\s+vibram|vertex\s+vibram|power\s+cushion\s+(?:65|aerus|eclipsion\s+[xz]|cascade|strider|comfort\s+z)|aerus\s*[xz23]?|eclipsion\s+[xz]\d*|cascade\s+(?:drive|accel)|strider\s+flow|subaxia|classic\s+vn|classic\s+2000|classic\s+88|st329|tubes\s+\d+|tubes\s+lite|court\s+palisades|court\s+tiebreak|vista\s+trainer|rinzler|speedex|slammclassic|si[\s-]*18|lozano|gel[\s-]*nimbus|gel[\s-]*kayano|gel[\s-]*cumulus|novablast|gt[\s-]*2000|clifton|bondi|ultraboost|pegasus\s+\d+|slides?|sandals?|flip[\s-]*flops?|slippers?|mules?|clogs?)\b/.test(combined) ||
    (!hasExplicitPickleballInTitleOrType && /\b(clay|grass|indoor\s+shoes?|tennis\s+shoes?)\b/.test(combined))
  ) {
    return { excluded: true, reason: 'non_pickleball_footwear' };
  }

  // 4. Multi-Paddle Packs, Starter Sets, 2-for Deals, Mini Paddles, Sweet-Spot Trainers, Mystery Boxes, Camps & Clinics
  if (
    /\b([2-9]\s+paddles|[2-9][\s-]*paddle\s+(?:set|pack|bundle|kit)|two\s+paddles|four\s+paddles|[24]\s*[\s-]*player\s+set|pickleball\s+packs?|paddle\s+packs?|paddle\s+sets?|pickleball\s+sets?|pickleball\s+kits?|starter\s+pickleball\s+kits?|starter\s+sets?|starter\s+kits?|starter\s+bundles?|starter\s+packs?|family\s+sets?|family\s+packs?|club\s+packs?|school\s+packs?|team\s+packs?|combo\s+sets?|combo\s+packs?|value\s+bundles?|paddle\s+bundles?|set\s+of\s+[2-9]|pack\s+of\s+[2-9]|[2-9][\s-]*packs?|x\d{2,3}\s+packs?)\b/.test(combined) ||
    /\b(?:bundles?|packs?)\b/.test(titleNorm) ||
    /\b(mini\s+paddles?|keychains?|display\s+paddles?|jumbo\s+paddles?|giant\s+paddles?|autograph\s+paddles?|sweet\s*spot\s+trainers?|training\s+paddles?|trainer\s+paddles?|practice\s+trainers?|wooden\s+trainers?|mystery\s+paddles?|mystery\s+box(?:es)?|blind\s+box(?:es)?|surprise\s+paddles?)\b/.test(combined) ||
    /\b(pickleball\s+camps?|camps?\b.*\bclinic|clinics?|coaching|lessons?|memberships?|tournament\s+entry|gift\s*cards?|e[\s-]*gifts?|vouchers?|shipping\s+protection|navidium|route\s+package|warranty\s+plan|extended\s+warranty|custom\s+engraving|paddle\s+demo)\b/.test(combined)
  ) {
    return { excluded: true, reason: 'bundle_mini_trainer_mystery_or_service' };
  }

  // 5. Pickleball Balls, Hoppers, Tubes, Retrievers & Ball Machines
  if (
    /\b(balls?|pickleballs|x[\s-]*40|x[\s-]*26|dura\s+fast|franklin\s+x[\s-]*40|onix\s+fuse|fuse\s+indoor|fuse\s+outdoor|pure\s+2\s+(?:indoor|outdoor)|indoor\s+balls?|outdoor\s+balls?|ball\s+hopper|ball\s+tube|pickup\s+tube|ball\s+retriever|ball\s+caddy|ball\s+cart|ball\s+basket|ball\s+collector|ball\s+machine|slinger\s+bag|lobster\s+pickle|titan\s+one|ernie\s+machine)\b/.test(combined) ||
    /^(?:balls?|pickleballs?)$/.test(typeNorm)
  ) {
    return { excluded: true, reason: 'balls_or_machine' };
  }

  // 6. Bags, Backpacks, Slings, Duffels, Covers, Cases & Sleeves
  if (
    /\b(bags?|backpacks?|duffels?|duffles?|slings?|sling\s+bags?|totes?|tote\s+bags?|tour\s+bags?|pro\s+bags?|court\s+bags?|shoe\s+bags?|rucksacks?|taschen?|sacs?|mochilas?|paddle\s+covers?|paddle\s+cases?|paddle\s+sleeves?|neoprene\s+covers?|neoprene\s+sleeves?|protective\s+covers?|zippered\s+covers?|covers?|cases?|housses?|fundas?|pouches?)\b/.test(combined)
  ) {
    return { excluded: true, reason: 'bag_or_cover' };
  }

  // 7. Overgrips, Replacement Grips, Hesacore, Lead/Tungsten/Edge Tape, Erasers, Nets & Court Lines
  if (
    /\b(overgrips?|surgrips?|hesacore|undergrips?|replacement\s+grips?|grip\s+tapes?|tacky\s+grips?|dry\s+grips?|grip\s+enhancers?|grip\s+sprays?|grip\s+bands?|silicone\s+rings?|butt\s+caps?|end\s+caps?|lead\s+tapes?|tungsten|weighted\s+tapes?|weight\s+tapes?|weight\s+strips?|balance\s+pods?|tuning\s+tapes?|edge\s+tapes?|edge\s+guards?|edgeguards?|armor\s+tapes?|protective\s+tapes?|paddle\s+erasers?|carbon\s+erasers?|cleaning\s+erasers?|erasers?|paddle\s+cleaners?|cleaning\s+blocks?|portable\s+nets?|pickleball\s+nets?|replacement\s+nets?|nets?|court\s+lines?|court\s+markers?|court\s+tapes?|dink\s+master|rebounders?|scoreboards?)\b/.test(combined) ||
    /^(?:grips?|overgrips?|tape|accessories|nets?)$/.test(typeNorm)
  ) {
    return { excluded: true, reason: 'grip_tape_eraser_or_net' };
  }

  // 8. Apparel, Headwear, Socks, Insoles, Eyewear, Drinkware & Merch
  if (
    /\b(t[\s-]*shirts?|tees?|polos?|shirts?|tank\s*tops?|tanks?|singlets?|jerseys?|crop\s*tops?|sports?\s+bras?|hoodies?|sweatshirts?|sweaters?|pullovers?|quarter[\s-]*zips?|1\/4\s+zips?|jackets?|vests?|windbreakers?|tracksuits?|shorts|skirts?|skorts?|dress(?:es)?|leggings?|tights?|pants?|trousers?|joggers?|sweatpants?|hats?|caps?|visors?|beanies?|bucket\s+hats?|headbands?|wristbands?|sweatbands?|arm\s*sleeves?|towels?|gloves?|mitts?|socks?|crew\s+socks?|ankle\s+socks?|no[\s-]*show\s+socks?|insoles?|orthotics?|shoelaces?|replacement\s+laces?|glasses|sunglasses|eyewear|eyeguards?|goggles|lenses|water\s+bottles?|bottles?|tumblers?|mugs?|cups?|coolers?|umbrellas?|stickers?|decals?|patches?|pins?|magnets?|books?|journals?)\b/.test(combined) ||
    /^(?:apparel|clothing|mens\s+apparel|womens\s+apparel|headwear|hats|socks|eyewear|drinkware|merch|merchandise)$/.test(typeNorm)
  ) {
    return { excluded: true, reason: 'apparel_eyewear_or_merch' };
  }

  return { excluded: false, reason: null };
}

/**
 * Detects canonical brand from product title, vendor, and official brand store metadata.
 */
export function detectBrand(raw, store) {
  const titleNorm = foldAccents(stripPromoGiftSuffix(raw.title || '')).toLowerCase();
  const vendorNorm = foldAccents(raw.vendor || '').toLowerCase().replace(/^brand_/, '').trim();
  const vendorIsRetailer = !vendorNorm || RETAILER_VENDORS.has(vendorNorm);

  const matchInText = (text) => {
    if (!text) return null;
    for (const b of BRAND_DEFINITIONS) {
      for (const alias of b.aliases) {
        const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(alias)}(?=[^a-z0-9]|$)`, 'i');
        if (re.test(text)) return b;
      }
    }
    return null;
  };

  const titleBrand = matchInText(titleNorm);

  const defaultStoreBrandName = store?.brand || (store?.id ? STORE_DEFAULT_BRAND[store.id] : null);
  if (store?.type === 'brand' && defaultStoreBrandName) {
    const storeBrandDef = BRAND_BY_NAME.get(defaultStoreBrandName.toLowerCase()) || {
      name: defaultStoreBrandName,
      slug: slugify(defaultStoreBrandName),
      aliases: [defaultStoreBrandName.toLowerCase()]
    };
    const vendorGuest = vendorNorm && !vendorIsRetailer ? matchInText(vendorNorm) : null;
    if (vendorGuest && vendorGuest.slug !== storeBrandDef.slug) return vendorGuest;
    if (titleBrand && titleBrand.slug !== storeBrandDef.slug) return titleBrand;
    return storeBrandDef;
  }

  if (titleBrand) return titleBrand;

  const vendorBrand = !vendorIsRetailer ? matchInText(vendorNorm) : null;
  if (vendorBrand) return vendorBrand;

  if (vendorNorm && !vendorIsRetailer && vendorNorm.length >= 2 && vendorNorm.length <= 28) {
    const cleanName = String(raw.vendor).replace(/^brand_/i, '').trim();
    return { name: cleanName, slug: slugify(cleanName), aliases: [vendorNorm] };
  }

  return { name: 'Other', slug: 'other', aliases: [] };
}

/**
 * Determines strictly whether a raw listing is a genuine Pickleball Shoe ('shoe'),
 * a genuine Pickleball Paddle ('paddle'), or out of scope (null).
 */
export function detectObjectKind(raw, brand, store = null) {
  const cleanTitle = stripPromoGiftSuffix(raw.title);
  const titleNorm = foldAccents(cleanTitle).toLowerCase();
  const handleNorm = foldAccents(String(raw.handle || '')).toLowerCase().replace(/-/g, ' ');
  const typeNorm = foldAccents(raw.product_type || '').toLowerCase();
  const tagsNorm = foldAccents((raw.tags || []).join(' | ')).toLowerCase();
  const bodyNorm = foldAccents(raw.body_text || '').toLowerCase();
  const combined = `${titleNorm} | ${handleNorm} | ${typeNorm}`;
  const fullMeta = `${combined} | ${tagsNorm}`;
  const isMultiSportStore = Boolean(store?.id && MULTI_SPORT_STORES.has(store.id));
  const isPurePickleballBrand = PURE_PICKLEBALL_BRAND_SLUGS.has(brand.slug);

  const shoeNounRe = /\b(shoes?|footwear|court\s+sneakers?|chaussures?|schuhe|schoenen|zapatillas?)\b/;
  const paddleNounRe = /\b(paddles?|pickleball\s+rackets?|pickleball\s+racquets?|pickleballschlager|raquettes?\s+de\s+pickleball)\b/;

  const hasSigShoe = SIGNATURE_PICKLEBALL_SHOE_RE.test(fullMeta) || ['tyrol', 'montis', 'cypher'].includes(brand.slug);
  const hasSigPaddle = SIGNATURE_PICKLEBALL_PADDLE_RE.test(fullMeta);

  let isShoe = (shoeNounRe.test(combined) || hasSigShoe) && !paddleNounRe.test(titleNorm);
  let isPaddle = !isShoe && (paddleNounRe.test(fullMeta) || hasSigPaddle);

  // Brand-store fallback when a dedicated pickleball brand store omits the word "Paddle" from title & product_type
  // (e.g. Six Zero "Double Black Diamond Control 16mm", Honolulu "J2K+", Vatic Pro "Prism Flash 16mm", Bread & Butter "The Filth")
  if (!isShoe && !isPaddle && (!isMultiSportStore || isPurePickleballBrand)) {
    const optNames = foldAccents((raw.options || []).map((o) => o?.name || '').join(' ')).toLowerCase();
    const varText = foldAccents((raw.variants || []).map((v) => v?.title || '').join(' ')).toLowerCase();
    if (/\b(shoe\s*size|mens\s*size|womens\s*size|pointure|schuhgrosse)\b/.test(optNames) && !/\b\d{2}\s*mm\b/.test(combined)) {
      isShoe = true;
    } else if (
      isPurePickleballBrand &&
      (
        /\b(1[1-9]|20)(?:\.\d)?\s*mm\b/.test(`${fullMeta} ${varText}`) ||
        /\b(paddle|t700|raw\s+carbon|kevlar|thermoformed|honeycomb|polymer\s+core|usap|usapa|upa-a|elongated|widebody|hybrid|swing\s*weight|twist\s*weight)\b/.test(`${fullMeta} ${bodyNorm}`)
      )
    ) {
      isPaddle = true;
    }
  }

  if (!isShoe && !isPaddle) return null;

  if (isShoe) {
    // Require explicit "pickleball" in title/handle/type (NOT generic store tags!) on multi-sport stores unless matching a 100% pickleball shoe family
    const hasExplicitPickleball = /\b(pickleball|pickelball)\b/.test(combined);
    const hasSigShoeInTitle = SIGNATURE_PICKLEBALL_SHOE_RE.test(combined) || ['tyrol', 'montis', 'cypher'].includes(brand.slug);
    if (isMultiSportStore && !hasExplicitPickleball && !hasSigShoeInTitle) {
      return null;
    }
    if (!hasExplicitPickleball && !hasSigShoeInTitle && /\b(running|walking|hiking|golf|basketball|baseball|soccer|broomball|badminton|squash|table\s+tennis|tennis)\b/.test(fullMeta)) {
      return null;
    }
    return 'shoe';
  }

  // Paddle validation on multi-sport stores (e.g. Gearbox racquetball, JOOLA table tennis, Wilson/Diadem/RacquetGuys tennis)
  if (isMultiSportStore) {
    const hasExplicitPickleball = /\b(pickleball|pickelball)\b/.test(fullMeta);
    if (!hasExplicitPickleball && !hasSigPaddle && !isPurePickleballBrand) {
      return null;
    }
    // Extra safety against Gearbox racquetball / padel or JOOLA table tennis blades
    if (/\b(racquetball|quad\s+\d+g|teardrop\s+\d+g|table\s+tennis|shakehand|penhold|flared\s+handle\s+blade)\b/.test(`${fullMeta} ${bodyNorm.slice(0, 300)}`)) {
      return null;
    }
  }

  return 'paddle';
}

/**
 * Deterministically classifies a Pickleball Paddle into one of the 4 paddle categories
 * purely from `(brand.slug, modelTokens)` so identical models across different stores ALWAYS receive the exact same category & mergeKey!
 */
export function classifyPaddleCategory(brand, modelTokens) {
  const joined = ` ${modelTokens.join(' ')} `;
  const has = (re) => re.test(joined);

  // Extract explicit thickness in mm if present in tokens
  let mm = null;
  const mmMatch = joined.match(/\b(1[0-9]|2[01])(?:\.(\d))?mm\b/);
  if (mmMatch) {
    mm = parseFloat(`${mmMatch[1]}${mmMatch[2] ? '.' + mmMatch[2] : ''}`);
  }

  // 1. Explicit Control & 16mm+ Plush / Widebody Control Models -> `control-paddles`
  if (
    (mm != null && mm >= 18) ||
    has(/\b(luxx|tempest|g20|warrior|jelly\s+bean|scorpeus|radius)\b/) ||
    (has(/\bcontrol\b/) && !has(/\b(double\s+black\s+diamond|dbd|ruby|j2k|j2ti|hurache|power)\b/)) ||
    (has(/\bprism\b/) && !has(/\bv7\b/) && (mm == null || mm >= 15)) ||
    (has(/\b(widebody|epic|s2|pegasus|cx14h)\b/) && !has(/\b(power|boomstik|bantam|tko|trufoam|1x|2x|3x)\b/) && (mm == null || mm >= 15.5))
  ) {
    return 'control-paddles';
  }

  // 2. Explicit Power, Foam-Core, Pop & Thin-Core (<= 13.5mm) Models -> `power-paddles`
  if (
    has(/\b(power|boomstik|bantam|tko|tko-c|tko-cx|alw-c|es-c|trufoam|1x|2x|3x|perseus|magnus|agassi|mod|ta-15|3s|oni|ripper|wildfire|inferno|black\s+ace|c45|refoam|ripple|alpha1|vesper|cx11e|cx11h|gx2)\b/) ||
    (brand.slug === 'six-zero' && has(/\bblack\s+diamond\b/) && !has(/\bdouble\b/)) ||
    (brand.slug === 'proton' && has(/\b(one|three|four|flamingo)\b/)) ||
    (mm != null && mm <= 13.5)
  ) {
    return 'power-paddles';
  }

  // 3. Kevlar, Titanium, 18K/3K Weave & Elongated Raw Carbon Spin Models -> `raw-carbon-paddles`
  if (
    has(/\b(kevlar|ruby|titanium|j2k|j2k-plus|j3k|j2ti|j3ti|hurache|hurache-x|filth|shogun|v7|energy|apollo|olympus|ballista|18k|12k|3k|t700|toray|raw|elongated|invikta|mx|mach\s+1|r1|r3|pulsar)\b/) ||
    (brand.slug === 'crbn' && has(/\b1\b/)) ||
    (brand.slug === 'honolulu' && has(/\b(j3|j5|j7)\b/))
  ) {
    return 'raw-carbon-paddles';
  }

  // 4. All-Court & Aero-Curve Hybrid Paddles -> `hybrid-paddles`
  return 'hybrid-paddles';
}

/**
 * Convenience wrapper returning one of the 5 DinkProScout categories or null.
 */
export function detectCategory(raw, brand, store = null) {
  const kind = detectObjectKind(raw, brand, store);
  if (!kind) return null;
  if (kind === 'shoe') return 'pickleball-shoes';
  const tokens = extractModelSignature(raw.title, brand, 'paddle');
  return classifyPaddleCategory(brand, tokens);
}

/**
 * Extracts core thickness (`12.7mm`, `13mm`, `14mm`, `15mm`, `16mm`, `19mm`, `20mm`) from text.
 */
export function parseThicknessMm(text) {
  if (!text) return '';
  const lower = foldAccents(text).toLowerCase();
  const m = lower.match(/(?:^|[^0-9.])(1[0-9]|2[01])(?:\.(\d))?\s*mm\b/);
  if (!m) return '';
  const dec = m[2] && m[2] !== '0' ? `.${m[2]}` : '';
  return `${m[1]}${dec}mm`;
}

/**
 * Extracts explicit shape option ONLY when a Shopify option is dedicated to Paddle Shape
 * (e.g. `Elongated`, `Hybrid`, `Widebody`, `Standard`, `Invikta`, `Epic`, `S2`, `Flash`, `V7`, `Hurache-X`, `Vapor`, `Pegasus`).
 */
function parseVariantSplitShape(text, isShapeOption = false) {
  if (!text) return '';
  const lower = foldAccents(text).toLowerCase().trim();
  if (!lower || lower === 'default title') return '';
  if (isShapeOption) {
    if (/\binvikta\b/.test(lower)) return 'Invikta';
    if (/\bepic\b/.test(lower)) return 'Epic';
    if (/\bs2\b/.test(lower)) return 'S2';
    if (/\bomni\b/.test(lower)) return 'Omni';
    if (/\bhurache[\s-]*x\b/.test(lower)) return 'Hurache-X';
    if (/\bvapor\b/.test(lower)) return 'Vapor';
    if (/\bpegasus\b/.test(lower)) return 'Pegasus';
    if (/\bflash\b/.test(lower)) return 'Flash';
    if (/\bv7\b/.test(lower)) return 'V7';
    if (/\bbloom\b/.test(lower)) return 'Bloom';
    if (/\belongated\b/.test(lower)) return 'Elongated';
    if (/\bhybrid\b/.test(lower)) return 'Hybrid';
    if (/\b(widebody|wide\s+body)\b/.test(lower)) return 'Widebody';
    if (/\bstandard\b/.test(lower) && !/\bweight\b/.test(lower)) return 'Standard';
  }
  return '';
}

/**
 * Splits a multi-thickness or multi-shape Shopify paddle product into separate virtual listings
 * so 14mm and 16mm (or Elongated and Hybrid) NEVER mix on the same PDP, while merging cleanly
 * with shops that list each thickness/shape as its own product!
 */
function splitPaddleVariantsByCoreAndShape(raw) {
  const variants = Array.isArray(raw.variants) ? raw.variants : [];
  if (variants.length === 0) return [];

  // Strip multi-thickness range notes like "(14mm & 16mm)" or "14mm/16mm" so each split variant gets only its single exact mm!
  const cleanTitle = stripPromoGiftSuffix(raw.title)
    .replace(/\s*[\[(]?\b1[1-9](?:\.\d)?\s*mm\s*(?:&|\/|\band\b|,)\s*1[1-9](?:\.\d)?\s*mm\b[\])]?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  const titleMm = parseThicknessMm(cleanTitle);
  const optDefs = Array.isArray(raw.options) ? raw.options : [];

  let mmOptIdx = -1;
  let shapeOptIdx = -1;
  for (const def of optDefs) {
    const idx = Number(def.position || 1) - 1;
    const n = foldAccents(def.name || '').toLowerCase();
    if (mmOptIdx === -1 && /\b(thickness|core|size|mm|spec|model|style)\b/.test(n)) {
      const hasMmValues = variants.some((v) => Boolean(parseThicknessMm([v.option1, v.option2, v.option3][idx])));
      if (hasMmValues) mmOptIdx = idx;
    }
    if (shapeOptIdx === -1 && /\b(shape|body|head\s*shape|style|model)\b/.test(n)) {
      const hasShapeValues = variants.some((v) => Boolean(parseVariantSplitShape([v.option1, v.option2, v.option3][idx], true)));
      if (hasShapeValues) shapeOptIdx = idx;
    }
  }

  // Also check if variant titles themselves encode distinct thicknesses (e.g. "14mm / Black", "16mm / Black")
  const hasAnyVarMm = variants.some((v) => Boolean(parseThicknessMm(v.title)));
  if (mmOptIdx === -1 && !hasAnyVarMm && shapeOptIdx === -1) {
    return [{ virtualTitle: raw.title, variants }];
  }

  const buckets = new Map();
  for (const v of variants) {
    const opts = [v.option1, v.option2, v.option3];
    const vMm = (mmOptIdx >= 0 ? parseThicknessMm(opts[mmOptIdx]) : '') || parseThicknessMm(v.title) || titleMm || '';
    const vShape = shapeOptIdx >= 0 ? parseVariantSplitShape(opts[shapeOptIdx], true) : '';
    const key = `${vShape.toLowerCase()}|${vMm.toLowerCase()}`;
    if (!buckets.has(key)) {
      buckets.set(key, { vShape, vMm, list: [] });
    }
    buckets.get(key).list.push(v);
  }

  if (buckets.size <= 1) {
    const only = Array.from(buckets.values())[0];
    let vTitle = cleanTitle;
    if (only.vShape && !new RegExp(`\\b${escapeRegex(only.vShape)}\\b`, 'i').test(vTitle)) {
      vTitle = `${vTitle} ${only.vShape}`;
    }
    if (only.vMm && !titleMm) {
      vTitle = `${vTitle} ${only.vMm}`;
    }
    return [{ virtualTitle: vTitle, variants: only.list }];
  }

  const result = [];
  for (const b of buckets.values()) {
    let vTitle = cleanTitle;
    if (b.vShape && !new RegExp(`\\b${escapeRegex(b.vShape)}\\b`, 'i').test(vTitle)) {
      vTitle = `${vTitle} ${b.vShape}`;
    }
    if (b.vMm && !new RegExp(`\\b${escapeRegex(b.vMm)}\\b`, 'i').test(vTitle)) {
      vTitle = `${vTitle} ${b.vMm}`;
    }
    result.push({ virtualTitle: vTitle.trim(), variants: b.list });
  }
  return result;
}

export function detectProPlayer(rawTitle, bodyText = '') {
  const norm = foldAccents(`${rawTitle} | ${String(bodyText || '').slice(0, 320)}`).toLowerCase();
  for (const entry of PRO_PLAYER_SIGNATURES) {
    for (const pat of entry.patterns) {
      const re = new RegExp(`(?:^|[^a-z0-9])${pat}(?=[^a-z0-9]|$)`, 'i');
      if (re.test(norm)) return entry.canonical;
    }
  }
  if (/\bagassi\b/i.test(norm)) return 'Andre Agassi';
  if (/\bgraf\b/i.test(norm)) return 'Steffi Graf';
  if (/\balw-c\b/i.test(norm)) return 'Anna Leigh Waters';
  return null;
}

export function detectIsJunior(titleNorm, handleNorm = '', typeNorm = '') {
  const combined = `${titleNorm} | ${handleNorm} | ${typeNorm}`;
  return /\b(junior|jr|jnr|kids?|youth|child(?:ren)?|boys?|girls?)\b/.test(combined);
}

/**
 * Extracts canonical model tokens for `mergeKey` with ZERO abusive merging:
 * - Preserves thickness (`12.7mm`, `13mm`, `14mm`, `15mm`, `16mm`, `19mm`, `20mm`)
 * - Preserves shape (`elongated`, `hybrid`, `widebody`, `invikta`, `epic`, `s2`, `omni`, `flash`, `v7`, `hurache-x`, `vapor`, `pegasus`, `mx`, `ex`, `sx`, `xl`, `max`)
 * - Preserves face & construction (`kevlar`, `titanium`, `ti`, `18k`, `12k`, `3k`, `cfs`, `cgs`, `cas`, `trufoam`, `prism`, `saga`, `pro-iv`, `3s`, `c2`, `v2`, `6.0`)
 * - Preserves shoe division (`mens`, `womens`, `junior`) so Men's and Women's shoes never merge!
 */
export function extractModelSignature(rawTitle, brand, objectKind) {
  const promoClean = stripPromoGiftSuffix(rawTitle);
  let text = foldAccents(promoClean).toLowerCase();

  if (objectKind !== 'shoe') {
    // Strip trailing pure colorway suffix after hyphen/pipe/parens while protecting Black Diamond, Coral, Ruby, Black Ace
    text = text.replace(PADDLE_TRAILING_COLOR_RE, ' ');
  }

  // Strip pro player signature ONLY if concrete paddle family tokens remain (keep Agassi, Graf, or standalone signature models)
  const prePlayerText = text;
  for (const entry of PRO_PLAYER_SIGNATURES) {
    if (entry.canonical === 'Andre Agassi' || entry.canonical === 'Steffi Graf') continue;
    for (const pat of entry.patterns) {
      const re = new RegExp(`(?:\\b(?:by|signature)\\s+)?(?:^|[^a-z0-9])${pat}(?=[^a-z0-9]|$)`, 'gi');
      text = text.replace(re, ' ');
    }
  }

  // Remember SLK sub-brand before stripping Selkirk brand aliases
  const hadSlkToken = brand.slug === 'selkirk' && /\bslk\b/.test(prePlayerText);

  // Strip brand aliases
  for (const alias of brand.aliases || []) {
    const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(alias)}(?=[^a-z0-9]|$)`, 'gi');
    text = text.replace(re, ' ');
  }

  if (hadSlkToken || (brand.slug === 'selkirk' && /\b(halo|evo|omega|latitude|atlas|era)\b/.test(text))) {
    text = `slk ${text}`;
  }

  // Brand-specific canonical harmonizations
  if (brand.slug === 'crbn') {
    text = text
      .replace(/\bcrbn\s*([1234]x?)\b/g, '$1')
      .replace(/\bpower\s+series\b/g, 'power');
    if (/\btrufoam\b/.test(text)) {
      text = text
        .replace(/\btf\b/g, ' ')
        .replace(/\(\s*(?:elongated|square|hybrid|widebody)(?:,\s*[^)]*)?\s*\)/g, ' ');
    }
  }
  if (brand.slug === 'six-zero') {
    text = text
      .replace(/\(\s*6\.0\s*\)/g, ' ')
      .replace(/\bdbd\b/g, 'double black diamond');
    if (/\bruby\b/.test(text)) {
      text = text.replace(/\b(?:100%?\s*)?kevlar\b/g, ' ');
    }
  }
  if (brand.slug === 'honolulu') {
    text = text.replace(/\bsword\s*(?:&|and)\s*shield\b/g, ' ');
  }

  // Normalize thickness ("16 mm" -> "16mm", "12.7 mm" -> "12.7mm"), generations & compounds
  text = text
    .replace(/\b(1[0-9]|2[01])(?:\.(\d))?\s*mm\b/g, (_, whole, dec) => `${whole}${dec && dec !== '0' ? '.' + dec : ''}mm`)
    .replace(/\bpro\s+4\b/g, 'pro iv')
    .replace(/\bgen\s*([234])\b/g, 'gen$1')
    .replace(/\bv\s*([2347])(?:\.0)?\b/g, 'v$1')
    .replace(/\bhurache\s+x\b/g, 'hurache-x')
    .replace(/\bwide\s+body\b/g, 'widebody')
    .replace(/\ball[\s-]+court\b/g, 'all-court')
    .replace(/\braw\s+carbon(?:\s+fiber|\s+fibre)?\b/g, 'raw-carbon')
    .replace(/\bcarbon\s+(?:fiber|fibre)\b/g, ' ')
    .replace(/([a-z0-9])\+(?=[^a-z0-9]|$)/g, '$1-plus')
    .replace(/\b(?:jr|jnr|junior|kids?|youth)\b/g, 'junior');

  if (objectKind === 'shoe') {
    // Strict Men's vs Women's vs Junior shoe separation
    let genderTok = '';
    if (/\b(women'?s?|woman|ladies|womens|femmes?|damen|\bw\b)\b/.test(text)) {
      genderTok = 'womens';
      text = text.replace(/\b(women'?s?|woman|ladies|womens|femmes?|damen|\bw\b)\b/g, ' ');
    } else if (/\b(men'?s?|man|mens|hommes?|herren|\bm\b)\b/.test(text)) {
      genderTok = 'mens';
      text = text.replace(/\b(men'?s?|man|mens|hommes?|herren|\bm\b)\b/g, ' ');
    }
    // Strip width markers (2E, 4E, Wide), SKU codes, and colorway words from shoe mergeKey so sizes/widths/colors merge onto 1 shoe model PDP
    text = text
      .replace(/\b(?:extra\s+wide|wide|2e|4e|d\s+width|b\s+width)\b/g, ' ')
      .replace(/\b\d{4}[a-z]\d{3}(?:-\d{3})?\b/g, ' ')
      .replace(/\b[a-z]{2}\d{4}\b/g, ' ')
      .replace(/\b(?:eu|eur|us|uk)\s*\d{1,2}(?:[.,]\d)?\b/g, ' ');
    for (const col of SHOE_COLOR_WORDS) {
      const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(col)}(?=[^a-z0-9]|$)`, 'gi');
      text = text.replace(re, ' ');
    }
    if (genderTok) text = `${text} ${genderTok}`;
  } else {
    // Strip inline weight specs in oz ("7.8-8.2 oz") from paddle title while preserving model numbers
    text = text
      .replace(/\b[78](?:\.\d)?\s*-\s*[789](?:\.\d)?\s*oz\b/g, ' ')
      .replace(/\b[78](?:\.\d)?\s*oz\b/g, ' ');
  }

  const parseToks = (src) => src
    .replace(/[^a-z0-9.-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((tok) => tok && !GENERIC_STOPWORDS.has(tok) && (tok.length > 1 || /[0-9xve]/i.test(tok)));

  let filtered = parseToks(text);

  // If stripping a pro player left zero model tokens (e.g. "Franklin Ben Johns Signature 16mm"), restore player name tokens
  if (filtered.filter((t) => !/^\d+(?:\.\d+)?mm$/.test(t)).length === 0) {
    filtered = parseToks(prePlayerText);
    for (const alias of brand.aliases || []) {
      filtered = filtered.filter((t) => t !== alias);
    }
  }

  const seenNatural = new Set();
  const naturalOrdered = [];
  for (const tok of filtered) {
    if (!seenNatural.has(tok)) {
      seenNatural.add(tok);
      naturalOrdered.push(tok);
    }
  }

  let uniqueSorted = [...naturalOrdered].sort();
  if (uniqueSorted.length === 0) {
    uniqueSorted = ['pro'];
    naturalOrdered.push('pro');
  }
  uniqueSorted._natural = naturalOrdered;
  return uniqueSorted;
}

export function normalizeDisplayCasing(title) {
  const words = String(title || '').trim().split(/\s+/).filter(Boolean);
  return words.map((word, idx) => {
    const m = word.match(/^([([{"']*)([A-Za-z0-9'+./-]+)([)\]}",.:;]*)$/);
    if (!m) return word;
    const [, lead, core, trail] = m;
    const upperCore = core.toUpperCase();

    if (/^(1[0-9]|2[01])(?:\.\d)?mm$/i.test(core)) {
      return `${lead}${core.toLowerCase()}${trail}`;
    }
    if (UPPERCASE_ACRONYMS.has(upperCore)) {
      if (upperCore === 'J2TI' || upperCore === 'J3TI') {
        return `${lead}${upperCore.slice(0, 2)}Ti${trail}`;
      }
      return `${lead}${upperCore}${trail}`;
    }
    if (/\d/.test(core) && /[A-Za-z]/.test(core) && core.length <= 6) {
      if (/^\d+(?:st|nd|rd|th)$/i.test(core)) return `${lead}${core.toLowerCase()}${trail}`;
      if (/^gen[234]$/i.test(core)) return `${lead}Gen ${core.slice(3)}${trail}`;
      return `${lead}${upperCore}${trail}`;
    }

    const lettersOnly = core.replace(/[^A-Za-z]/g, '');
    const isAllCaps = lettersOnly.length >= 2 && lettersOnly === lettersOnly.toUpperCase();
    const isAllLower = lettersOnly.length >= 2 && lettersOnly === lettersOnly.toLowerCase();

    if (isAllCaps || isAllLower) {
      const lower = core.toLowerCase();
      if (idx > 0 && LOWERCASE_CONNECTORS.has(lower)) {
        return `${lead}${lower}${trail}`;
      }
      if (lower === 'prokennex') return `${lead}ProKennex${trail}`;
      if (lower === 'paddletek') return `${lead}Paddletek${trail}`;
      if (lower === 'trufoam') return `${lead}TruFoam${trail}`;
      if (lower === 'courtstrike') return `${lead}CourtStrike${trail}`;
      if (lower === 'dinkshot') return `${lead}DinkShot${trail}`;
      if (lower === 'proshot') return `${lead}ProShot${trail}`;
      if (lower === 'hypercourt') return `${lead}Hypercourt${trail}`;
      if (lower === 'ultrashot') return `${lead}Ultrashot${trail}`;
      if (lower === 'fuelcell') return `${lead}FuelCell${trail}`;
      const titled = lower.replace(/(^|[-'/])([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`).replace(/'S\b/g, "'s");
      return `${lead}${titled}${trail}`;
    }

    return word;
  }).join(' ');
}

function buildDisplayModelName(brand, modelTokens, category, rawTitles) {
  const brandPrefix = brand.name;
  const slugTokens = modelTokens._natural || modelTokens;

  if (category === 'pickleball-shoes') {
    const genderLabel = slugTokens.includes('womens')
      ? "Women's"
      : slugTokens.includes('mens')
        ? "Men's"
        : slugTokens.includes('junior')
          ? 'Junior'
          : '';
    const coreShoeTokens = slugTokens
      .filter((t) => !['mens', 'womens', 'junior'].includes(t))
      .map((t) => t.replace(/-plus\b/gi, '+'));
    const prettyCore = normalizeDisplayCasing(coreShoeTokens.join(' '));
    const parts = [
      brand.slug !== 'other' ? brandPrefix : '',
      prettyCore,
      genderLabel,
      'Pickleball Shoes'
    ].filter(Boolean);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  const foreignRe = /\b(raquettes?|pickleballschlager|schlager|chaussures?)\b/i;
  const rankedTitles = [...rawTitles].map((t) => stripPromoGiftSuffix(t)).filter(Boolean).sort((a, b) => {
    const score = (s) => {
      const f = foldAccents(s);
      let penalty = 0;
      if (foreignRe.test(f)) penalty += 50;
      const letters = f.replace(/[^A-Za-z]/g, '');
      if (letters.length > 6 && letters === letters.toUpperCase()) penalty += 15;
      return penalty * 1000 + s.length;
    };
    return score(a) - score(b);
  });

  let cleaned = foldAccents(rankedTitles[0] || '');
  const isForeign = foreignRe.test(cleaned);

  if (cleaned && !isForeign) {
    cleaned = cleaned
      .replace(/\u2014|\u2013/g, '-')
      .replace(PADDLE_TRAILING_COLOR_RE, ' ')
      .replace(/\b(1[0-9]|2[01])(?:\.(\d))?\s*mm\b/gi, (_, w, d) => `${w}${d && d !== '0' ? '.' + d : ''}mm`)
      .replace(/\b(?:pickleball\s+)?(?:paddles?|rackets?|racquets?)\b/gi, ' ')
      .replace(/\b(?:usap|usapa|upa-a)\s*(?:approved|certified)?\b/gi, ' ')
      .replace(/[\s/|:,.-]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    cleaned = normalizeDisplayCasing(cleaned);
    const brandFold = foldAccents(brandPrefix).toLowerCase();
    const cleanFold = foldAccents(cleaned).toLowerCase();
    if (brand.slug !== 'other' && !cleanFold.startsWith(brandFold)) {
      cleaned = `${brandPrefix} ${cleaned}`.trim();
    }
    // Ensure thickness token is visible in display title if present in modelTokens
    const mmToken = slugTokens.find((t) => /^(1[0-9]|2[01])(?:\.\d)?mm$/.test(t));
    if (mmToken && !new RegExp(`\\b${escapeRegex(mmToken)}\\b`, 'i').test(cleaned)) {
      cleaned = `${cleaned} ${mmToken}`;
    }
    cleaned = `${cleaned} Pickleball Paddle`;
  } else {
    const prettyTokens = normalizeDisplayCasing(
      slugTokens.join(' ').replace(/\ball-court\b/gi, 'All-Court').replace(/\braw-carbon\b/gi, 'Raw Carbon').replace(/-plus\b/gi, '+')
    );
    cleaned = `${brand.slug !== 'other' ? brandPrefix + ' ' : ''}${prettyTokens} Pickleball Paddle`.trim();
  }

  return cleaned.replace(/\u2014/g, '-').replace(/\s+/g, ' ').trim();
}

export function extractPickleballAttributes(category, modelTokens, titleNorm, bodyNorm) {
  const tokenSet = new Set(modelTokens);
  const full = `${titleNorm} | ${bodyNorm}`;

  if (category === 'pickleball-shoes') {
    let shoeGender = 'unisex';
    if (tokenSet.has('junior')) shoeGender = 'junior';
    else if (tokenSet.has('womens')) shoeGender = 'womens';
    else if (tokenSet.has('mens')) shoeGender = 'mens';
    return {
      coreThickness: null,
      paddleShape: null,
      faceMaterial: null,
      construction: null,
      shoeGender
    };
  }

  // Core thickness
  let coreThickness = modelTokens.find((t) => /^(1[0-9]|2[01])(?:\.\d)?mm$/.test(t)) || null;
  if (!coreThickness) {
    const bodyMm = parseThicknessMm(full);
    if (bodyMm) coreThickness = bodyMm;
  }

  // Paddle shape
  let paddleShape = 'standard';
  if (
    tokenSet.has('elongated') || tokenSet.has('invikta') || tokenSet.has('v7') || tokenSet.has('hurache-x') ||
    tokenSet.has('mx') || tokenSet.has('perseus') || tokenSet.has('magnus') || tokenSet.has('filth') ||
    tokenSet.has('shogun') || tokenSet.has('tko-cx') || tokenSet.has('cx14e') || tokenSet.has('cx11e') ||
    /\b(elongated|16\.5\s*(?:in|"|inch))\b/.test(full)
  ) {
    paddleShape = 'elongated';
  } else if (
    tokenSet.has('hybrid') || tokenSet.has('flash') || tokenSet.has('vapor') || tokenSet.has('hyperion') ||
    tokenSet.has('j2') || tokenSet.has('j2k') || tokenSet.has('j2k-plus') || tokenSet.has('j2ti') ||
    tokenSet.has('coral') || tokenSet.has('invader') ||
    /\b(hybrid\s+shape|aero[\s-]*curve|16\.2\s*(?:in|"|inch)|16\.3\s*(?:in|"|inch))\b/.test(full) ||
    (tokenSet.has('double') && tokenSet.has('diamond'))
  ) {
    paddleShape = 'hybrid';
  } else if (
    tokenSet.has('widebody') || tokenSet.has('epic') || tokenSet.has('s2') || tokenSet.has('scorpeus') ||
    tokenSet.has('pegasus') || tokenSet.has('radius') || tokenSet.has('fat') ||
    /\b(widebody|wide\s+body|8\.1\d?\s*(?:in|"|inch)|8\.25\s*(?:in|"|inch))\b/.test(full)
  ) {
    paddleShape = 'widebody';
  }

  // Face material
  let faceMaterial = 'raw-carbon';
  if (tokenSet.has('kevlar') || tokenSet.has('ruby') || tokenSet.has('j2k') || tokenSet.has('j2k-plus') || tokenSet.has('j3k') || /\b(kevlar|aramid|dupont)\b/.test(full)) {
    faceMaterial = 'kevlar';
  } else if (tokenSet.has('titanium') || tokenSet.has('j2ti') || tokenSet.has('j3ti') || /\btitanium\b/.test(full)) {
    faceMaterial = 'titanium';
  } else if (/\b(fiberglass|fiber\s+glass|composite\s+fiberglass|graphite\s+face)\b/.test(full) && !/\b(t700|raw\s+carbon|toray|cfs)\b/.test(full)) {
    faceMaterial = 'fiberglass';
  }

  // Construction
  let construction = 'standard-core';
  if (tokenSet.has('trufoam') || tokenSet.has('refoam') || tokenSet.has('boomstik') || tokenSet.has('3s') || /\b(trufoam|full[\s-]*foam|foam\s+core|propulsion\s+core|sstcore|sst\s+core)\b/.test(full)) {
    construction = 'foam-core';
  } else if (/\b(thermoform\w*|unibody|foam[\s-]*injected\s+walls?|edge\s+foam)\b/.test(full) || category === 'power-paddles') {
    construction = 'thermoformed';
  }

  return {
    coreThickness,
    paddleShape,
    faceMaterial,
    construction,
    shoeGender: null
  };
}

export function parseShoeSize(text, storeCountry = 'US', isDedicatedSizeOption = false) {
  if (!text) return '';
  const norm = foldAccents(text).replace(/,/g, '.').trim();
  const lower = norm.toLowerCase();
  if (!lower || lower === 'default title' || lower === 'one size') return '';

  const euExplicit = lower.match(/\b(?:eu|eur|fr)\s*[:.-]?\s*(3[3-9]|4[0-9]|50)(?:(\.[05])|\s*([12]\/3))?\b/);
  if (euExplicit) {
    const frac = euExplicit[3] ? ` ${euExplicit[3]}` : (euExplicit[2] === '.5' ? '.5' : '');
    return `EU ${euExplicit[1]}${frac}`;
  }

  const usExplicit = lower.match(/\bus\s*(?:m|w|men'?s?|women'?s?)?\s*[:.-]?\s*(1[0-6]|[4-9])(\.5|\.0)?\b/);
  if (usExplicit) {
    return `US ${usExplicit[1]}${usExplicit[2] === '.5' ? '.5' : ''}`;
  }

  const ukExplicit = lower.match(/\buk\s*[:.-]?\s*(1[0-5]|[3-9])(\.5|\.0)?\b/);
  if (ukExplicit) {
    return `UK ${ukExplicit[1]}${ukExplicit[2] === '.5' ? '.5' : ''}`;
  }

  const euBare = lower.match(/(?:^|[\s/|(),:-])(3[5-9]|4[0-9])(?:(\.[05])|\s*([12]\/3))?(?=$|[\s/|(),:-])/);
  if (euBare) {
    const frac = euBare[3] ? ` ${euBare[3]}` : (euBare[2] === '.5' ? '.5' : '');
    return `EU ${euBare[1]}${frac}`;
  }

  if (isDedicatedSizeOption || /^(1[0-5]|[4-9])(\.5|\.0)?(?:\s*(?:2e|4e|d|b|w|wide))?$/.test(lower)) {
    const bareSmall = lower.match(/(?:^|[\s/|(),:-])(1[0-5]|[4-9])(\.5|\.0)?(?=$|[\s/|(),:-]|2e|4e|wide)/);
    if (bareSmall) {
      const prefix = storeCountry === 'GB' ? 'UK' : 'US';
      return `${prefix} ${bareSmall[1]}${bareSmall[2] === '.5' ? '.5' : ''}`;
    }
  }

  return '';
}

export function parseShoeWidth(text) {
  if (!text) return '';
  const lower = foldAccents(text).toLowerCase().trim();
  if (!lower || lower === 'default title') return '';
  if (/\b(4e|extra\s+wide|x-wide)\b/.test(lower)) return 'Extra Wide (4E)';
  if (/\b(2e|wide)\b/.test(lower)) return 'Wide (2E)';
  if (/\b(regular|standard|medium|\bd\b|\bb\b)\b/.test(lower)) return 'Regular';
  return '';
}

export function parseVariantColor(text, isDedicatedColorOption = false) {
  if (!text) return '';
  const clean = foldAccents(text).trim();
  const lower = clean.toLowerCase();
  if (!lower || lower === 'default title') return '';
  if (isDedicatedColorOption && !/^(3[3-9]|4\d|[4-9]|1[0-5])(\.5)?$/.test(lower) && !/^\d{2}(?:\.\d)?\s*mm$/.test(lower)) {
    return normalizeDisplayCasing(clean.replace(/\s+/g, ' ').slice(0, 26));
  }
  const found = [];
  for (const col of SHOE_COLOR_WORDS.slice(0, 28)) {
    const re = new RegExp(`\\b${escapeRegex(col)}\\b`, 'i');
    if (re.test(lower)) {
      const cap = col.charAt(0).toUpperCase() + col.slice(1);
      if (!found.includes(cap)) found.push(cap);
    }
  }
  return found.slice(0, 2).join(' / ');
}

function parsePaddleVariantSpec(text) {
  if (!text) return '';
  const lower = foldAccents(text).toLowerCase().trim();
  if (!lower || lower === 'default title') return '';
  if (/\b(light\s*weight|lite)\b/.test(lower)) return 'Lightweight';
  if (/\b(mid\s*weight|standard\s+weight|regular\s+weight)\b/.test(lower)) return 'Standard Weight';
  if (/\bheavy\s*weight\b/.test(lower)) return 'Heavyweight';
  if (/\b(long\s+handle|extended\s+handle)\b/.test(lower)) return 'Long Handle';
  if (/\b(short\s+handle|standard\s+handle)\b/.test(lower)) return 'Standard Handle';
  if (/\bthin\s+grip\b/.test(lower)) return 'Thin Grip';
  const ozMatch = lower.match(/\b([78](?:\.\d{1,2})?)\s*oz\b/);
  if (ozMatch) return `${ozMatch[1]} oz`;
  return '';
}

function isExcludedVariantTitle(variantTitle) {
  if (!variantTitle) return false;
  const v = foldAccents(variantTitle).toLowerCase();
  return /\b(cover\s+only|case\s+only|sleeve\s+only|overgrips?\s+only|eraser\s+only|tape\s+only|balls?\s+only|bag\s+only|gift\s+wrap|slightly\s+used|used|return\s*\/?\s*demo|demo|blemish\w*|cosmetic\s+defect|b[\s-]*stock)\b/.test(v);
}

function isPlaceholderPrice(priceNative, priceUsd) {
  if (!Number.isFinite(priceNative) || priceNative <= 0) return true;
  if (Math.abs(priceNative - 999) < 0.02 || Math.abs(priceNative - 999.99) < 0.02 || priceNative >= 9999) return true;
  if (!Number.isFinite(priceUsd) || priceUsd >= 950) return true;
  return false;
}

function filterCorruptedIntraListingVariants(variants) {
  const inStock = variants.filter((v) => v.available && v.priceNative > 0);
  if (inStock.length < 2) return variants;
  const sortedPrices = inStock.map((v) => v.priceNative).sort((a, b) => a - b);
  const minP = sortedPrices[0];
  const maxP = sortedPrices[sortedPrices.length - 1];
  if (minP <= 0 || maxP / minP <= 3.0) return variants;
  const mid = Math.floor(sortedPrices.length / 2);
  const median = sortedPrices.length % 2 === 1
    ? sortedPrices[mid]
    : (sortedPrices[mid - 1] + sortedPrices[mid]) / 2;
  const lo = 0.42 * median;
  const hi = 2.1 * median;
  const cleaned = variants.filter((v) => v.priceNative >= lo && v.priceNative <= hi);
  return cleaned.length > 0 ? cleaned : variants;
}

export function formatVariantSpec(dim1, dim2, dim3) {
  return [dim1, dim2, dim3].filter(Boolean).join(' · ');
}

function scoreStandardVariant(v, category) {
  let score = 0;
  if (category === 'pickleball-shoes') {
    const mUs = v.dim1?.match(/^US\s+(\d+(?:\.\d+)?)/);
    const mUk = v.dim1?.match(/^UK\s+(\d+(?:\.\d+)?)/);
    const mEu = v.dim1?.match(/^EU\s+(\d+(?:\.\d+)?)/);
    if (mUs) {
      const n = parseFloat(mUs[1]);
      if (n >= 8 && n <= 11.5) score += 6;
      else if (n >= 6.5 && n <= 12.5) score += 3;
    } else if (mUk) {
      const n = parseFloat(mUk[1]);
      if (n >= 7 && n <= 10.5) score += 6;
    } else if (mEu) {
      const n = parseFloat(mEu[1]);
      if (n >= 40 && n <= 45) score += 6;
    }
    if (v.dim2 === 'Regular' || !v.dim2) score += 2;
  } else if (v.dim1 === 'Standard Weight' || v.dim1 === 'Standard Handle') {
    score += 4;
  }
  return score;
}

export function sortShoeSizes(list) {
  const rank = (s) => {
    if (s.startsWith('US ')) return parseFloat(s.slice(3)) || 0;
    if (s.startsWith('UK ')) return 100 + (parseFloat(s.slice(3)) || 0);
    if (s.startsWith('EU ')) return 200 + (parseFloat(s.slice(3).replace(' 1/3', '.33').replace(' 2/3', '.67')) || 0);
    return 900;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/**
 * Unified 3-axis variant dimensions:
 * - Shoes:   [dim1 = shoeSize,   dim2 = shoeWidth, dim3 = shoeColor]
 * - Paddles: [dim1 = paddleSpec, dim2 = '',        dim3 = paddleColor]
 */
function extractVariantDims(v, raw, category, store) {
  const opts = [v.option1, v.option2, v.option3];
  const optDefs = Array.isArray(raw.options) ? raw.options : [];
  const fullVarText = [v.title, v.option1, v.option2, v.option3].filter(Boolean).join(' / ');

  if (category === 'pickleball-shoes') {
    let shoeSize = '';
    let shoeWidth = '';
    let color = '';
    for (const def of optDefs) {
      const idx = Number(def.position || 1) - 1;
      const val = opts[idx];
      if (!val) continue;
      const n = foldAccents(def.name || '').toLowerCase();
      if (!shoeSize && /\b(size|pointure|grosse|maat|talla)\b/.test(n)) {
        shoeSize = parseShoeSize(val, store.country, true);
        if (!shoeWidth) shoeWidth = parseShoeWidth(val);
      } else if (!shoeWidth && /\b(width|fit|largeur|weite)\b/.test(n)) {
        shoeWidth = parseShoeWidth(val);
      } else if (!color && /\b(colou?r|couleur|farbe|kleur|style)\b/.test(n)) {
        color = parseVariantColor(val, true);
      }
    }
    if (!shoeSize) shoeSize = parseShoeSize(fullVarText, store.country, false);
    if (!shoeWidth) shoeWidth = parseShoeWidth(`${raw.title || ''} ${fullVarText}`);
    if (!color) color = parseVariantColor(raw.title || '', false);
    return [shoeSize, shoeWidth, color];
  }

  let paddleSpec = '';
  let paddleColor = '';
  for (const def of optDefs) {
    const idx = Number(def.position || 1) - 1;
    const val = opts[idx];
    if (!val) continue;
    const n = foldAccents(def.name || '').toLowerCase();
    if (!paddleSpec && /\b(weight|handle|grip|spec|option|size)\b/.test(n)) {
      paddleSpec = parsePaddleVariantSpec(val);
    } else if (!paddleColor && /\b(colou?r|couleur|farbe|kleur|edition|finish)\b/.test(n)) {
      paddleColor = parseVariantColor(val, true);
    }
  }
  if (!paddleSpec) paddleSpec = parsePaddleVariantSpec(fullVarText);
  return [paddleSpec, '', paddleColor];
}

export function normalizeCatalog({ storePayloads, stores, ratesData }) {
  const storeMap = new Map((stores || []).map((s) => [s.id, s]));
  const normalizedListings = [];
  const storeGearCounts = new Map();

  for (const payload of storePayloads || []) {
    const store = storeMap.get(payload.storeId);
    if (!store || store.enabled === false) continue;
    const isSkippedHandle = compileSkipMatcher(store.skipHandles);

    let storeGearTotal = 0;
    let storeInStockTotal = 0;

    for (const rawInput of payload.products || []) {
      if (!rawInput || !rawInput.handle || isSkippedHandle(rawInput.handle)) continue;
      const cleanedTitle = cleanInlineTitle(rawInput.title);
      if (!cleanedTitle) continue;
      const raw = cleanedTitle !== rawInput.title ? { ...rawInput, title: cleanedTitle } : rawInput;

      const excl = checkPickleballExclusion(raw);
      if (excl.excluded) continue;

      const brand = detectBrand(raw, store);
      const objectKind = detectObjectKind(raw, brand, store);
      if (!objectKind) continue;

      const primaryImage = raw.images?.[0]?.src || null;
      const imageByVariantId = new Map();
      for (const img of raw.images || []) {
        for (const vid of img.variant_ids || []) {
          if (img.src) imageByVariantId.set(vid, img.src);
        }
      }

      const virtualGroups = objectKind === 'paddle'
        ? splitPaddleVariantsByCoreAndShape(raw)
        : [{ virtualTitle: raw.title, variants: Array.isArray(raw.variants) ? raw.variants : [] }];

      for (const vg of virtualGroups) {
        const modelTokens = extractModelSignature(vg.virtualTitle, brand, objectKind);
        const category = objectKind === 'shoe'
          ? 'pickleball-shoes'
          : classifyPaddleCategory(brand, modelTokens);
        const categoryFloorUsd = CATEGORY_FLOORS_USD[category] || 38;

        const rawVariants = [];
        for (const v of vg.variants) {
          if (isExcludedVariantTitle(v.title)) continue;
          const priceNative = Number(v.price);
          if (!Number.isFinite(priceNative) || priceNative <= 0) continue;

          let priceUsd;
          try {
            priceUsd = convertCurrency(priceNative, store.currency, 'USD', ratesData);
          } catch {
            continue;
          }
          if (isPlaceholderPrice(priceNative, priceUsd)) continue;
          if (priceUsd < categoryFloorUsd || priceUsd > MAX_VARIANT_PRICE_USD) continue;

          const compareNativeRaw = v.compare_at_price != null ? Number(v.compare_at_price) : null;
          const compareNative = Number.isFinite(compareNativeRaw) && compareNativeRaw > priceNative && !isPlaceholderPrice(compareNativeRaw, priceUsd)
            ? compareNativeRaw
            : null;

          const [dim1, dim2, dim3] = extractVariantDims(v, raw, category, store);
          const varImage = v.image_src || (v.id != null ? imageByVariantId.get(v.id) : null) || primaryImage;
          const varUrl = buildStoreVariantUrl(store, raw.handle, v.id != null ? v.id : null);

          rawVariants.push({
            id: v.id != null ? String(v.id) : '',
            available: Boolean(v.available),
            priceNative: Math.round(priceNative * 100) / 100,
            priceUsd: roundUsd(priceUsd),
            compareNative: compareNative ? Math.round(compareNative * 100) / 100 : null,
            dim1,
            dim2,
            dim3,
            specLabel: formatVariantSpec(dim1, dim2, dim3),
            url: varUrl,
            image: varImage
          });
        }

        const validVariants = filterCorruptedIntraListingVariants(rawVariants);
        if (validVariants.length === 0) continue;

        storeGearTotal++;
        if (validVariants.some((vv) => vv.available)) storeInStockTotal++;

        const groupPrimaryImage = validVariants.find((vv) => vv.available && vv.image)?.image
          || validVariants[0]?.image
          || primaryImage;

        normalizedListings.push({
          store,
          handle: raw.handle,
          rawTitle: vg.virtualTitle,
          bodyText: raw.body_text || '',
          brand,
          category,
          modelTokens,
          primaryImage: groupPrimaryImage,
          variants: validVariants
        });
      }
    }

    storeGearCounts.set(store.id, {
      gearProductCount: storeGearTotal,
      inStockGearCount: storeInStockTotal
    });
  }

  const groups = new Map();
  for (const item of normalizedListings) {
    const mergeKey = `${item.brand.slug}|${item.category}|${item.modelTokens.join('-')}`;
    if (!groups.has(mergeKey)) {
      groups.set(mergeKey, {
        mergeKey,
        brandDef: item.brand,
        category: item.category,
        modelTokens: item.modelTokens,
        naturalTokens: item.modelTokens._natural || item.modelTokens,
        listings: [],
        rawTitles: []
      });
    }
    const g = groups.get(mergeKey);
    g.listings.push(item);
    g.rawTitles.push(item.rawTitle);
  }

  const catalogProducts = [];
  const usedSlugs = new Set();

  for (const group of groups.values()) {
    const { category, brandDef, modelTokens } = group;

    const byStoreHandle = new Map();
    let mainImage = null;

    const inStockSizesSet = new Set();
    const inStockWidthsSet = new Set();
    const inStockSpecsSet = new Set();
    const inStockColorsSet = new Set();
    const inStockZonesSet = new Set();

    for (const listing of group.listings) {
      if (!mainImage && listing.primaryImage) mainImage = listing.primaryImage;
      const offerKey = `${listing.store.id}|${listing.handle}`;
      const defaultBrandName = listing.store.brand || STORE_DEFAULT_BRAND[listing.store.id];
      const merchantGroup = listing.store.merchantGroup
        || (listing.store.type === 'brand' && defaultBrandName ? `${slugify(defaultBrandName)}-official` : listing.store.id);
      const zone = listing.store.zone
        || (listing.store.country === 'CA' ? 'ca'
          : listing.store.country === 'US' ? 'us'
            : listing.store.country === 'GB' ? 'uk'
              : (listing.store.country === 'AU' || listing.store.country === 'NZ') ? 'au'
                : 'eu');

      if (!byStoreHandle.has(offerKey)) {
        byStoreHandle.set(offerKey, {
          storeId: listing.store.id,
          handle: listing.handle,
          merchantGroup,
          storeName: listing.store.name,
          storeType: listing.store.type || 'retailer',
          domain: listing.store.domain,
          country: listing.store.country,
          zone,
          currency: listing.store.currency,
          variants: []
        });
      }
      const acc = byStoreHandle.get(offerKey);
      for (const v of listing.variants) {
        acc.variants.push(v);
        if (!mainImage && v.image) mainImage = v.image;
        if (v.available) {
          inStockZonesSet.add(zone);
          if (category === 'pickleball-shoes') {
            if (v.dim1) inStockSizesSet.add(v.dim1);
            if (v.dim2) inStockWidthsSet.add(v.dim2);
            if (v.dim3) inStockColorsSet.add(v.dim3);
          } else {
            if (v.dim1) inStockSpecsSet.add(v.dim1);
            if (v.dim3) inStockColorsSet.add(v.dim3);
          }
        }
      }
    }

    if (byStoreHandle.size === 0) continue;

    const offers = [];
    for (const acc of byStoreHandle.values()) {
      const inStockVars = acc.variants.filter((v) => v.available);
      const activePool = inStockVars.length > 0 ? [...inStockVars] : [...acc.variants];

      activePool.sort((a, b) => {
        if (Math.abs(a.priceUsd - b.priceUsd) > 0.02) return a.priceUsd - b.priceUsd;
        if (Math.abs(a.priceNative - b.priceNative) > 0.02) return a.priceNative - b.priceNative;
        const stdDiff = scoreStandardVariant(b, category) - scoreStandardVariant(a, category);
        if (stdDiff !== 0) return stdDiff;
        return a.priceUsd - b.priceUsd;
      });

      const bestVar = activePool[0];
      const minPriceNative = bestVar.priceNative;
      const maxPriceNative = Math.max(...activePool.map((v) => v.priceNative));
      const minOfferUsd = bestVar.priceUsd;
      const maxOfferUsd = Math.max(...activePool.map((v) => v.priceUsd));

      let bestCompareNative = null;
      let retailSalePct = 0;
      if (bestVar.compareNative && bestVar.compareNative > bestVar.priceNative) {
        bestCompareNative = bestVar.compareNative;
        const pct = Math.round(((bestVar.compareNative - bestVar.priceNative) / bestVar.compareNative) * 100);
        if (pct >= 5 && pct <= 80) retailSalePct = pct;
      }

      const bestPriceSpecs = [];
      const otherSpecs = [];
      if (inStockVars.length > 0) {
        const sortedInStock = [...inStockVars].sort((a, b) => {
          if (Math.abs(a.priceUsd - b.priceUsd) > 0.02) return a.priceUsd - b.priceUsd;
          return scoreStandardVariant(b, category) - scoreStandardVariant(a, category);
        });
        for (const v of sortedInStock) {
          const lbl = v.specLabel || 'In stock';
          if (Math.abs(v.priceNative - minPriceNative) <= 0.02) {
            if (!bestPriceSpecs.includes(lbl)) bestPriceSpecs.push(lbl);
          } else if (!bestPriceSpecs.includes(lbl) && !otherSpecs.includes(lbl)) {
            otherSpecs.push(lbl);
          }
        }
      }

      const compactVariants = [];
      const seenSpecIdx = new Map();
      const sortedForTuples = [...inStockVars].sort((a, b) => {
        if (Math.abs(a.priceUsd - b.priceUsd) > 0.02) return a.priceUsd - b.priceUsd;
        return scoreStandardVariant(b, category) - scoreStandardVariant(a, category);
      });
      for (const v of sortedForTuples) {
        const sk = `${v.dim1}|${v.dim2}|${v.dim3}`;
        if (!seenSpecIdx.has(sk)) {
          seenSpecIdx.set(sk, compactVariants.length);
          compactVariants.push([
            v.dim1 || '',
            v.dim2 || '',
            v.dim3 || '',
            v.priceNative,
            v.priceUsd,
            v.id,
            v.url
          ]);
        }
      }

      const hasOfferSpread = inStockVars.length > 0 && maxPriceNative > minPriceNative + 0.02;
      const offerOneSizeDeal = category === 'pickleball-shoes' && inStockVars.length > 0 && bestPriceSpecs.length === 1 && bestPriceSpecs[0] !== 'In stock' && (hasOfferSpread || compactVariants.length === 1);

      offers.push({
        storeId: acc.storeId,
        handle: acc.handle,
        merchantGroup: acc.merchantGroup,
        storeName: acc.storeName,
        storeType: acc.storeType,
        domain: acc.domain,
        country: acc.country,
        zone: acc.zone,
        currency: acc.currency,
        inStock: inStockVars.length > 0,
        minPriceNative,
        maxPriceNative,
        minPriceUsd: minOfferUsd,
        maxPriceUsd: maxOfferUsd,
        compareNative: bestCompareNative,
        retailSalePct,
        bestVariantId: bestVar.id,
        url: bestVar.url,
        bestPriceSpecs,
        otherSpecs,
        oneSizeDeal: offerOneSizeDeal,
        variants: compactVariants
      });
    }

    offers.sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if (Math.abs(a.minPriceUsd - b.minPriceUsd) > 0.02) return a.minPriceUsd - b.minPriceUsd;
      return a.storeName.localeCompare(b.storeName);
    });

    const inStockOffers = offers.filter((o) => o.inStock);
    const inStockStoreCount = new Set(inStockOffers.map((o) => o.storeId)).size;
    const inStockMerchantGroupCount = new Set(inStockOffers.map((o) => o.merchantGroup || o.storeId)).size;
    const totalStoreCount = new Set(offers.map((o) => o.storeId)).size;
    const isCompared = inStockMerchantGroupCount >= 2;

    const pricePool = inStockOffers.length > 0 ? inStockOffers : offers;
    const minPriceUsd = Math.min(...pricePool.map((o) => o.minPriceUsd));
    const maxPriceUsd = Math.max(...pricePool.map((o) => o.maxPriceUsd ?? o.minPriceUsd));
    const bestOffer = pricePool[0];

    let maxSameSpecSavingPct = 0;
    let sameSpecSavingDetail = null;
    const specBuckets = new Map();
    for (const o of inStockOffers) {
      for (const tup of o.variants) {
        const specKey = [tup[0], tup[1]].filter(Boolean).join(' · ');
        if (!specKey) continue;
        if (!specBuckets.has(specKey)) specBuckets.set(specKey, []);
        specBuckets.get(specKey).push({
          storeId: o.storeId,
          merchantGroup: o.merchantGroup || o.storeId,
          usd: tup[4]
        });
      }
    }
    for (const [specKey, entries] of specBuckets.entries()) {
      const mGroups = new Set(entries.map((e) => e.merchantGroup)).size;
      if (mGroups >= 2) {
        const low = Math.min(...entries.map((e) => e.usd));
        const high = Math.max(...entries.map((e) => e.usd));
        if (high > low && low > 0) {
          const pct = Math.round(((high - low) / high) * 100);
          if (pct >= 4 && pct <= 80 && pct > maxSameSpecSavingPct) {
            maxSameSpecSavingPct = pct;
            sameSpecSavingDetail = { specLabel: specKey, lowUsd: low, highUsd: high };
          }
        }
      }
    }
    if (maxSameSpecSavingPct === 0 && isCompared && !bestOffer.oneSizeDeal) {
      const low = Math.min(...inStockOffers.map((o) => o.minPriceUsd));
      const high = Math.max(...inStockOffers.map((o) => o.minPriceUsd));
      if (high > low && low > 0) {
        const pct = Math.round(((high - low) / high) * 100);
        if (pct >= 4 && pct <= 80) {
          maxSameSpecSavingPct = pct;
          sameSpecSavingDetail = { specLabel: 'Same Model', lowUsd: low, highUsd: high };
        }
      }
    }

    const maxRetailSalePct = inStockOffers.reduce((acc, o) => Math.max(acc, o.retailSalePct || 0), 0);

    const bestBodyText = group.listings
      .map((l) => l.bodyText)
      .filter((t) => t && t.length > 40)
      .sort((a, b) => b.length - a.length)[0] || '';

    const title = buildDisplayModelName(brandDef, modelTokens, category, group.rawTitles);
    const combinedTitlesNorm = foldAccents(group.rawTitles.join(' | ')).toLowerCase();
    const bodyNorm = foldAccents(bestBodyText).toLowerCase();

    const attrs = extractPickleballAttributes(category, modelTokens, combinedTitlesNorm, bodyNorm);
    const isJunior = modelTokens.includes('junior') || detectIsJunior(combinedTitlesNorm);
    const proPlayer = detectProPlayer(group.rawTitles.join(' | '), bestBodyText);

    const catSlugSuffix = category === 'pickleball-shoes' ? 'pickleball-shoes' : 'pickleball-paddle';
    const slugTokens = group.naturalTokens || modelTokens;
    let baseSlug = slugify(
      `${brandDef.slug !== 'other' ? brandDef.name : ''}-${slugTokens.join('-')}-${catSlugSuffix}`
    );
    if (!baseSlug) baseSlug = slugify(title);
    let slug = baseSlug;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${suffix++}`;
    }
    usedSlugs.add(slug);

    const inStockSizes = sortShoeSizes(Array.from(inStockSizesSet));
    const widthOrder = ['Regular', 'Wide (2E)', 'Extra Wide (4E)'];
    const inStockWidths = Array.from(inStockWidthsSet).sort((a, b) => {
      const ia = widthOrder.indexOf(a);
      const ib = widthOrder.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
    const inStockSpecs = Array.from(inStockSpecsSet).sort();
    const inStockColors = Array.from(inStockColorsSet).sort();
    const inStockZones = ['us', 'ca', 'uk', 'eu', 'au'].filter((z) => inStockZonesSet.has(z));

    const specOffers = {};
    const recordSpecOffer = (specKey, predFn) => {
      const hits = [];
      for (const o of inStockOffers) {
        const matchingTuples = o.variants.filter(predFn);
        if (matchingTuples.length > 0) {
          const cheapest = matchingTuples[0];
          hits.push({
            storeId: o.storeId,
            storeName: o.storeName,
            merchantGroup: o.merchantGroup || o.storeId,
            currency: o.currency,
            minPriceNative: cheapest[3],
            minPriceUsd: cheapest[4],
            url: cheapest[6]
          });
        }
      }
      if (hits.length > 0) {
        hits.sort((a, b) => a.minPriceUsd - b.minPriceUsd || a.storeName.localeCompare(b.storeName));
        specOffers[specKey] = {
          minPriceUsd: hits[0].minPriceUsd,
          minPriceNative: hits[0].minPriceNative,
          currency: hits[0].currency,
          storeId: hits[0].storeId,
          storeName: hits[0].storeName,
          url: hits[0].url,
          inStockStoreCount: new Set(hits.map((h) => h.storeId)).size,
          inStockMerchantGroupCount: new Set(hits.map((h) => h.merchantGroup)).size
        };
      }
    };

    for (const sz of inStockSizes) recordSpecOffer(`size:${sz}`, (v) => v[0] === sz);
    for (const wd of inStockWidths) recordSpecOffer(`width:${wd}`, (v) => v[1] === wd);
    for (const sp of inStockSpecs) recordSpecOffer(`spec:${sp}`, (v) => v[0] === sp);
    for (const col of inStockColors) recordSpecOffer(`color:${col}`, (v) => v[2] === col);

    const totalDistinctInStockSpecs = new Set(
      inStockOffers.flatMap((o) => o.variants.map((v) => `${v[0]}|${v[1]}|${v[2]}`))
    ).size;
    const bestPriceSpecs = inStockOffers.length > 0 ? bestOffer.bestPriceSpecs : [];
    const oneSizeDeal = category === 'pickleball-shoes' && inStockOffers.length > 0 && bestPriceSpecs.length === 1 && bestPriceSpecs[0] !== 'In stock' && (
      bestOffer.oneSizeDeal || totalDistinctInStockSpecs > 1
    );

    catalogProducts.push({
      slug,
      mergeKey: group.mergeKey,
      title,
      brand: brandDef.name,
      brandSlug: brandDef.slug,
      category,
      isJunior,
      proPlayer,
      coreThickness: attrs.coreThickness,
      paddleShape: attrs.paddleShape,
      faceMaterial: attrs.faceMaterial,
      construction: attrs.construction,
      shoeGender: attrs.shoeGender,
      image: mainImage,
      inStockSizes,
      inStockWidths,
      inStockSpecs,
      inStockColors,
      inStockZones,
      bestPriceSpecs,
      oneSizeDeal,
      specOffers,
      inStock: inStockStoreCount > 0,
      isCompared,
      inStockStoreCount,
      inStockMerchantGroupCount,
      totalStoreCount,
      minPriceUsd,
      maxPriceUsd,
      bestOffer: {
        storeId: bestOffer.storeId,
        handle: bestOffer.handle,
        storeName: bestOffer.storeName,
        zone: bestOffer.zone,
        country: bestOffer.country,
        currency: bestOffer.currency,
        priceNative: bestOffer.minPriceNative,
        maxPriceNative: bestOffer.maxPriceNative ?? bestOffer.minPriceNative,
        priceUsd: bestOffer.minPriceUsd,
        variantId: bestOffer.bestVariantId,
        url: bestOffer.url
      },
      maxSameSpecSavingPct,
      sameSpecSavingDetail,
      maxRetailSalePct,
      descriptionSnippet: bestBodyText.replace(/\u2014/g, '-').slice(0, 360),
      offers,
      distinctRawTitles: Array.from(new Set(group.rawTitles))
    });
  }

  catalogProducts.sort((a, b) => {
    if (a.isCompared !== b.isCompared) return a.isCompared ? -1 : 1;
    if (b.inStockMerchantGroupCount !== a.inStockMerchantGroupCount) return b.inStockMerchantGroupCount - a.inStockMerchantGroupCount;
    if (b.inStockStoreCount !== a.inStockStoreCount) return b.inStockStoreCount - a.inStockStoreCount;
    if (b.maxSameSpecSavingPct !== a.maxSameSpecSavingPct) return b.maxSameSpecSavingPct - a.maxSameSpecSavingPct;
    return a.title.localeCompare(b.title);
  });

  const overlapReport = buildStoreOverlapReport(stores, catalogProducts, storeGearCounts);
  const mergeAudit = buildMergeAudit(catalogProducts);
  const cleanProducts = catalogProducts.map(({ distinctRawTitles, mergeKey, ...rest }) => rest);

  const totalOffers = cleanProducts.reduce((sum, p) => sum + p.offers.length, 0);
  const comparedProducts = cleanProducts.filter((p) => p.isCompared).length;
  const inStockProducts = cleanProducts.filter((p) => p.inStock).length;
  const activeStores = overlapReport.stores.filter((s) => s.inStockGear > 0).length;

  return {
    catalog: {
      generatedAt: new Date().toISOString(),
      ratesDate: ratesData?.date || null,
      stats: {
        totalProducts: cleanProducts.length,
        comparedProducts,
        inStockProducts,
        totalOffers,
        activeStores,
        totalStores: (stores || []).filter((s) => s.enabled !== false).length
      },
      products: cleanProducts
    },
    overlapReport,
    mergeAudit,
    storeGearCounts
  };
}

function buildStoreOverlapReport(stores, catalogProducts, storeGearCounts) {
  const perStore = new Map();
  for (const s of stores || []) {
    if (s.enabled === false) continue;
    const counts = storeGearCounts.get(s.id) || { gearProductCount: 0, inStockGearCount: 0 };
    perStore.set(s.id, {
      storeId: s.id,
      name: s.name,
      domain: s.domain,
      country: s.country,
      zone: s.zone || '',
      currency: s.currency,
      type: s.type,
      merchantGroup: s.merchantGroup || s.id,
      totalGear: counts.gearProductCount,
      inStockGear: counts.inStockGearCount,
      participatesInComparisons: 0,
      uniqueComparisonsEnabled: 0,
      bestPriceCount: 0
    });
  }

  let totalComparedProducts = 0;
  for (const p of catalogProducts) {
    if (!p.isCompared) continue;
    totalComparedProducts++;
    const inStockOffers = p.offers.filter((o) => o.inStock);
    const lowestUsd = inStockOffers[0].minPriceUsd;

    const seenStoresOnProd = new Set();
    const bestStoresOnProd = new Set();
    for (const offer of inStockOffers) {
      seenStoresOnProd.add(offer.storeId);
      if (Math.abs(offer.minPriceUsd - lowestUsd) < 0.015) {
        bestStoresOnProd.add(offer.storeId);
      }
    }

    for (const storeId of seenStoresOnProd) {
      const entry = perStore.get(storeId);
      if (!entry) continue;
      entry.participatesInComparisons++;
      if (p.inStockMerchantGroupCount === 2) {
        entry.uniqueComparisonsEnabled++;
      }
      if (bestStoresOnProd.has(storeId)) {
        entry.bestPriceCount++;
      }
    }
  }

  const list = Array.from(perStore.values()).sort((a, b) => (
    b.participatesInComparisons - a.participatesInComparisons || b.bestPriceCount - a.bestPriceCount
  ));

  return {
    generatedAt: new Date().toISOString(),
    totalComparedProducts,
    stores: list
  };
}

function buildMergeAudit(catalogProducts) {
  const multiTitleMerges = catalogProducts
    .filter((p) => p.distinctRawTitles && p.distinctRawTitles.length >= 2)
    .slice(0, 200)
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      brand: p.brand,
      category: p.category,
      coreThickness: p.coreThickness,
      paddleShape: p.paddleShape,
      inStockStoreCount: p.inStockStoreCount,
      priceRangeUsd: [p.minPriceUsd, p.maxPriceUsd],
      distinctRawTitles: p.distinctRawTitles
    }));

  const byBucket = new Map();
  for (const p of catalogProducts) {
    const key = `${p.brandSlug}|${p.category}`;
    if (!byBucket.has(key)) byBucket.set(key, []);
    byBucket.get(key).push(p);
  }

  const nearDuplicates = [];
  for (const items of byBucket.values()) {
    if (items.length < 2 || items.length > 150) continue;
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const tokA = new Set(slugify(a.title).split('-').filter((t) => t.length > 1));
      for (let j = i + 1; j < items.length; j++) {
        const b = items[j];
        const tokB = new Set(slugify(b.title).split('-').filter((t) => t.length > 1));
        let inter = 0;
        for (const t of tokA) {
          if (tokB.has(t)) inter++;
        }
        const union = tokA.size + tokB.size - inter;
        const jaccard = union > 0 ? inter / union : 0;
        if (jaccard >= 0.72) {
          nearDuplicates.push({
            slugA: a.slug,
            titleA: a.title,
            slugB: b.slug,
            titleB: b.title,
            similarity: Math.round(jaccard * 100) / 100
          });
        }
      }
    }
  }

  nearDuplicates.sort((a, b) => b.similarity - a.similarity);

  return {
    generatedAt: new Date().toISOString(),
    multiTitleMerges,
    nearDuplicates: nearDuplicates.slice(0, 200)
  };
}
