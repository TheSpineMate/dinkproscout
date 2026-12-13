import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { writeBinary } from './fs-utf8.mjs';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(typeStr, dataBuf) {
  const typeBuf = Buffer.from(typeStr, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcInput = Buffer.concat([typeBuf, dataBuf]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function sdRoundedBox(px, py, hx, hy, r) {
  const qx = Math.abs(px) - hx + r;
  const qy = Math.abs(py) - hy + r;
  const outDist = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inDist = Math.min(Math.max(qx, qy), 0);
  return outDist + inDist - r;
}

const BALL_HOLES = [
  [0, 0],
  [-0.062, -0.052],
  [0.062, -0.052],
  [-0.062, 0.055],
  [0.062, 0.055]
];

/**
 * Evaluates normalized pixel color (u, v in [-1, 1]) for DinkProScout emblem:
 * - 100% opaque #0F1021 edge-to-edge canvas
 * - Deep tournament-court obsidian squircle with #7C3AED Pro Court Purple rim
 * - Crisp geometric Elongated Pickleball Paddle (rounded rectangular carbon-purple face + bright edge guard + white wrapped grip)
 * - Perforated Emerald Pickleball (#10B981) with 5 precision holes beside the paddle head
 */
function sampleLogoPixel(u, v, aaWidth) {
  const bgR = 15;
  const bgG = 16;
  const bgB = 33;

  const dShield = sdRoundedBox(u, v, 0.88, 0.88, 0.22);
  const shieldAlpha = 1 - smoothstep(-aaWidth, aaWidth, dShield);
  if (shieldAlpha <= 0.001) return [bgR, bgG, bgB, 255];

  // Deep obsidian-violet court radial gradient (#0F1021 -> #1D1B38)
  const rad = clamp(Math.hypot(u + 0.24, v + 0.26) / 1.45, 0, 1);
  let r = Math.round(29 - rad * 14);
  let g = Math.round(27 - rad * 11);
  let b = Math.round(56 - rad * 23);

  // Crisp Pro Court Purple inner rim border (#7C3AED)
  const dBorder = Math.abs(dShield + 0.055) - 0.013;
  const borderMix = (1 - smoothstep(-aaWidth, aaWidth, dBorder)) * 0.46;
  r = Math.round(r * (1 - borderMix) + 124 * borderMix);
  g = Math.round(g * (1 - borderMix) + 58 * borderMix);
  b = Math.round(b * (1 - borderMix) + 237 * borderMix);

  // Rotate pickleball paddle slightly (-18 deg) around (-0.07, 0.02)
  const cosA = 0.9510565;
  const sinA = 0.309017;
  const du = u + 0.07;
  const dv = v - 0.02;
  const px = du * cosA - dv * sinA;
  const py = du * sinA + dv * cosA;

  // 1. Classic rectangular/aero-curve elongated Pickleball Paddle Face (NO holes in paddle face — solid raw carbon!)
  const dHead = sdRoundedBox(px, py + 0.16, 0.315, 0.395, 0.135);
  // Subtle throat taper connecting face to handle
  const dNeck = sdRoundedBox(px, py - 0.22, 0.115, 0.085, 0.04);
  const dPaddleFace = Math.min(dHead, dNeck);

  const paddleMix = 1 - smoothstep(-aaWidth, aaWidth, dPaddleFace);
  if (paddleMix > 0) {
    const dInnerFace = dHead + 0.046;
    const rimFactor = 1 - smoothstep(-aaWidth, aaWidth, -dInnerFace);
    const grad = clamp((py + 0.56) / 0.92, 0, 1);
    // Pro Court Purple gradient (#A78BFA -> #7C3AED -> #5B21B6)
    let pr = Math.round(167 + (91 - 167) * grad);
    let pg = Math.round(139 + (33 - 139) * grad);
    let pb = Math.round(250 + (182 - 250) * grad);

    // Subtle carbon weave diagonal micro-texture inside face
    if (dInnerFace < -0.005) {
      const weave = ((Math.floor((px + py) * 28) + Math.floor((px - py) * 28)) & 1) ? 0.06 : -0.04;
      pr = clamp(Math.round(pr * (1 + weave)), 0, 255);
      pg = clamp(Math.round(pg * (1 + weave)), 0, 255);
      pb = clamp(Math.round(pb * (1 + weave)), 0, 255);
    }

    // Crisp bright edge-guard highlight around the paddle head
    const edgeGlow = clamp(rimFactor, 0, 1) * (py < 0.22 ? 0.85 : 0.22);
    pr = Math.round(pr * (1 - edgeGlow) + 245 * edgeGlow);
    pg = Math.round(pg * (1 - edgeGlow) + 243 * edgeGlow);
    pb = Math.round(pb * (1 - edgeGlow) + 255 * edgeGlow);

    r = Math.round(r * (1 - paddleMix) + pr * paddleMix);
    g = Math.round(g * (1 - paddleMix) + pg * paddleMix);
    b = Math.round(b * (1 - paddleMix) + pb * paddleMix);
  }

  // 2. Clean white octagonal pickleball grip handle + flared butt cap
  const dGrip = Math.min(
    sdRoundedBox(px, py - 0.43, 0.066, 0.165, 0.026),
    sdRoundedBox(px, py - 0.585, 0.082, 0.026, 0.014)
  );
  const gripMix = 1 - smoothstep(-aaWidth, aaWidth, dGrip);
  if (gripMix > 0) {
    const gShade = clamp((px + 0.07) / 0.14, 0, 1);
    let gr = Math.round(250 - gShade * 22);
    let gg = Math.round(250 - gShade * 22);
    let gb = Math.round(255 - gShade * 18);
    // Overgrip spiral stripes
    const stripe = Math.abs(((py * 16 + px * 3.5) % 1 + 1) % 1 - 0.5);
    if (stripe < 0.08 && py < 0.55) {
      gr -= 24;
      gg -= 24;
      gb -= 18;
    }
    r = Math.round(r * (1 - gripMix) + gr * gripMix);
    g = Math.round(g * (1 - gripMix) + gg * gripMix);
    b = Math.round(b * (1 - gripMix) + gb * gripMix);
  }

  // 3. Perforated Emerald Verified-Price Pickleball (#10B981) in lower-right pocket
  const bx = u - 0.35;
  const by = v - 0.24;
  const dBall = Math.hypot(bx, by) - 0.145;
  const ballMix = 1 - smoothstep(-aaWidth, aaWidth, dBall);
  if (ballMix > 0) {
    const bLight = clamp(1 - Math.hypot(bx + 0.045, by + 0.045) / 0.25, 0, 1);
    let br = Math.round(5 + bLight * 28);
    let bgc = Math.round(150 + bLight * 58);
    let bb = Math.round(105 + bLight * 40);

    // 5 authentic drilled pickleball holes
    let dHoleMin = 99;
    for (let i = 0; i < BALL_HOLES.length; i++) {
      const dh = Math.hypot(bx - BALL_HOLES[i][0], by - BALL_HOLES[i][1]) - 0.021;
      if (dh < dHoleMin) dHoleMin = dh;
    }
    const holeMix = (1 - smoothstep(-aaWidth, aaWidth, dHoleMin)) * 0.78;
    br = Math.round(br * (1 - holeMix) + 6 * holeMix);
    bgc = Math.round(bgc * (1 - holeMix) + 64 * holeMix);
    bb = Math.round(bb * (1 - holeMix) + 48 * holeMix);

    r = Math.round(r * (1 - ballMix) + br * ballMix);
    g = Math.round(g * (1 - ballMix) + bgc * ballMix);
    b = Math.round(b * (1 - ballMix) + bb * ballMix);
  }

  const outR = Math.round(bgR * (1 - shieldAlpha) + r * shieldAlpha);
  const outG = Math.round(bgG * (1 - shieldAlpha) + g * shieldAlpha);
  const outB = Math.round(bgB * (1 - shieldAlpha) + b * shieldAlpha);
  return [outR, outG, outB, 255];
}

export function renderLogoRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aaWidth = 2.2 / size;
  for (let y = 0; y < size; y++) {
    const v = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1;
      const [r, g, b, a] = sampleLogoPixel(u, v, aaWidth);
      const idx = (y * size + x) * 4;
      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }
  return rgba;
}

export function renderOpaqueAvatarRgba(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const aaWidth = 2.2 / size;
  const bgR = 15;
  const bgG = 16;
  const bgB = 33;
  for (let y = 0; y < size; y++) {
    const v = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const u = ((x + 0.5) / size) * 2 - 1;
      const [r, g, b, a] = sampleLogoPixel(u, v, aaWidth);
      const mix = a / 255;
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(bgR * (1 - mix) + r * mix);
      rgba[idx + 1] = Math.round(bgG * (1 - mix) + g * mix);
      rgba[idx + 2] = Math.round(bgB * (1 - mix) + b * mix);
      rgba[idx + 3] = 255;
    }
  }
  return rgba;
}

export function encodePngRgba(width, height, rgbaBuf) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const rawScanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    rawScanlines[rowStart] = 0;
    rgbaBuf.copy(rawScanlines, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(rawScanlines, { level: 9 });
  return Buffer.concat([
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', Buffer.alloc(0))
  ]);
}

export function encodeFaviconIco32(rgba32) {
  const width = 32;
  const height = 32;
  const xorSize = width * height * 4;
  const andRowBytes = 4;
  const andSize = andRowBytes * height;
  const bmpHeaderSize = 40;
  const imageByteSize = bmpHeaderSize + xorSize + andSize;

  const icoHeader = Buffer.alloc(6);
  icoHeader.writeUInt16LE(0, 0);
  icoHeader.writeUInt16LE(1, 2);
  icoHeader.writeUInt16LE(1, 4);

  const dirEntry = Buffer.alloc(16);
  dirEntry[0] = width;
  dirEntry[1] = height;
  dirEntry[2] = 0;
  dirEntry[3] = 0;
  dirEntry.writeUInt16LE(1, 4);
  dirEntry.writeUInt16LE(32, 6);
  dirEntry.writeUInt32LE(imageByteSize, 8);
  dirEntry.writeUInt32LE(6 + 16, 12);

  const dibHeader = Buffer.alloc(bmpHeaderSize);
  dibHeader.writeUInt32LE(bmpHeaderSize, 0);
  dibHeader.writeInt32LE(width, 4);
  dibHeader.writeInt32LE(height * 2, 8);
  dibHeader.writeUInt16LE(1, 12);
  dibHeader.writeUInt16LE(32, 14);
  dibHeader.writeUInt32LE(0, 16);
  dibHeader.writeUInt32LE(xorSize + andSize, 20);

  const xorMask = Buffer.alloc(xorSize);
  const andMask = Buffer.alloc(andSize, 0);
  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y;
    for (let x = 0; x < width; x++) {
      const sIdx = (srcY * width + x) * 4;
      const dIdx = (y * width + x) * 4;
      xorMask[dIdx] = rgba32[sIdx + 2];
      xorMask[dIdx + 1] = rgba32[sIdx + 1];
      xorMask[dIdx + 2] = rgba32[sIdx];
      xorMask[dIdx + 3] = rgba32[sIdx + 3];
    }
  }

  return Buffer.concat([icoHeader, dirEntry, dibHeader, xorMask, andMask]);
}

export function generateBrandIcons(outDir) {
  const rgba512 = renderLogoRgba(512);
  const logoPng = encodePngRgba(512, 512, rgba512);
  writeBinary(path.join(outDir, 'logo.png'), logoPng);

  const avatarRgba512 = renderOpaqueAvatarRgba(512);
  const avatarPng = encodePngRgba(512, 512, avatarRgba512);
  writeBinary(path.join(outDir, 'avatar-512.png'), avatarPng);
  writeBinary(path.join(outDir, 'DinkProScout-avatar.png'), avatarPng);

  const siteRootCandidate = path.resolve(outDir, '..');
  const parentProjectDir = path.resolve(siteRootCandidate, '..');
  if (fs.existsSync(path.join(siteRootCandidate, 'site.config.json')) && fs.existsSync(parentProjectDir)) {
    writeBinary(path.join(parentProjectDir, 'DinkProScout-avatar.png'), avatarPng);
    writeBinary(path.join(parentProjectDir, 'dinkproscout-avatar-512.png'), avatarPng);
  }

  const rgba32 = renderLogoRgba(32);
  const faviconIco = encodeFaviconIco32(rgba32);
  writeBinary(path.join(outDir, 'favicon.ico'), faviconIco);
}
