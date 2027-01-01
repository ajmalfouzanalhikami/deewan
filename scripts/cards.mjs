#!/usr/bin/env node
/**
 * Cover cards for the posts that have no photograph of their own.
 *
 * Landscape 1200x900, and the same composition cut down to the archive row's
 * 480x360 tile. One theme per series and one of its own for every standalone
 * article; on top of the theme, each card carries the thing its own article is
 * about, drawn as line art: a road, a printing press, a palm, a page, a stair.
 * Nothing living, no borrowed icon, no ornament that is not in the piece.
 *
 *   node scripts/cards.mjs --all --redo <slugs>   # redraw cards already made
 *   node scripts/cards.mjs --list
 */
import { readdir, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

const POSTS = 'src/content/posts';
const FONTS = 'src/assets/fonts';
const OUT = 'public/cards';
const CHROME = process.env.CHROME || 'google-chrome';
const W = 1200, H = 900;

const args = process.argv.slice(2);
const opt = (name, fallback = null) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1] ?? true;
};
const all = args.includes('--all');
const listOnly = args.includes('--list');
const apply = args.includes('--apply');
const redo = String(opt('redo', '')).split(',').map((x) => x.trim()).filter(Boolean);
const phone = args.includes('--phone'); /* the same card without its label, for narrow screens */

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) return { fm: {}, body: text };
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^([A-Za-z]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('"') && v.endsWith('"')) v = JSON.parse(v);
    else if (v.startsWith('[')) { try { v = JSON.parse(v); } catch {} }
    fm[kv[1]] = v;
  }
  return { fm, body: m[2] };
}

const posts = [];
for (const f of await readdir(POSTS)) {
  if (!f.endsWith('.md')) continue;
  const { fm } = frontmatter(await readFile(join(POSTS, f), 'utf8'));
  if (!fm.slug) continue;
  if (fm.cover && String(fm.cover).trim() && !redo.includes(fm.slug)) continue;
  posts.push({
    slug: fm.slug,
    title: (fm.title || '').trim() || 'തലക്കെട്ടില്ലാത്ത കുറിപ്പ്',
    label: Array.isArray(fm.labels) && fm.labels.length ? fm.labels[0] : 'ദീവാൻ',
    labels: Array.isArray(fm.labels) ? fm.labels : [],
  });
}
if (listOnly) { for (const p of posts) console.log(`${p.slug}  ${p.title}`); process.exit(0); }

const targets = redo.length ? posts.filter((p) => redo.includes(p.slug)) : all ? posts : [];
if (!targets.length) { console.error('Nothing selected. Pass --all or --redo <slugs>.'); process.exit(1); }

const files = await readdir(FONTS);
const SERIF = files.find((f) => f.startsWith('noto-serif-malayalam'));
const MANJARI = files.find((f) => f.startsWith('manjari'));
if (!SERIF || !MANJARI) { console.error('fonts not found in', FONTS); process.exit(1); }

const alpha = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

const THEMES = {
  vakkom:    { field: '#17396b', text: '#fdfaf2', accent: '#b58f34', frame: 'double' },
  shia:      { field: '#201d19', text: '#f7f0e1', accent: '#c0a25c', frame: 'single' },
  qayyum:    { field: '#16362c', text: '#f4f1e2', accent: '#a9843c', frame: 'corner' },
  malik:     { field: '#4a1e1c', text: '#f7f0e1', accent: '#a5643a', frame: 'rule' },
  najd:      { field: '#efe1c6', text: '#3b2a1e', accent: '#a8552f', frame: 'najdi', najdi: true },
  indigo:    { field: '#262046', text: '#f7f0e1', accent: '#b58f34', frame: 'corner' },
  umber:     { field: '#3b2a1a', text: '#f7f0e1', accent: '#c0a25c', frame: 'double' },
  olive:     { field: '#2c3320', text: '#f2efdf', accent: '#a9843c', frame: 'single' },
  slate:     { field: '#1e2a34', text: '#f7f0e1', accent: '#b58f34', frame: 'rule' },
  plum:      { field: '#3a1f31', text: '#f7f0e1', accent: '#a5643a', frame: 'corner' },
  teal:      { field: '#123a3a', text: '#f2efdf', accent: '#c0a25c', frame: 'single' },
  paper:     { field: '#f7f0e1', text: '#201d19', accent: '#17396b', frame: 'double', mark: '#201d19' },
  nightblue: { field: '#14243d', text: '#f7f0e1', accent: '#b58f34', frame: 'single' },
  chestnut:  { field: '#43291b', text: '#f7f0e1', accent: '#c0a25c', frame: 'rule' },
  moss:      { field: '#33381f', text: '#f2efdf', accent: '#a9843c', frame: 'double' },
  ash:       { field: '#2a2724', text: '#f7f0e1', accent: '#8f9086', frame: 'corner' },
  deepterra: { field: '#52261a', text: '#f7f0e1', accent: '#b58f34', frame: 'single' },
  plumdark:  { field: '#331a2b', text: '#f7f0e1', accent: '#c0a25c', frame: 'rule' },
  bottle:    { field: '#0f3a33', text: '#eef2e9', accent: '#b58f34', frame: 'corner' },
  clay:      { field: '#5a3226', text: '#f7f0e1', accent: '#c0a25c', frame: 'single' },
};

const THEME_FOR = {
  '2022/02/blog-post_28': 'vakkom', '2022/03/1': 'vakkom', '2022/03/2': 'vakkom',
  '2022/03/3': 'vakkom', '2022/03/4': 'vakkom', '2022/03/5': 'vakkom',
  '2022/03/blog-post': 'vakkom', '2022/03/7': 'vakkom', '2022/03/8': 'vakkom', '2022/03/9': 'vakkom',
  '2025/06/1': 'shia', '2025/06/2': 'shia', '2025/09/3': 'shia',
  '2022/03/blog-post_21': 'qayyum', '2022/03/2_26': 'qayyum', '2025/06/3': 'qayyum',
  '2026/11/blog-post': 'malik', '2026/11/blog-post_09': 'malik',
  '2026/12/blog-post': 'najd',
  '2021/05/blog-post_10': 'indigo', '2021/05/blog-post_11': 'umber', '2021/10/blog-post': 'teal',
  '2021/10/blog-post_12': 'paper', '2021/10/blog-post_13': 'olive', '2021/10/blog-post_72': 'nightblue',
  '2022/01/blog-post': 'clay', '2022/01/blog-post_30': 'plum', '2022/01/blog-post_52': 'slate',
  '2022/01/m': 'bottle', '2022/02/blog-post_6': 'chestnut', '2022/03/blog-post_14': 'moss',
  '2022/03/blog-post_25': 'ash', '2026/10/blog-post_22': 'deepterra', '2026/12/blog-post_23': 'plumdark',
  '2026/12/blog-post_30': 'nightblue',
};

// ---------------------------------------------------------------------------
// The marks. Each is drawn in its own 320x320 box, single weight, no fills,
// nothing living: the thing that article is actually about. They are placed
// off-centre on the landscape plate, so the title has room to run across.
// ---------------------------------------------------------------------------
const M = {
  // the road: dunes on the horizon, a track of dots running to the far ridge
  dunes: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M0 300 L320 300" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>
    <path d="M0 268 C48 236 96 236 146 262 C196 288 244 286 320 246" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M0 240 C54 208 104 210 152 236 C200 262 250 258 320 220" fill="none" stroke="${a}${i}" stroke-width="${1.4*k}"/>
    <path d="M0 212 C60 184 116 188 164 210" fill="none" stroke="${a}${i}" stroke-width="${1.1*k}"/>
    <path d="M188 214 C232 196 276 196 320 206" fill="none" stroke="${a}${i}" stroke-width="${1.1*k}"/>
    <circle cx="244" cy="140" r="${26}" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M40 296 C74 288 96 276 120 262 C142 250 160 240 176 230" fill="none" stroke="${a}${i}" stroke-width="${1.6*k}" stroke-dasharray="${3*k} ${8*k}"/>
    <circle cx="40" cy="296" r="${3*k}" fill="${a}"/><circle cx="120" cy="262" r="${3*k}" fill="${a}"/><circle cx="176" cy="230" r="${3*k}" fill="${a}"/>
    <path d="M60 300 L60 286 M100 300 L100 288 M140 300 L140 290 M180 300 L180 290 M220 300 L220 288" fill="none" stroke="${a}${i}" stroke-width="${0.9*k}" opacity=".7"/>`,
  // a route: one road with waypoints, the last one marked
  route: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M28 300 C86 300 92 214 152 214 C212 214 206 122 274 122" fill="none" stroke="${a}${o}" stroke-width="${2*k}" stroke-dasharray="${9*k} ${7*k}"/>
    <circle cx="28" cy="300" r="${7*k}" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <circle cx="152" cy="214" r="${7*k}" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M274 100 L274 144 M274 122 L302 122" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M18 320 L310 320" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the date palm: trunk, fronds, a cluster of dates
  palm: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M144 306 C146 246 148 198 151 158 L167 158 C170 198 172 246 174 306 Z" fill="${a}" fill-opacity="0.92"/>
    <path d="M160 160 Q96 150 42 210" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M160 160 Q104 126 46 144" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M160 160 Q120 94 86 72" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M160 160 Q152 96 170 44" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M160 160 Q200 94 234 72" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M160 160 Q216 126 274 144" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M160 160 Q224 150 278 210" fill="none" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linecap="round"/>
    <path d="M166 168 Q178 178 184 190" fill="none" stroke="${a}${i}" stroke-width="${1.3*k}"/>
    <circle cx="176" cy="200" r="${6.8*k}" fill="${a}"/><circle cx="190" cy="206" r="${6.8*k}" fill="${a}"/>
    <circle cx="178" cy="216" r="${6.8*k}" fill="${a}"/><circle cx="192" cy="222" r="${6.8*k}" fill="${a}"/>
    <path d="M120 312 L216 312" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the press: frame, platen, and a case of type with two letters standing in it
  press: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M40 310 L40 96 L96 96 M280 310 L280 96 L224 96" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M40 150 L280 150" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M132 96 L188 96 L188 56 L132 56 Z" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M160 56 L160 20" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M96 190 L224 190 L224 300 L96 300 Z" fill="none" stroke="${a}${i}" stroke-width="${1.4*k}"/>
    <path d="M96 226 L224 226 M96 262 L224 262 M138 190 L138 300 M182 190 L182 300" fill="none" stroke="${a}${i}" stroke-width="${0.9*k}"/>
    <text x="117" y="216" font-size="${26}" fill="${a}" text-anchor="middle" font-family="Serif">അ</text>
    <text x="203" y="216" font-size="${26}" fill="${a}" text-anchor="middle" font-family="Serif">ബ</text>`,
  // the writing: a reed pen over the line it has just written
  quill: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M256 34 C214 74 176 132 150 196 C140 220 134 240 132 258" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M256 34 C230 96 200 158 170 214" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>
    <path d="M132 258 L120 296" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M40 300 C96 288 156 296 214 300" fill="none" stroke="${a}${o}" stroke-width="${1.8*k}" stroke-linecap="round"/>
    <path d="M52 322 C110 312 168 318 226 322" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the page: a ruled leaf, a margin rule, a seal
  page: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M62 30 L228 30 L258 60 L258 300 L62 300 Z" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M228 30 L228 60 L258 60" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <path d="M92 96 L226 96 M92 126 L226 126 M92 156 L226 156 M92 186 L200 186 M92 216 L226 216 M92 246 L176 246" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <path d="M78 84 L78 262" fill="none" stroke="${a}${o}" stroke-width="${1.6*k}"/>
    <circle cx="222" cy="272" r="${16*k}" fill="none" stroke="${a}${o}" stroke-width="${1.6*k}"/>
    <circle cx="222" cy="272" r="${5*k}" fill="${a}"/>`,
  // the chain: three links, the isnad of a report
  chain: (a, k = 1, o = 'b3', i = '66') => `
    <ellipse cx="96" cy="170" rx="${34}" ry="${52}" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <ellipse cx="160" cy="170" rx="${34}" ry="${52}" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <ellipse cx="224" cy="170" rx="${34}" ry="${52}" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M40 250 L280 250" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // a chain with one link broken open: silence, a rupture
  chainbroken: (a, k = 1, o = 'b3', i = '66') => `
    <ellipse cx="80" cy="170" rx="${34}" ry="${52}" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M146 122 A34 52 0 0 0 146 218" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M176 122 A34 52 0 0 1 176 218" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M226 128 A34 52 0 0 1 226 212" fill="none" stroke="${a}${i}" stroke-width="${2.4*k}"/>
    <path d="M40 250 L280 250" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the stone: a block with its fissures, for hearts harder than it
  stone: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M58 250 L74 184 L128 146 L196 132 L252 162 L268 224 L246 288 L176 302 L104 292 L70 278 Z" fill="${a}" fill-opacity="0.14" stroke="${a}${o}" stroke-width="${2.8*k}" stroke-linejoin="round"/>
    <path d="M196 132 L166 206 L252 162" fill="none" stroke="${a}${i}" stroke-width="${1.5*k}" stroke-linejoin="round"/>
    <path d="M176 218 L196 250 L172 268 L186 288" fill="none" stroke="${a}${o}" stroke-width="${2*k}" stroke-linejoin="round"/>
    <path d="M46 316 L272 316" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // water: the drop and the rings it leaves
  drop: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M160 48 C214 132 244 178 244 214 A84 84 0 1 1 76 214 C76 178 106 132 160 48 Z" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M160 122 C196 178 216 206 216 214 A56 56 0 1 1 104 214 C104 206 124 178 160 122 Z" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <path d="M40 288 A120 34 0 0 0 280 288" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>`,
  // the minaret and the call going out over the roofs
  minaret: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M118 310 L118 120 L142 96 L166 120 L166 310" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M104 158 L180 158 M108 196 L176 196" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M118 250 L166 250" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>
    <path d="M196 130 A56 56 0 0 1 196 210 M222 106 A88 88 0 0 1 222 234" fill="none" stroke="${a}${i}" stroke-width="${1.4*k}"/>
    <path d="M60 310 L280 310" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the stair: a courtroom reached up a flight of steps
  stair: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M48 290 L48 244 L104 244 L104 198 L160 198 L160 152 L216 152 L216 106 L272 106" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}" stroke-linejoin="miter"/>
    <path d="M36 290 L284 290" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the stele: a life, cut in stone
  stele: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M118 290 L118 128 A42 42 0 0 1 202 128 L202 290" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M96 290 L224 290" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M80 312 L240 312" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>
    <path d="M160 152 L160 232 M136 176 L184 176" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>`,
  // the arch, for a subject with no object to draw
  arch: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M60 300 L60 150 A100 100 0 0 1 260 150 L260 300" fill="none" stroke="${a}${o}" stroke-width="${2.4*k}"/>
    <path d="M96 300 L96 154 A64 64 0 0 1 224 154 L224 300" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <circle cx="160" cy="120" r="${4*k}" fill="${a}"/>`,
  // the book, open at its spine
  book: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M160 122 C128 96 78 86 34 90 L34 268 C78 260 128 268 160 290 Z" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M160 122 C192 96 242 86 286 90 L286 268 C242 260 192 268 160 290 Z" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M160 122 L160 290" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <path d="M58 130 L138 148 M58 162 L138 180 M182 148 L262 130 M182 180 L262 162" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the compass, for a journey
  compass: (a, k = 1, o = 'b3', i = '66') => `
    <circle cx="160" cy="176" r="${112}" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <circle cx="160" cy="176" r="${86}" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>
    <path d="M160 64 L190 176 L160 288 L130 176 Z" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <circle cx="160" cy="176" r="${5*k}" fill="${a}"/>
    <path d="M160 40 L160 24 M160 312 L160 328 M24 176 L40 176 M280 176 L296 176" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>`,
  // the scales: a case judged
  scales: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M160 56 L160 268 M96 268 L224 268" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M60 96 L260 96" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M60 96 L28 168 M60 96 L92 168 M28 168 A32 20 0 0 0 92 168" fill="none" stroke="${a}${i}" stroke-width="${1.4*k}"/>
    <path d="M260 96 L228 168 M260 96 L292 168 M228 168 A32 20 0 0 0 292 168" fill="none" stroke="${a}${i}" stroke-width="${1.4*k}"/>
    <circle cx="160" cy="56" r="${6*k}" fill="${a}"/>`,
  // a colonnade: the institutions he raised, or the market's arcades
  colonnade: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M24 290 L296 290" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M40 290 L40 150 A40 40 0 0 1 120 150 L120 290" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M120 290 L120 150 A40 40 0 0 1 200 150 L200 290" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M200 290 L200 150 A40 40 0 0 1 280 150 L280 290" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <path d="M32 132 L288 132" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <path d="M32 118 L288 118" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // a constellation of links between pages
  constellation: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M62 236 L142 120 L226 190 L286 92 M62 236 L226 190 M142 120 L286 92 M142 120 L226 190" fill="none" stroke="${a}${i}" stroke-width="${1.1*k}"/>
    <circle cx="62" cy="236" r="${9*k}" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <circle cx="142" cy="120" r="${9*k}" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <circle cx="226" cy="190" r="${9*k}" fill="none" stroke="${a}${o}" stroke-width="${2*k}"/>
    <circle cx="286" cy="92" r="${9*k}" fill="${a}"/>`,
  // a milestone: the year the road changed
  milestone: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M104 300 L104 120 A56 40 0 0 1 216 120 L216 300" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M86 300 L234 300" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M124 160 L196 160 M124 186 L196 186" fill="none" stroke="${a}${i}" stroke-width="${1.2*k}"/>
    <path d="M40 320 L280 320" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>`,
  // the niche of a mihrab
  mihrab: (a, k = 1, o = 'b3', i = '66') => `
    <path d="M50 300 L50 170 A110 110 0 0 1 270 170 L270 300" fill="none" stroke="${a}${o}" stroke-width="${2.2*k}"/>
    <path d="M84 300 L84 176 A76 76 0 0 1 236 176 L236 300" fill="none" stroke="${a}${i}" stroke-width="${1.4*k}"/>
    <path d="M118 300 L118 182 A42 42 0 0 1 202 182 L202 300" fill="none" stroke="${a}${i}" stroke-width="${1*k}"/>
    <path d="M40 300 L280 300" fill="none" stroke="${a}${o}" stroke-width="${1.6*k}"/>`,
};

// A quiet ground behind the mark: the site's own eight-point star, a dot grid,
// or plain hairlines. Chosen per card, never in place of the mark.
const GROUND = {
  star: (a) => `<div style="position:absolute; inset:0; opacity:.07; background-image:url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Cg fill='none' stroke='${encodeURIComponent(a)}' stroke-width='1.2'%3E%3Cpath d='M60 8 L76 44 L112 60 L76 76 L60 112 L44 76 L8 60 L44 44 Z'/%3E%3Ccircle cx='60' cy='60' r='14'/%3E%3C/g%3E%3C/svg%3E&quot;); background-size:110px 110px;"></div>`,
  dots: (a) => `<div style="position:absolute; inset:0; opacity:.16; background-image:radial-gradient(${alpha(a, 0.5)} 1px, transparent 1px); background-size:9px 9px;"></div>`,
  rules: (a) => `<div style="position:absolute; inset:0; opacity:.12; background-image:repeating-linear-gradient(0deg, ${alpha(a, 0.5)} 0 1px, transparent 1px 26px);"></div>`,
  none: () => '',
};

// ---------------------------------------------------------------------------
// What each article is about, read from the piece itself. The mark is the
// thing the piece contains; the ground is the quiet field behind it. `side`
// moves the mark off-centre, left or right, so no two neighbours in the
// archive put their drawing in the same place.
// ---------------------------------------------------------------------------
const PLAN = {
  // Vakkom Moulavi, ten parts: the press is the series' own mark, varied by part
  '2022/02/blog-post_28': { m: 'milestone', g: 'rules', s: 'l' }, // born 1873, the spark
  '2022/03/1':            { m: 'press',     g: 'rules', s: 'l', m2: 'page' }, // the renaissance begins
  '2022/03/2':            { m: 'chainbroken', g: 'dots', s: 'r' }, // chains of superstition
  '2022/03/3':            { m: 'colonnade', g: 'rules', s: 'l', m2: 'constellation' }, // the institutions he raised
  '2022/03/4':            { m: 'book',      g: 'dots',  s: 'r' }, // education, Arabic study
  '2022/03/5':            { m: 'press',     g: 'rules', s: 'r', m2: 'page' }, // journalism and politics
  '2022/03/blog-post':    { m: 'arch',      g: 'star',  s: 'l' }, // in Islam's defence line
  '2022/03/7':            { m: 'quill',     g: 'rules', s: 'r', m2: 'page' }, // his writing
  '2022/03/8':            { m: 'constellation', g: 'dots', s: 'l', m2: 'book' }, // his students
  '2022/03/9':            { m: 'stele',     g: 'star',  s: 'r' }, // the closing part
  // Shi'ism history, three parts: the stair
  '2025/06/1': { m: 'stair', g: 'rules', s: 'l' },
  '2025/06/2': { m: 'stair', g: 'dots',  s: 'r' },
  '2025/09/3': { m: 'stair', g: 'star',  s: 'l' },
  // Abdul Qayyum Rahmani, three parts
  '2022/03/blog-post_21': { m: 'page',  g: 'rules', s: 'r', m2: 'chain' }, // the hostel reading of Sunan Abi Dawud
  '2022/03/2_26':         { m: 'route', g: 'dots',  s: 'l', m2: 'book' }, // the village with no school, the road out
  '2025/06/3':            { m: 'milestone', g: 'star', s: 'r', m2: 'constellation' }, // the freedom struggle
  // the Imam Malik-era pair
  '2026/11/blog-post':    { m: 'scales', g: 'dots', s: 'l', m2: 'page' }, // the qadi's story
  '2026/11/blog-post_09': { m: 'stair',  g: 'rules', s: 'r', m2: 'scales' }, // the courtroom on the staircase
  // the Najd travelogue
  '2026/12/blog-post':    { m: 'dunes',  g: 'none', s: 'l', m2: 'palm' }, // the road to Buraydah
  // standalone
  '2021/05/blog-post_10': { m: 'book',  g: 'dots',  s: 'l', m2: 'chain' }, // the Shamail, and Imam Tirmidhi
  '2021/05/blog-post_11': { m: 'quill', g: 'rules', s: 'r', m2: 'page' }, // K M Maulavi, the translation asked of him
  '2021/10/blog-post':    { m: 'drop',  g: 'dots',  s: 'l' }, // the Friday ghusl
  '2021/10/blog-post_12': { m: 'stele', g: 'rules', s: 'r', m2: 'page' }, // Bakr ibn Abdullah, a life
  '2021/10/blog-post_13': { m: 'mihrab', g: 'star', s: 'l', m2: 'book' }, // prostration in recitation
  '2021/10/blog-post_72': { m: 'arch',  g: 'dots',  s: 'r' }, // a saying on blessings
  '2022/01/blog-post':    { m: 'page',  g: 'star',  s: 'l', m2: 'quill' }, // the Arabic fragment
  '2022/01/blog-post_30': { m: 'palm',  g: 'dots',  s: 'r' }, // the date palm in paradise
  '2022/01/blog-post_52': { m: 'stone', g: 'rules', s: 'l' }, // hearts harder than stone
  '2022/01/m':            { m: 'page',  g: 'none',  s: 'r', m2: 'quill' }, // a fragment, nothing concrete
  '2022/02/blog-post_6':  { m: 'minaret', g: 'dots', s: 'l', m2: 'book' }, // the adhan while reciting
  '2022/03/blog-post_14': { m: 'constellation', g: 'star', s: 'r', m2: 'page' }, // the links page
  '2022/03/blog-post_25': { m: 'page',  g: 'rules', s: 'l', m2: 'quill' }, // Mappila proverbs
  '2026/10/blog-post_22': { m: 'stele', g: 'dots',  s: 'r', m2: 'page' }, // the son of Mabrouka Khafaji
  '2026/12/blog-post_23': { m: 'chainbroken', g: 'star', s: 'l' }, // the silence broken
  '2026/12/blog-post_30': { m: 'route', g: 'rules', s: 'l', label: 'യുദ്ധഭൂമി · 1258–1260' }, // the Mongol road to Ain Jalut
};

const planFor = (slug) => PLAN[slug] || { m: 'arch', g: 'none', s: 'l' };

function frameMarkup(kind, accent) {
  const line = (inset, a) => `<div style="position:absolute; inset:${inset}px; border:1px solid ${alpha(accent, a)};"></div>`;
  if (kind === 'double') return line(38, 0.5) + line(52, 0.24);
  if (kind === 'corner') {
    const arm = 78, w = 1.4, c = alpha(accent, 0.6), i = 38;
    return [
      `top:${i}px; left:${i}px; width:${arm}px; height:${w}px`,
      `top:${i}px; left:${i}px; width:${w}px; height:${arm}px`,
      `top:${i}px; right:${i}px; width:${arm}px; height:${w}px`,
      `top:${i}px; right:${i}px; width:${w}px; height:${arm}px`,
      `bottom:${i}px; left:${i}px; width:${arm}px; height:${w}px`,
      `bottom:${i}px; left:${i}px; width:${w}px; height:${arm}px`,
      `bottom:${i}px; right:${i}px; width:${arm}px; height:${w}px`,
      `bottom:${i}px; right:${i}px; width:${w}px; height:${arm}px`,
    ].map((s) => `<div style="position:absolute; ${s}; background:${c};"></div>`).join('');
  }
  if (kind === 'najdi') return line(30, 0.12);
  if (kind === 'rule') {
    return `<div style="position:absolute; left:38px; right:38px; top:38px; height:1px; background:${alpha(accent, 0.5)};"></div>` +
           `<div style="position:absolute; left:38px; right:38px; bottom:38px; height:1px; background:${alpha(accent, 0.5)};"></div>`;
  }
  return line(38, 0.5);
}

const head = () => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family:'Serif'; src:url('file://${process.cwd()}/${FONTS}/${SERIF}') format('woff2'); }
@font-face { font-family:'UI'; src:url('file://${process.cwd()}/${FONTS}/${MANJARI}') format('woff2'); }
* { margin:0; padding:0; box-sizing:border-box; }
body { width:${W}px; height:${H}px; }
.card { position:relative; width:${W}px; height:${H}px; overflow:hidden; font-family:'Serif'; }
.t { position:absolute; font-weight:600; font-family:'UI'; }
.ui { position:absolute; font-family:'UI'; }
</style>
<script>
addEventListener('load', () => {
  document.fonts.ready.then(() => {
    for (const el of document.querySelectorAll('[data-fit]')) {
      const band = Number(el.dataset.band || 300);
      const limit = Number(el.dataset.limit || el.parentElement.clientWidth);
      let size = Number(el.dataset.max || 58);
      while (size > 30 && el.getBoundingClientRect().height > band) {
        size -= 1;
        el.style.fontSize = size + 'px';
      }
      // A title that would reach the rule is set tighter, then smaller, down
      // to data-min: never broken, never over the rule.
      const room = limit - 20;
      if (el.scrollWidth > room) {
        let ls = 0;
        while (el.scrollWidth > room && ls > -0.0201) {
          ls -= 0.005;
          el.style.letterSpacing = ls.toFixed(3) + 'em';
        }
        let s2 = parseFloat(getComputedStyle(el).fontSize);
        const min = Number(el.dataset.min || 50);
        while (el.scrollWidth > room && s2 > min) {
          s2 -= 1;
          el.style.fontSize = s2 + 'px';
        }
      }
    }
    document.documentElement.setAttribute('data-fitted', '1');
  });
});
</script></head><body>`;

const NAJDI = { paper: '#efe1c6', copper: '#a8552f', brown: '#7a3b22', ink: '#3b2a1e',
  soft: '#5a4433', gold: '#ebc98a', goldEdge: '#d8b476', brass: '#c08a3e' };

function najdiCard({ title, label, plan }) {
  const N = NAJDI;
  const corner = (t) => `<svg width="34" height="34" viewBox="0 0 40 40" style="fill:${N.copper};opacity:.42;position:absolute;${t}"><path d="M0 0 h40 v6 h-34 v34 h-6 Z M8 12 h26 v5 h-21 v21 h-5 Z"/></svg>`;
  const second = plan.m2 ? `<svg viewBox="0 0 320 320" style="position:absolute; left:104px; top:584px; width:206px; height:206px; opacity:.95;">
    ${M[plan.m2](N.copper, 1.35, 'e6', 'a0')}
  </svg>` : '';
  return `
<div class="card" style="background:${N.paper}; color:${N.ink};">
  ${GROUND.dots(N.brown)}
  <div style="position:absolute; left:0; top:0; bottom:0; width:12px; background:repeating-linear-gradient(180deg, ${N.copper} 0 12px, ${N.paper} 12px 17px, ${N.brass} 17px 29px, ${N.paper} 29px 34px, ${N.brown} 34px 41px, ${N.paper} 41px 46px);"></div>
  <div style="position:absolute; right:0; top:0; bottom:0; width:12px; background:repeating-linear-gradient(180deg, ${N.copper} 0 12px, ${N.paper} 12px 17px, ${N.brass} 17px 29px, ${N.paper} 29px 34px, ${N.brown} 34px 41px, ${N.paper} 41px 46px);"></div>
  <div style="position:absolute; left:0; right:0; top:0; height:14px; background:repeating-linear-gradient(90deg, ${N.copper} 0 8px, ${N.paper} 8px 11px, ${N.brass} 11px 19px, ${N.paper} 19px 22px, ${N.brown} 22px 30px, ${N.paper} 30px 33px);"></div>
  <div style="position:absolute; left:0; right:0; bottom:0; height:12px; background:repeating-linear-gradient(90deg, ${N.copper} 0 7px, ${N.paper} 7px 10px, ${N.brass} 10px 17px, ${N.paper} 17px 20px, ${N.brown} 20px 26px, ${N.paper} 26px 29px); opacity:.85;"></div>
  ${frameMarkup('najdi', N.copper)}
  ${corner('left:34px; top:34px')}${corner('right:34px; top:34px')}
  ${corner('left:34px; bottom:34px')}${corner('right:34px; bottom:34px')}
  <div class="ui" style="left:76px; top:104px; font-size:20px; letter-spacing:.44em; color:${N.soft};">DEEWAN</div>
  <svg viewBox="0 0 320 320" style="position:absolute; left:70px; top:150px; width:404px; height:404px;">
    ${M[plan.m](N.copper, 1.3, 'ff', 'a6')}
  </svg>
  ${second}
  <div style="position:absolute; left:520px; right:76px; top:120px; bottom:150px; display:flex; flex-direction:column; justify-content:center;">
    ${label ? `<div class="ui" style="position:static; font-size:22px; letter-spacing:.02em; color:${N.soft}; margin-bottom:18px;">${label}</div>` : ''}
    <div class="t" data-fit="1" data-band="260" data-max="52" data-limit="634" style="position:static; font-size:52px; line-height:1.5; color:${N.brown};">
      <span style="background:${N.gold}; box-decoration-break:clone; -webkit-box-decoration-break:clone; padding:1px 18px; border-radius:5px; box-shadow:0 2px 0 ${N.goldEdge} inset;">${titleHtml(title)}</span>
    </div>
  </div>
  <div class="ui" style="left:520px; bottom:150px; font-size:20px; color:${N.soft};">അജ്മൽ ഫൗസാൻ അൽഹികമി</div>
  <div class="ui" style="left:520px; bottom:112px; font-size:17px; letter-spacing:.18em; color:${alpha(N.brown, 0.55)};">ദീവാൻ</div>
</div>`;
}

// A bracketed run inside a title - "(റഹി)" - must not break across lines.
const titleHtml = (t) => String(t).replace(/\s+\)/g, ')').replace(/\(([^()]*)\)/g, '<span style="white-space:nowrap">($1)</span>');

function card({ title, label, theme, plan }) {
  const left = plan.s === 'l';
  const markX = left ? 96 : 724;
  const colL = left ? 'left:96px;' : 'left:724px;';
  const textL = left ? 'left:556px; right:96px;' : 'left:96px; right:640px;';
  const ruleX = left ? 'left:520px;' : 'right:520px;';
  const second = plan.m2 ? `<svg viewBox="0 0 320 320" style="position:absolute; ${colL} top:556px; width:200px; height:200px; opacity:.95;">
    ${M[plan.m2](theme.mark || theme.accent, 1.35, 'e0', '9c')}
  </svg>` : '';
  return `
<div class="card" style="background:${theme.field}; color:${theme.text};">
  ${GROUND[plan.g](theme.accent)}
  ${frameMarkup(theme.frame, theme.accent)}
  <div style="position:absolute; ${ruleX} top:150px; bottom:150px; width:1px; background:${alpha(theme.accent, 0.32)};"></div>
  <svg viewBox="0 0 320 320" style="position:absolute; ${colL} top:${plan.m2 ? 132 : 236}px; width:${plan.m2 ? 356 : 404}px; height:${plan.m2 ? 356 : 404}px;">
    ${M[plan.m](theme.mark || theme.accent, 1.15, 'ff', 'a8')}
  </svg>
  ${second}
  <div class="ui" style="${left ? 'left:556px;' : 'left:96px;'} top:120px; font-size:20px; letter-spacing:.44em; color:${alpha(theme.text, 0.5)};">DEEWAN</div>
  <div style="position:absolute; ${textL} top:150px; bottom:170px; display:flex; flex-direction:column; justify-content:center;">
    ${label ? `<div class="ui" style="position:static; font-size:22px; letter-spacing:.04em; color:${alpha(theme.text, 0.72)}; margin-bottom:16px;">${label}</div>` : ''}
    <div class="t" data-fit="1" data-band="340" data-max="60" data-limit="${left ? 598 : 584}" style="position:static; font-size:58px; line-height:1.46; color:${theme.text};">${titleHtml(title)}</div>
  </div>
  <div class="ui" style="${left ? 'left:556px;' : 'left:96px;'} bottom:150px; font-size:21px; letter-spacing:.02em; color:${alpha(theme.text, 0.85)};">അജ്മൽ ഫൗസാൻ അൽഹികമി</div>
  <div class="ui" style="${left ? 'left:556px;' : 'left:96px;'} bottom:110px; font-size:17px; letter-spacing:.18em; color:${alpha(theme.text, 0.45)};">ദീവാൻ</div>
</div>`;
}

// The archive row's own cut, drawn at 480x360 rather than shrunk from the
// plate: the same mark, heavier, larger, and the plate's own ground behind it.
function tile({ theme, plan }) {
  const mark = M[plan.m];
  const left = plan.s === 'l';
  const stripes = theme.najdi
    ? `<div style="position:absolute; left:0; top:0; bottom:0; width:9px; background:repeating-linear-gradient(180deg, #a8552f 0 11px, #efe1c6 11px 16px, #c08a3e 16px 27px, #efe1c6 27px 32px, #7a3b22 32px 39px, #efe1c6 39px 44px);"></div>
       <div style="position:absolute; right:0; top:0; bottom:0; width:9px; background:repeating-linear-gradient(180deg, #a8552f 0 11px, #efe1c6 11px 16px, #c08a3e 16px 27px, #efe1c6 27px 32px, #7a3b22 32px 39px, #efe1c6 39px 44px);"></div>
       <div style="position:absolute; left:0; right:0; top:0; height:11px; background:repeating-linear-gradient(90deg, #a8552f 0 7px, #efe1c6 7px 10px, #c08a3e 10px 17px, #efe1c6 17px 20px, #7a3b22 20px 27px, #efe1c6 27px 30px);"></div>`
    : '';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
* { margin:0; padding:0; box-sizing:border-box; }
body { width:480px; height:360px; background:${theme.field}; }
</style></head><body>
${stripes}
${GROUND[plan.g](theme.accent)}
<div style="position:absolute; inset:12px; border:1px solid ${alpha(theme.accent, theme.najdi ? 0.35 : 0.5)};"></div>
<svg viewBox="0 0 320 320" style="position:absolute; ${left ? 'left:44px;' : 'right:44px;'} top:26px; width:296px; height:296px;">
  ${mark(theme.mark || theme.accent, 2.0, 'ff', 'ff')}
</svg>
</body></html>`;
}

await mkdir(join(OUT, 'thumbs'), { recursive: true });
const tmpCard = '/tmp/deewan-card.html';
const tmpTile = '/tmp/deewan-tile.html';

for (const post of targets) {
  const theme = THEMES[THEME_FOR[post.slug]] || THEMES.vakkom;
  const plan = planFor(post.slug);
  const label = phone ? '' : plan.label || post.label;
  const html = head() + (theme.najdi ? najdiCard({ ...post, plan, label }) : card({ ...post, theme, plan, label })) + '</body></html>';
  await writeFile(tmpCard, html, 'utf8');
  const file = join(OUT, post.slug.replace(/\//g, '-') + (phone ? '-phone' : '') + '.png');
  await run(CHROME, ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--allow-file-access-from-files', `--window-size=${W},${H}`,
    `--screenshot=${file}`, '--virtual-time-budget=4000', `file://${tmpCard}`]);
  if (phone) { console.log(`phone ${file}`); continue; }
  await writeFile(tmpTile, tile({ theme, plan }), 'utf8');
  const thumb = join(OUT, 'thumbs', post.slug.replace(/\//g, '-') + '.png');
  await run(CHROME, ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--allow-file-access-from-files', '--window-size=480,360',
    `--screenshot=${thumb}`, '--virtual-time-budget=2000', `file://${tmpTile}`]);
  if (apply) {
    const md = join(POSTS, post.slug.replace(/\//g, '-') + '.md');
    const text = await readFile(md, 'utf8');
    const next = text.replace(/^cover: .*$/m, `cover: "/deewan/cards/${post.slug.replace(/\//g, '-')}.png"`);
    if (next !== text) await writeFile(md, next, 'utf8');
  }
  console.log(`card  ${file}  [${plan.m}/${plan.g}/${plan.s}] ${THEME_FOR[post.slug] || 'vakkom'}`);
}
await rm(tmpCard, { force: true });
await rm(tmpTile, { force: true });
console.log(`${targets.length} card(s), landscape ${W}x${H}`);
