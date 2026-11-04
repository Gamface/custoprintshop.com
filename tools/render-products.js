#!/usr/bin/env node
/*
 * Renders the Design Lab product shots: a white garment on a transparent
 * background, front and back, for tee / hoodie / crewneck / tote.
 *
 *   node tools/render-products.js            -> writes src/assets/*.png
 *
 * Each image is 1000 x 1120 px and lines up with the Design Lab's
 * 500 x 560 stage, so print areas can be given as percentages.
 * The garment is drawn white with neutral-gray folds and shadows so the
 * page can recolor it with a multiply layer and keep the shading.
 * To use real photography later, drop same-size PNGs over these files.
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.join(__dirname, '..', 'src', 'assets');
const W = 500, H = 560;

/* ---------- shared defs ---------- */
const defs = (bodyPath, opts = {}) => `
<defs>
  <clipPath id="body"><path d="${bodyPath}"/></clipPath>
  <filter id="b2" filterUnits="userSpaceOnUse" x="-50" y="-50" width="600" height="660"><feGaussianBlur stdDeviation="2"/></filter>
  <filter id="b5" filterUnits="userSpaceOnUse" x="-50" y="-50" width="600" height="660"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="b9" filterUnits="userSpaceOnUse" x="-50" y="-50" width="600" height="660"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="b16" filterUnits="userSpaceOnUse" x="-50" y="-50" width="600" height="660"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="b26" filterUnits="userSpaceOnUse" x="-50" y="-50" width="600" height="660"><feGaussianBlur stdDeviation="26"/></filter>
  <filter id="tex" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="${opts.texFreq || 1.6}" numOctaves="2" seed="${opts.seed || 3}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${opts.texAmt || 0.55} -${(opts.texAmt || 0.55) * 0.42}"/>
  </filter>
  <filter id="weave" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="turbulence" baseFrequency="0.9 0.06" numOctaves="1" seed="7" result="a"/>
    <feTurbulence type="turbulence" baseFrequency="0.06 0.9" numOctaves="1" seed="9" result="b"/>
    <feBlend in="a" in2="b" mode="multiply" result="c"/>
    <feColorMatrix in="c" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.5 0.32"/>
  </filter>
  <linearGradient id="sideShade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#000" stop-opacity=".16"/>
    <stop offset=".2" stop-color="#000" stop-opacity=".02"/>
    <stop offset=".5" stop-color="#000" stop-opacity="0"/>
    <stop offset=".8" stop-color="#000" stop-opacity=".03"/>
    <stop offset="1" stop-color="#000" stop-opacity=".2"/>
  </linearGradient>
  <linearGradient id="vShade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff" stop-opacity=".0"/>
    <stop offset=".7" stop-color="#000" stop-opacity=".0"/>
    <stop offset="1" stop-color="#000" stop-opacity=".07"/>
  </linearGradient>
  <radialGradient id="glow" cx=".42" cy=".3" r=".6">
    <stop offset="0" stop-color="#fff" stop-opacity=".9"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="inside" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#a9a9a9"/>
    <stop offset="1" stop-color="#d4d4d4"/>
  </linearGradient>
  <pattern id="rib" width="3.2" height="10" patternUnits="userSpaceOnUse">
    <rect width="3.2" height="10" fill="#000" fill-opacity="0"/>
    <rect width="1.1" height="10" fill="#000" fill-opacity=".09"/>
  </pattern>
  <pattern id="ribH" width="10" height="3.2" patternUnits="userSpaceOnUse">
    <rect width="10" height="1.1" fill="#000" fill-opacity=".09"/>
  </pattern>
</defs>`;

/* soft fold: blurred stroke inside the body clip */
const FOLD_GAIN = 1.7;
const fold = (d, w = 14, o = .14, blur = 'b9', c = '#000') =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-opacity="${c === '#000' ? Math.min(.6, o * FOLD_GAIN) : o}" stroke-width="${w}" stroke-linecap="round" filter="url(#${blur})"/>`;
const hi = (d, w = 20, o = .7, blur = 'b9') => fold(d, w, o, blur, '#fff');
/* seam: dark line with a light line beside it, reads as a stitched edge */
const seam = (d, o = .22) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="1.1" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1" stroke-linecap="round" transform="translate(0 1.2)"/>`;
const stitch = (d, o = .25) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width=".8" stroke-dasharray="2.2 1.8" stroke-linecap="round"/>`;
/* inner edge shadow along the silhouette */
const edge = (d, w = 18, o = .22) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity="${o}" stroke-width="${w}" filter="url(#b9)"/>`;

const base = (d, extra = '', opts = {}) => `
  <path d="${d}" fill="${opts.fill || '#f4f4f3'}"/>
  <g clip-path="url(#body)">
    <rect width="${W}" height="${H}" fill="url(#glow)" opacity="${opts.glow ?? .55}"/>
    <rect width="${W}" height="${H}" fill="url(#sideShade)"/>
    <rect width="${W}" height="${H}" fill="url(#vShade)"/>
    ${extra}
    ${edge(d, opts.edgeW || 18, opts.edgeO || .2)}
    <rect width="${W}" height="${H}" filter="url(#${opts.texture || 'tex'})" opacity="${opts.texOpacity ?? .5}"/>
  </g>
  <path d="${d}" fill="none" stroke="#000" stroke-opacity=".10" stroke-width=".8"/>`;

const svg = (body, d, opts) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}">${defs(d, opts)}${body}</svg>`;

/* =================== TEE =================== */
const TEE = 'M190 38C214 50 286 50 310 38C340 48 372 56 398 62C418 66 432 76 440 92L466 166C468 172 465 177 459 179L404 198C399 199 396 197 394 193L380 168C378 230 380 330 382 520C382 526 378 530 372 530C300 534 200 534 128 530C122 530 118 526 118 520C120 330 122 230 120 168L106 193C104 197 101 199 96 198L41 179C35 177 32 172 34 166L60 92C68 76 82 66 102 62C128 56 160 48 190 38Z';
const teeShared = () =>
  // armpit drag folds
  fold('M122 174C146 190 170 204 196 214', 7, .09, 'b5') + fold('M378 174C354 190 330 204 304 214', 7, .09, 'b5') + fold('M122 186C140 200 156 210 176 218', 5, .06, 'b5') + fold('M378 186C360 200 344 210 324 218', 5, .06, 'b5') +
  // lower body drape
  fold('M168 300C162 380 172 450 166 532', 22, .07, 'b16') + fold('M334 300C340 380 330 450 336 532', 22, .07, 'b16') +
  fold('M236 380C238 440 232 490 238 532', 14, .05, 'b16') + fold('M290 410C286 460 292 500 288 532', 10, .05, 'b16') +
  // sleeve creases
  fold('M66 112C78 140 88 166 96 194', 12, .09) + fold('M434 112C422 140 412 166 404 194', 12, .09) +
  fold('M48 150C64 160 78 168 92 172', 8, .06) + fold('M452 150C436 160 422 168 408 172', 8, .06) +
  // highlights
  hi('M250 120C246 200 252 270 248 330', 70, .5, 'b26') + hi('M88 92C76 118 64 146 54 168', 16, .5) + hi('M412 92C424 118 436 146 446 168', 12, .35) +
  hi('M200 240C196 300 204 360 198 420', 22, .35, 'b16');
const teeSeams = () =>
  seam('M102 62C112 100 124 140 120 168') + seam('M398 62C388 100 376 140 380 168') +
  stitch('M44 169L99 188') + stitch('M456 169L401 188') + stitch('M46 165L101 184', .15) + stitch('M454 165L399 184', .15) +
  stitch('M120 516C200 520 300 520 380 516') + stitch('M120 512C200 516 300 516 380 512', .15) +
  seam('M190 38C160 48 128 56 102 62', .12) + seam('M310 38C340 48 372 56 398 62', .12);

function teeFront(){
  const neckIn = 'M190 38C214 50 286 50 310 38C300 80 200 80 190 38Z';
  const rib = 'M182 40C190 94 310 94 318 40L310 38C300 80 200 80 190 38Z';
  const backRib = 'M190 38C214 50 286 50 310 38L306 45C284 57 216 57 194 45Z';
  const body = base(TEE, teeShared() + fold('M196 92C224 106 276 106 304 92', 8, .07, 'b5'));
  const collar = `
    <path d="${neckIn}" fill="url(#inside)"/>
    <path d="${backRib}" fill="#c9c9c9"/><path d="${backRib}" fill="url(#rib)"/>
    <rect x="241" y="50" width="18" height="10" rx="1.5" fill="#e9e9e9" stroke="#000" stroke-opacity=".12" stroke-width=".6"/>
    <path d="M200 46C214 72 286 72 300 46" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="8" filter="url(#b5)" clip-path="url(#nk)"/>
    <path d="${rib}" fill="#f1f1f0"/><path d="${rib}" fill="url(#rib)"/>
    <path d="${rib}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/>
    ${stitch('M186 44C194 96 306 96 314 44', .22)}`;
  return svg(`<clipPath id="nk"><path d="${neckIn}"/></clipPath>` + body + teeSeams() + collar, TEE);
}
function teeBack(){
  const rib = 'M184 40C210 62 290 62 316 40L310 38C286 50 214 50 190 38Z';
  const body = base(TEE, teeShared() + fold('M180 64C220 80 280 80 320 64', 14, .06, 'b9'));
  const collar = `<path d="${rib}" fill="#efefee"/><path d="${rib}" fill="url(#rib)"/><path d="${rib}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/>${stitch('M187 43C212 60 288 60 313 43', .2)}`;
  return svg(body + teeSeams() + collar, TEE);
}

/* =================== LONG-SLEEVE FLEECE BODY (hoodie + crewneck) =================== */
const FLEECE = 'M165 76C140 84 112 90 96 98C78 108 66 122 60 142L30 438L26 492C26 497 30 500 35 500L80 500C85 500 88 497 88 492L90 438L112 228L116 470L114 528C114 534 118 538 124 538L376 538C382 538 386 534 386 528L384 470L388 228L410 438L412 492C412 497 415 500 420 500L465 500C470 500 474 497 474 492L470 438L440 142C434 122 422 108 404 98C388 90 360 84 335 76C300 66 200 66 165 76Z';
const fleeceShared = () =>
  fold('M104 240L92 436', 10, .16, 'b5') + fold('M396 240L408 436', 10, .16, 'b5') +
  fold('M118 240L120 466', 12, .1, 'b9') + fold('M382 240L380 466', 12, .1, 'b9') +
  fold('M70 150C90 200 120 300 150 330', 30, .04, 'b26') + fold('M430 150C410 200 380 300 350 330', 30, .04, 'b26') +
  fold('M114 234C136 254 160 270 186 280', 7, .09, 'b5') + fold('M386 234C364 254 340 270 314 280', 7, .09, 'b5') +
  fold('M64 170C66 260 62 340 56 430', 20, .1, 'b16') + fold('M436 170C434 260 438 340 444 430', 20, .1, 'b16') +
  fold('M84 200C80 280 76 360 74 434', 10, .08) + fold('M416 200C420 280 424 360 426 434', 10, .08) +
  fold('M44 300C56 310 70 316 84 318', 8, .06) + fold('M456 300C444 310 430 316 416 318', 8, .06) +
  fold('M44 380C56 388 70 392 84 394', 8, .06) + fold('M456 380C444 388 430 392 416 394', 8, .06) +
  fold('M170 300C166 370 172 420 168 470', 24, .06, 'b16') + fold('M330 300C334 370 328 420 332 470', 24, .06, 'b16') +
  hi('M250 130C246 220 252 300 248 380', 80, .45, 'b26') + hi('M80 130C70 220 60 320 52 420', 18, .45, 'b16') + hi('M420 130C430 220 440 320 448 420', 12, .3, 'b16') +
  // puffy fleece: soft bands at cuffs + waistband
  `<rect x="0" y="438" width="${W}" height="62" fill="url(#rib)"/><rect x="100" y="470" width="300" height="70" fill="url(#rib)"/>` +
  fold('M20 444L96 444', 6, .14, 'b5') + fold('M404 444L480 444', 6, .14, 'b5') + fold('M110 474L390 474', 8, .14, 'b5') +
  fold('M28 496L90 496', 6, .1, 'b5') + fold('M410 496L472 496', 6, .1, 'b5');
const fleeceSeams = () =>
  seam('M96 98C108 140 116 190 112 228') + seam('M404 98C392 140 384 190 388 228') +
  seam('M30 438L90 438') + seam('M410 438L470 438') + seam('M116 470L384 470') +
  stitch('M31 432L89.5 432', .16) + stitch('M410.5 432L469 432', .16);

function hoodieFront(){
  const hood = 'M164 96C146 40 188 8 250 8C312 8 354 40 336 96Z';
  const inside = 'M184 74C196 104 224 132 250 146C276 132 304 104 316 74C300 36 200 36 184 74Z';
  const lapL = 'M165 76C178 112 214 142 254 160L262 150C226 132 196 104 186 72Z';
  const lapR = 'M335 76C322 112 286 142 246 160L238 150C274 132 304 104 314 72Z';
  const pocket = 'M170 372H330L354 470H146Z';
  const all = hood + ' ' + FLEECE;
  const hoodBody = `<path d="${hood}" fill="#efefee"/><g clip-path="url(#hd)"><rect width="${W}" height="${H}" fill="url(#sideShade)"/>${hi('M250 14C230 40 230 60 240 80', 40, .5, 'b16')}${edge(hood, 14, .18)}<rect width="${W}" height="${H}" filter="url(#tex)" opacity=".5"/></g><path d="${hood}" fill="none" stroke="#000" stroke-opacity=".1" stroke-width=".8"/>`;
  const body = base(FLEECE, fleeceShared() +
    fold('M170 372H330', 10, .1, 'b5') + fold('M150 468H350', 12, .12, 'b5') + fold('M176 380L152 466', 10, .12, 'b5') + fold('M324 380L348 466', 10, .12, 'b5') +
    fold('M200 160C230 176 270 176 300 160', 16, .1, 'b9'));
  const details = `
    <path d="${inside}" fill="url(#inside)"/>
    ${fold('M196 70C210 50 290 50 304 70', 10, .25, 'b5').replace('/>', ' clip-path="url(#hin)"/>')}
    <path d="${lapL}" fill="#f2f2f1"/><path d="${lapR}" fill="#ececeb"/>
    <path d="${lapL}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/><path d="${lapR}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>
    ${stitch('M170 80C184 112 216 138 254 154', .2)}${stitch('M330 80C316 112 284 138 246 154', .2)}
    <path d="${pocket}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1"/>
    ${stitch('M174 376H326', .2)}${stitch('M150 466H350', .15)}
    <path d="M170 372L146 470" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2.2"/>
    <path d="M330 372L354 470" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2.2"/>
    ${seam('M174 374L152 466', .1)}${seam('M326 374L348 466', .1)}
    <path d="M228 140C226 170 230 200 226 236" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="6" filter="url(#b2)" transform="translate(2 3)"/>
    <path d="M272 140C274 170 270 200 274 232" fill="none" stroke="#000" stroke-opacity=".12" stroke-width="6" filter="url(#b2)" transform="translate(2 3)"/>
    <path d="M228 140C226 170 230 200 226 236" fill="none" stroke="#f7f7f7" stroke-width="5" stroke-linecap="round"/>
    <path d="M272 140C274 170 270 200 274 232" fill="none" stroke="#f7f7f7" stroke-width="5" stroke-linecap="round"/>
    <path d="M228 140C226 170 230 200 226 236" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="5" stroke-dasharray="1 2.5"/>
    <path d="M272 140C274 170 270 200 274 232" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="5" stroke-dasharray="1 2.5"/>
    <rect x="222.5" y="228" width="7" height="16" rx="2.5" fill="#dcdcdc" stroke="#000" stroke-opacity=".2" stroke-width=".6"/>
    <rect x="270.5" y="224" width="7" height="16" rx="2.5" fill="#dcdcdc" stroke="#000" stroke-opacity=".2" stroke-width=".6"/>
    <circle cx="232" cy="146" r="3.4" fill="#cfcfcf" stroke="#000" stroke-opacity=".25" stroke-width=".6"/>
    <circle cx="268" cy="146" r="3.4" fill="#cfcfcf" stroke="#000" stroke-opacity=".25" stroke-width=".6"/>`;
  return svg(`<clipPath id="hd"><path d="${hood}"/></clipPath><clipPath id="hin"><path d="${inside}"/></clipPath>` + hoodBody + body + fleeceSeams() + details, all, {});
}
function hoodieBack(){
  const hood = 'M168 74C150 12 350 12 332 74C330 140 290 180 250 184C210 180 170 140 168 74Z';
  const body = base(FLEECE, fleeceShared());
  const hoodLayer = `
    <path d="${hood}" fill="#000" fill-opacity=".25" filter="url(#b9)" transform="translate(0 6)" clip-path="url(#body)"/>
    <path d="${hood}" fill="#f3f3f2"/>
    <g clip-path="url(#hb)"><rect width="${W}" height="${H}" fill="url(#sideShade)"/>${hi('M220 40C214 90 220 130 236 160', 40, .6, 'b16')}${fold('M300 50C306 100 296 140 276 170', 26, .1, 'b16')}${edge(hood, 14, .16)}<rect width="${W}" height="${H}" filter="url(#tex)" opacity=".5"/></g>
    <path d="${hood}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/>
    ${seam('M250 30C250 80 250 140 250 184', .18)}${stitch('M246 32C246 80 246 140 246 182', .15)}${stitch('M254 32C254 80 254 140 254 182', .15)}`;
  return svg(`<clipPath id="hb"><path d="${hood}"/></clipPath>` + body + fleeceSeams() + hoodLayer, FLEECE);
}
function crewFront(){
  const neckIn = 'M188 72C212 80 288 80 312 72C302 112 198 112 188 72Z';
  const rib = 'M176 74C186 132 314 132 324 74L312 72C302 112 198 112 188 72Z';
  const backRib = 'M188 72C212 80 288 80 312 72L308 80C286 90 214 90 192 80Z';
  const body = base(FLEECE, fleeceShared() + fold('M190 126C222 142 278 142 310 126', 8, .07, 'b5'));
  const collar = `
    <path d="${neckIn}" fill="url(#inside)"/>
    <path d="${backRib}" fill="#c9c9c9"/><path d="${backRib}" fill="url(#rib)"/>
    <rect x="241" y="84" width="18" height="10" rx="1.5" fill="#e9e9e9" stroke="#000" stroke-opacity=".12" stroke-width=".6"/>
    <path d="${rib}" fill="#f1f1f0"/><path d="${rib}" fill="url(#rib)"/>
    <path d="${rib}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/>
    ${stitch('M180 78C190 134 310 134 320 78', .22)}
    <path d="M240 128L250 140L260 128" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="1"/>`;
  return svg(body + fleeceSeams() + collar, FLEECE);
}
function crewBack(){
  const rib = 'M176 74C206 96 294 96 324 74L312 72C288 82 212 82 188 72Z';
  const body = base(FLEECE, fleeceShared() + fold('M180 100C220 116 280 116 320 100', 14, .06, 'b9'));
  const collar = `<path d="${rib}" fill="#efefee"/><path d="${rib}" fill="url(#rib)"/><path d="${rib}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/>${stitch('M180 77C208 96 292 96 320 77', .2)}`;
  return svg(body + fleeceSeams() + collar, FLEECE);
}

/* =================== TOTE =================== */
const TOTE_BAG = 'M96 176H404C408 176 410 178 410 182L418 524C418 530 414 534 408 534H92C86 534 82 530 82 524L90 182C90 178 92 176 96 176Z';
function tote(view){
  const strapBack = 'M188 182C186 60 198 36 250 36C302 36 314 60 312 182L296 182C298 72 290 52 250 52C210 52 202 72 204 182Z';
  const strapFront = 'M176 260C172 110 186 64 250 64C314 64 328 110 324 260L306 260C310 120 298 82 250 82C202 82 190 120 194 260Z';
  const all = TOTE_BAG + ' ' + strapBack + ' ' + strapFront;
  const tex = { texture: 'weave', texOpacity: .38, glow: .4, edgeW: 14, edgeO: .16 };
  const back = `<path d="${strapBack}" fill="#dedede"/><g clip-path="url(#sb)"><rect width="${W}" height="${H}" filter="url(#weave)" opacity=".35"/>${fold('M196 120C194 80 206 46 250 44', 6, .2, 'b5')}</g><path d="${strapBack}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>`;
  const bag = base(TOTE_BAG,
    fold('M90 190H410', 14, .1, 'b9') + fold('M150 200C146 320 156 430 150 530', 26, .05, 'b16') + fold('M350 200C354 320 344 430 350 530', 26, .05, 'b16') +
    fold('M250 420C248 470 252 500 250 532', 16, .05, 'b16') + fold('M110 500C200 512 300 512 400 500', 18, .06, 'b16') +
    (view === 'back' ? fold('M300 300C320 360 316 420 330 470', 20, .05, 'b16') : fold('M200 320C180 380 186 440 170 490', 20, .05, 'b16')) +
    hi('M250 220C246 300 252 380 248 460', 120, .5, 'b26'),
    tex);
  const front = `
    <path d="${strapFront}" fill="#000" fill-opacity=".18" filter="url(#b5)" transform="translate(1 4)" clip-path="url(#body)"/>
    <path d="${strapFront}" fill="#f2f2f1"/>
    <g clip-path="url(#sf)"><rect width="${W}" height="${H}" filter="url(#weave)" opacity=".35"/>${hi('M186 200C182 120 196 80 250 74', 6, .7, 'b2')}${fold('M318 200C320 120 306 80 260 74', 6, .14, 'b2')}</g>
    <path d="${strapFront}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/>
    ${stitch('M179 258C175 112 188 68 250 68C312 68 325 112 321 258', .18)}${stitch('M191 258C187 122 200 79 250 79C300 79 313 122 309 258', .18)}
    <path d="M178 196H192V250H178Z M308 196H322V250H308Z" fill="none" stroke="#000" stroke-opacity=".22" stroke-width=".8" stroke-dasharray="2 1.6"/>
    <path d="M178 196L192 250M192 196L178 250M308 196L322 250M322 196L308 250" fill="none" stroke="#000" stroke-opacity=".18" stroke-width=".8" stroke-dasharray="2 1.6"/>`;
  const hem = stitch('M92 196H408', .22) + stitch('M92 200H408', .14) + seam('M90 188H410', .12);
  return svg(`<clipPath id="sb"><path d="${strapBack}"/></clipPath><clipPath id="sf"><path d="${strapFront}"/></clipPath>` + back + bag + hem + front, all, { seed: 5 });
}

const SHOTS = {
  'tee-front': teeFront, 'tee-back': teeBack,
  'hoodie-front': hoodieFront, 'hoodie-back': hoodieBack,
  'crewneck-front': crewFront, 'crewneck-back': crewBack,
  'tote-front': () => tote('front'), 'tote-back': () => tote('back')
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.argv[2];
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W * 2, height: H * 2 }, deviceScaleFactor: 1 });
  for (const [name, fn] of Object.entries(SHOTS)){
    if (only && !name.startsWith(only)) continue;
    const markup = fn();
    if (process.env.KEEP_SVG) fs.writeFileSync(path.join(OUT, name + '.svg'), markup);
    await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await page.locator('svg').screenshot({ path: path.join(OUT, name + '.png'), omitBackground: true });
    console.log('wrote', name + '.png');
  }
  await browser.close();
})();
