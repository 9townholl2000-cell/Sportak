// Генерирует единые по стилю SVG-иллюстрации товаров в frontend/public/img/p
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '../frontend/public/img/p');
mkdirSync(out, { recursive: true });

const INK = '#1B1E24';
const GREY = '#8A919C';
const C = { orange: '#FF5A1F', blue: '#2F6BFF', green: '#16A36F', violet: '#7357FF', amber: '#F5A524', red: '#E5484D', teal: '#0E9AA7' };

const shapes = {
  dumbbell: (a) => `
    <rect x="110" y="190" width="180" height="20" rx="6" fill="${GREY}"/>
    <rect x="82" y="130" width="34" height="140" rx="10" fill="${INK}"/>
    <rect x="58" y="150" width="28" height="100" rx="8" fill="${a}"/>
    <rect x="284" y="130" width="34" height="140" rx="10" fill="${INK}"/>
    <rect x="314" y="150" width="28" height="100" rx="8" fill="${a}"/>`,
  hex: (a) => `
    <rect x="120" y="188" width="160" height="24" rx="8" fill="${GREY}"/>
    <polygon points="60,200 80,145 125,145 145,200 125,255 80,255" fill="${INK}"/>
    <polygon points="255,200 275,145 320,145 340,200 320,255 275,255" fill="${INK}"/>
    <rect x="160" y="186" width="80" height="28" rx="10" fill="${a}"/>`,
  adjustable: (a) => `
    <rect x="70" y="140" width="260" height="140" rx="26" fill="#E6E8EC"/>
    ${[0,1,2,3].map(i=>`<rect x="${84+i*16}" y="${150-i*2}" width="12" height="${120+i*4}" rx="5" fill="${i%2?INK:a}"/>`).join('')}
    ${[0,1,2,3].map(i=>`<rect x="${304-i*16}" y="${150-i*2}" width="12" height="${120+i*4}" rx="5" fill="${i%2?INK:a}"/>`).join('')}
    <rect x="150" y="196" width="100" height="28" rx="10" fill="${INK}"/>
    <rect x="182" y="198" width="36" height="24" rx="6" fill="${a}"/>`,
  neo: (a) => `
    <g transform="rotate(-20 200 200)">
      <rect x="120" y="150" width="160" height="22" rx="10" fill="${a}" opacity=".85"/>
      <rect x="92" y="128" width="40" height="66" rx="16" fill="${a}"/><rect x="268" y="128" width="40" height="66" rx="16" fill="${a}"/>
    </g>
    <g transform="rotate(-20 200 260)">
      <rect x="120" y="230" width="160" height="22" rx="10" fill="${a}" opacity=".85"/>
      <rect x="92" y="208" width="40" height="66" rx="16" fill="${INK}"/><rect x="268" y="208" width="40" height="66" rx="16" fill="${INK}"/>
    </g>`,
  kettlebell: (a) => `
    <path d="M150 160 C150 95 250 95 250 160" stroke="${INK}" stroke-width="26" fill="none" stroke-linecap="round"/>
    <circle cx="200" cy="235" r="92" fill="${INK}"/>
    <rect x="130" y="300" width="140" height="22" rx="8" fill="${INK}"/>
    <rect x="168" y="215" width="64" height="40" rx="10" fill="${a}"/>`,
  barbell: (a) => `
    <rect x="30" y="192" width="340" height="16" rx="6" fill="${GREY}"/>
    <rect x="70" y="120" width="26" height="160" rx="6" fill="${INK}"/><rect x="98" y="140" width="18" height="120" rx="5" fill="${a}"/>
    <rect x="304" y="120" width="26" height="160" rx="6" fill="${INK}"/><rect x="284" y="140" width="18" height="120" rx="5" fill="${a}"/>
    <rect x="150" y="188" width="100" height="24" rx="4" fill="${INK}" opacity=".25"/>`,
  plates: (a) => `
    <circle cx="170" cy="200" r="110" fill="${INK}"/><circle cx="170" cy="200" r="70" fill="#2A2E36"/><circle cx="170" cy="200" r="20" fill="#E6E8EC"/>
    <circle cx="275" cy="235" r="70" fill="${a}"/><circle cx="275" cy="235" r="42" fill="#fff" opacity=".25"/><circle cx="275" cy="235" r="14" fill="#E6E8EC"/>`,
  ez: (a) => `
    <path d="M40 200 L120 200 L150 180 L175 220 L200 180 L225 220 L250 180 L280 200 L360 200" stroke="${GREY}" stroke-width="14" fill="none" stroke-linejoin="round"/>
    <rect x="70" y="160" width="22" height="80" rx="6" fill="${a}"/><rect x="308" y="160" width="22" height="80" rx="6" fill="${a}"/>
    <rect x="50" y="170" width="18" height="60" rx="5" fill="${INK}"/><rect x="332" y="170" width="18" height="60" rx="5" fill="${INK}"/>`,
  rope: (a) => `
    <path d="M120 110 C 40 260, 140 360, 200 330 C 260 300, 360 260, 280 110" stroke="${INK}" stroke-width="7" fill="none"/>
    <rect x="104" y="60" width="32" height="80" rx="14" fill="${a}" transform="rotate(-10 120 100)"/>
    <rect x="264" y="60" width="32" height="80" rx="14" fill="${a}" transform="rotate(10 280 100)"/>`,
  smartrope: (a) => `
    <path d="M120 120 C 40 260, 140 360, 200 330 C 260 300, 360 260, 280 120" stroke="${INK}" stroke-width="7" fill="none" stroke-dasharray="1 0"/>
    <rect x="98" y="60" width="44" height="96" rx="16" fill="${INK}" transform="rotate(-10 120 100)"/>
    <rect x="108" y="78" width="24" height="26" rx="4" fill="${a}" transform="rotate(-10 120 100)"/>
    <rect x="258" y="60" width="44" height="96" rx="16" fill="${INK}" transform="rotate(10 280 100)"/>`,
  treadmill: (a) => `
    <path d="M60 300 L330 280" stroke="${INK}" stroke-width="30" stroke-linecap="round"/>
    <path d="M70 300 L320 282" stroke="${a}" stroke-width="8" stroke-linecap="round"/>
    <path d="M300 285 L270 120" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <rect x="215" y="95" width="90" height="46" rx="10" fill="${INK}"/><rect x="226" y="105" width="44" height="24" rx="4" fill="${a}"/>
    <path d="M265 140 L210 150" stroke="${GREY}" stroke-width="10" stroke-linecap="round"/>`,
  walkpad: (a) => `
    <rect x="50" y="220" width="300" height="60" rx="26" fill="${INK}"/>
    <rect x="72" y="232" width="256" height="36" rx="16" fill="#2A2E36"/>
    <rect x="80" y="246" width="240" height="8" rx="4" fill="${a}"/>
    <circle cx="320" cy="200" r="16" fill="${a}"/>`,
  bike: (a) => `
    <path d="M90 310 L310 310" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <path d="M140 310 L180 170 L260 170 L250 310" stroke="${INK}" stroke-width="16" fill="none" stroke-linejoin="round"/>
    <circle cx="250" cy="250" r="50" fill="${a}"/><circle cx="250" cy="250" r="18" fill="${INK}"/>
    <path d="M160 140 L215 140" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <path d="M260 170 L285 110 L320 110" stroke="${GREY}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
  elliptical: (a) => `
    <path d="M70 310 L330 310" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <ellipse cx="200" cy="270" rx="90" ry="34" fill="none" stroke="${a}" stroke-width="12"/>
    <path d="M290 310 L280 100" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <path d="M150 90 L230 260 M250 90 L170 260" stroke="${GREY}" stroke-width="12" stroke-linecap="round"/>
    <rect x="250" y="80" width="66" height="36" rx="8" fill="${INK}"/>`,
  rower: (a) => `
    <path d="M40 290 L360 290" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>
    <circle cx="300" cy="240" r="52" fill="${INK}"/><circle cx="300" cy="240" r="30" fill="${a}"/>
    <rect x="120" y="262" width="70" height="20" rx="8" fill="${a}"/>
    <path d="M300 240 L200 200" stroke="${GREY}" stroke-width="6"/><rect x="170" y="190" width="40" height="16" rx="6" fill="${INK}"/>`,
  bench: (a) => `
    <rect x="70" y="210" width="180" height="34" rx="12" fill="${INK}"/>
    <rect x="230" y="110" width="40" height="150" rx="14" fill="${INK}" transform="rotate(30 250 185)"/>
    <rect x="80" y="218" width="160" height="8" rx="4" fill="${a}"/>
    <path d="M100 244 L90 310 M220 244 L240 310" stroke="${GREY}" stroke-width="14" stroke-linecap="round"/>
    <path d="M70 310 L270 310" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>`,
  rack: (a) => `
    <path d="M110 330 L110 70 M290 330 L290 70 M110 80 L290 80 M80 330 L320 330" stroke="${INK}" stroke-width="18" stroke-linecap="round"/>
    <rect x="70" y="186" width="260" height="10" rx="5" fill="${GREY}"/>
    <rect x="58" y="160" width="20" height="62" rx="5" fill="${a}"/><rect x="322" y="160" width="20" height="62" rx="5" fill="${a}"/>`,
  pullup: (a) => `
    <rect x="300" y="80" width="30" height="240" rx="8" fill="${INK}"/>
    <path d="M300 130 L120 130 M300 210 L170 210" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <rect x="80" y="122" width="60" height="16" rx="8" fill="${a}"/><rect x="200" y="122" width="40" height="16" rx="8" fill="${a}"/>`,
  dip: (a) => `
    <path d="M110 320 L130 150 M290 320 L270 150 M80 320 L140 320 M260 320 L320 320" stroke="${INK}" stroke-width="16" stroke-linecap="round"/>
    <path d="M100 150 L170 150 M230 150 L300 150" stroke="${a}" stroke-width="18" stroke-linecap="round"/>`,
  mat: (a) => `
    <rect x="70" y="160" width="230" height="140" rx="10" fill="${a}" transform="skewX(-12)"/>
    <circle cx="300" cy="230" r="70" fill="${a}"/><circle cx="300" cy="230" r="50" fill="#fff" opacity=".2"/><circle cx="300" cy="230" r="28" fill="${a}"/>
    <path d="M300 160 L300 300" stroke="${INK}" stroke-width="5" opacity=".2"/>`,
  ball: (a) => `
    <circle cx="200" cy="210" r="120" fill="${a}"/>
    <path d="M100 160 Q200 230 300 160" stroke="#fff" stroke-width="8" fill="none" opacity=".45"/>
    <path d="M100 260 Q200 190 300 260" stroke="#fff" stroke-width="8" fill="none" opacity=".45"/>
    <ellipse cx="200" cy="338" rx="90" ry="10" fill="${INK}" opacity=".15"/>`,
  bands: (a) => [C.amber, C.green, C.blue, C.red, INK].map((c, i) =>
    `<rect x="${70 + i * 18}" y="${90 + i * 26}" width="230" height="110" rx="55" fill="none" stroke="${i === 2 ? a : c}" stroke-width="16"/>`).join(''),
  roller: (a) => `
    <rect x="80" y="150" width="240" height="110" rx="55" fill="${a}"/>
    ${[0,1,2,3,4,5].map(i=>`<rect x="${120+i*28}" y="160" width="10" height="90" rx="5" fill="${INK}" opacity=".25"/>`).join('')}
    <ellipse cx="300" cy="205" rx="24" ry="55" fill="${INK}"/>`,
  gloves: (a) => `
    <path d="M120 300 L120 190 C120 110 240 100 250 170 L250 300 Z" fill="${a}"/>
    <rect x="115" y="280" width="140" height="50" rx="10" fill="${INK}"/>
    <path d="M118 210 C 70 210 70 280 125 270" fill="${a}" stroke="${INK}" stroke-width="4"/>
    <path d="M150 160 C170 140 210 140 230 160" stroke="#fff" stroke-width="6" fill="none" opacity=".4"/>`,
  bag: (a) => `
    <path d="M200 40 L200 90 M200 50 L150 90 M200 50 L250 90" stroke="${GREY}" stroke-width="6"/>
    <rect x="135" y="90" width="130" height="250" rx="40" fill="${INK}"/>
    <rect x="135" y="150" width="130" height="30" fill="${a}"/><rect x="135" y="260" width="130" height="16" fill="${a}"/>`,
  wraps: (a) => `
    <circle cx="160" cy="210" r="80" fill="${a}"/><circle cx="160" cy="210" r="26" fill="#fff" opacity=".6"/>
    <path d="M200 280 C260 300 300 280 330 230" stroke="${a}" stroke-width="40" fill="none"/>
    <circle cx="280" cy="150" r="50" fill="${INK}"/><circle cx="280" cy="150" r="16" fill="#fff" opacity=".6"/>`,
  bottle: (a) => `
    <rect x="160" y="60" width="80" height="40" rx="12" fill="${INK}"/>
    <rect x="140" y="95" width="120" height="245" rx="36" fill="${a}"/>
    <rect x="140" y="170" width="120" height="70" fill="${INK}" opacity=".85"/>
    <rect x="160" y="120" width="12" height="190" rx="6" fill="#fff" opacity=".35"/>`,
  gymbag: (a) => `
    <path d="M150 160 C150 90 250 90 250 160" stroke="${INK}" stroke-width="14" fill="none"/>
    <rect x="70" y="150" width="260" height="160" rx="50" fill="${INK}"/>
    <rect x="70" y="210" width="260" height="20" fill="${a}"/>
    <rect x="270" y="235" width="44" height="60" rx="12" fill="${a}"/>`,
  tracker: (a) => `
    <rect x="160" y="40" width="80" height="320" rx="40" fill="${INK}"/>
    <rect x="148" y="140" width="104" height="120" rx="30" fill="#2A2E36"/>
    <rect x="164" y="158" width="72" height="84" rx="18" fill="${a}"/>
    <path d="M176 202 L190 202 L198 186 L208 218 L216 202 L226 202" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
};

const products = {
  'dumbbell-set-20': ['dumbbell', C.orange], 'dumbbell-hex-5': ['hex', C.blue], 'dumbbell-adjust-24': ['adjustable', C.orange],
  'dumbbell-neo-2': ['neo', C.violet], 'kettlebell-16': ['kettlebell', C.orange], 'kettlebell-competition-24': ['kettlebell', C.red],
  'barbell-olympic-20': ['barbell', C.blue], 'plates-set-50': ['plates', C.red], 'barbell-ez': ['ez', C.orange],
  'jumprope-speed': ['rope', C.orange], 'jumprope-weighted': ['rope', C.teal], 'jumprope-smart': ['smartrope', C.green],
  'jumprope-kids': ['rope', C.amber], 'treadmill-t500': ['treadmill', C.orange], 'treadmill-walk': ['walkpad', C.green],
  'bike-b300': ['bike', C.blue], 'elliptical-e700': ['elliptical', C.violet], 'rower-r200': ['rower', C.teal],
  'bench-adjust': ['bench', C.orange], 'power-rack': ['rack', C.red], 'pullup-bar': ['pullup', C.orange], 'dip-station': ['dip', C.blue],
  'yoga-mat-pro': ['mat', C.violet], 'fitball-65': ['ball', C.teal], 'bands-set': ['bands', C.orange], 'foam-roller': ['roller', C.blue],
  'boxing-gloves-12': ['gloves', C.red], 'punching-bag-30': ['bag', C.red], 'hand-wraps': ['wraps', C.blue],
  'bottle-steel': ['bottle', C.teal], 'gym-bag': ['gymbag', C.orange], 'fitness-band': ['tracker', C.green],
};

for (const [slug, [type, accent]] of Object.entries(products)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
  <rect width="400" height="400" fill="#F3F4F6"/>
  <circle cx="200" cy="210" r="150" fill="${accent}" opacity=".08"/>
  ${shapes[type](accent)}
</svg>\n`;
  writeFileSync(join(out, `${slug}.svg`), svg.replace(/\n\s+\n/g, '\n'));
}
console.log(`Сгенерировано ${Object.keys(products).length} изображений → ${out}`);
