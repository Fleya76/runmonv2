// Exporte les sprites de créatures (sources 64 × 64 de `assets/creatures/` à la racine)
// vers l'app mobile, agrandis au plus proche voisin, et génère leur registre.
//
//   pnpm --filter @runmon/mobile sprites
//
// React Native lisse toute image mise à l'échelle : chaque taille d'affichage
// (64, 128 et 192 dp) a donc ses fichiers, en trois densités (@1x, @2x, @3x),
// pour que l'appareil n'ait presque jamais à agrandir.
// Sans dépendance : PNG RGBA 8 bits non entrelacés uniquement (format PixelLab).
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = join(root, '../../assets/creatures');
const outDir = join(root, 'assets/creatures');
const registryFile = join(root, 'src/shared/lib/creature-sprites.generated.ts');

const SOURCE_SIZE = 64;
/** Taille d'affichage (dp) → sous-dossier. 64 dp reste à la racine (chemins existants). */
const DISPLAY_SIZES = { 64: '', 128: 'md', 192: 'lg' };
const DENSITIES = [1, 2, 3];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function readPng(file) {
  const data = readFileSync(file);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (offset < data.length) {
    const length = data.readUInt32BE(offset);
    const type = data.toString('latin1', offset + 4, offset + 8);
    const body = data.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      const [depth, colorType, , , interlace] = body.subarray(8, 13);
      if (depth !== 8 || colorType !== 6 || interlace !== 0) {
        throw new Error(`${file} : seul le PNG RGBA 8 bits non entrelacé est pris en charge`);
      }
    } else if (type === 'IDAT') {
      idat.push(body);
    }
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const upLeft = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0;
      let predictor = 0;
      if (filter === 1) predictor = left;
      else if (filter === 2) predictor = up;
      else if (filter === 3) predictor = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - upLeft;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - upLeft)];
        predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
      }
      pixels[y * stride + x] = (value + predictor) & 0xff;
    }
  }
  return { width, height, pixels };
}

function chunk(type, body) {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(body.length, 0);
  header.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([header.subarray(4), body])), 0);
  return Buffer.concat([header, body, crc]);
}

function writePng(file, { width, height, pixels }) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++)
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(file, png);
}

function scale(image, factor) {
  const width = image.width * factor;
  const height = image.height * factor;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (Math.floor(y / factor) * image.width + Math.floor(x / factor)) * 4;
      image.pixels.copy(pixels, (y * width + x) * 4, from, from + 4);
    }
  }
  return { width, height, pixels };
}

const ids = readdirSync(sourceDir)
  .filter((file) => /^[a-z0-9-]+\.png$/.test(file))
  .map((file) => file.slice(0, -4))
  .sort();

rmSync(outDir, { recursive: true, force: true });
for (const [size, folder] of Object.entries(DISPLAY_SIZES)) {
  mkdirSync(join(outDir, folder), { recursive: true });
  for (const id of ids) {
    const source = readPng(join(sourceDir, `${id}.png`));
    if (source.width !== SOURCE_SIZE || source.height !== SOURCE_SIZE) {
      throw new Error(`${id}.png doit mesurer ${SOURCE_SIZE} × ${SOURCE_SIZE}`);
    }
    for (const density of DENSITIES) {
      const suffix = density === 1 ? '' : `@${density}x`;
      const factor = (Number(size) / SOURCE_SIZE) * density;
      writePng(join(outDir, folder, `${id}${suffix}.png`), scale(source, factor));
    }
  }
}

const identifier = (id, folder) => `${id.replace(/-/g, '_')}${folder ? `_${folder}` : ''}`;
const imports = [];
const maps = [];
for (const [size, folder] of Object.entries(DISPLAY_SIZES)) {
  const entries = ids.map((id) => {
    const path = `../../../assets/creatures/${folder ? `${folder}/` : ''}${id}.png`;
    imports.push(`import ${identifier(id, folder)} from '${path}';`);
    const key = /^[a-z_][a-z0-9_]*$/.test(id) ? id : `'${id}'`;
    return `    ${key}: ${identifier(id, folder)},`;
  });
  maps.push(`  ${size}: {\n${entries.join('\n')}\n  },`);
}

writeFileSync(
  registryFile,
  [
    '// Généré par `pnpm --filter @runmon/mobile sprites` (scripts/export-sprites.mjs) : ne pas modifier.',
    "import type { ImageSourcePropType } from 'react-native';",
    ...imports,
    '',
    '/** Sprites par taille d’affichage (dp), puis par identifiant d’espèce. */',
    'export const GENERATED_CREATURE_SPRITES: Readonly<',
    '  Record<64 | 128 | 192, Readonly<Record<string, ImageSourcePropType>>>',
    '> = {',
    ...maps,
    '};',
    '',
  ].join('\n'),
);

console.log(`${ids.length} sprites exportés en ${Object.keys(DISPLAY_SIZES).length} tailles.`);
