'use strict';
// Gerador de QR Code sem dependências (modo byte, correção M, versões 1 a 10), segundo a ISO/IEC 18004.
// Usado para imprimir o QR de cada mesa. Saída: matriz de módulos ou SVG.

const ECC_POR_BLOCO = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCOS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];

function gfMul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
  return z;
}
function rsDivisor(grau) {
  const r = new Array(grau).fill(0);
  r[grau - 1] = 1;
  let raiz = 1;
  for (let i = 0; i < grau; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = gfMul(r[j], raiz); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    raiz = gfMul(raiz, 0x02);
  }
  return r;
}
function rsResto(dados, divisor) {
  const r = divisor.map(() => 0);
  for (const b of dados) {
    const f = b ^ r.shift();
    r.push(0);
    divisor.forEach((c, i) => { r[i] ^= gfMul(c, f); });
  }
  return r;
}
function modulosBrutos(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const codewordsDados = (v) => Math.floor(modulosBrutos(v) / 8) - ECC_POR_BLOCO[v] * BLOCOS[v];
function posicoesAlinhamento(v) {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2;
  const passo = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let p = v * 4 + 10; r.length < n; p -= passo) r.splice(1, 0, p);
  return r;
}

function codificarDados(bytes, v) {
  const bits = [];
  const por = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  por(0b0100, 4);
  por(bytes.length, v <= 9 ? 8 : 16);
  for (const b of bytes) por(b, 8);
  const cap = codewordsDados(v) * 8;
  por(0, Math.min(4, cap - bits.length));
  por(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < cap; pad ^= 0xec ^ 0x11) por(pad, 8);
  const out = [];
  for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  return out;
}
function intercalar(dados, v) {
  const nBlocos = BLOCOS[v], ecc = ECC_POR_BLOCO[v];
  const brutos = Math.floor(modulosBrutos(v) / 8);
  const curtos = nBlocos - (brutos % nBlocos);
  const tamCurto = Math.floor(brutos / nBlocos);
  const div = rsDivisor(ecc);
  const blocos = [];
  for (let i = 0, k = 0; i < nBlocos; i++) {
    const d = dados.slice(k, k + tamCurto - ecc + (i < curtos ? 0 : 1));
    k += d.length;
    const e = rsResto(d, div);
    if (i < curtos) d.push(0);
    blocos.push(d.concat(e));
  }
  const r = [];
  for (let i = 0; i < blocos[0].length; i++) {
    blocos.forEach((b, j) => { if (i !== tamCurto - ecc || j >= curtos) r.push(b[i]); });
  }
  return r;
}

const MASCARAS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function bitsFormato(mascara) {
  const d = (0 << 3) | mascara; // nível M = 00
  let r = d;
  for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
  return ((d << 10) | r) ^ 0x5412;
}

function montar(v, codewords, mascara) {
  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const fixo = Array.from({ length: n }, () => new Array(n).fill(false));
  const pos = (x, y, escuro) => { m[y][x] = escuro; fixo[y][x] = true; };
  for (let i = 0; i < n; i++) { pos(6, i, i % 2 === 0); pos(i, 6, i % 2 === 0); }
  const localizador = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      pos(x, y, dist !== 2 && dist !== 4);
    }
  };
  localizador(3, 3); localizador(n - 4, 3); localizador(3, n - 4);
  const al = posicoesAlinhamento(v);
  for (let i = 0; i < al.length; i++) for (let j = 0; j < al.length; j++) {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) pos(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  const formato = (f) => {
    const b = (i) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) pos(8, i, b(i));
    pos(8, 7, b(6)); pos(8, 8, b(7)); pos(7, 8, b(8));
    for (let i = 9; i < 15; i++) pos(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) pos(n - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) pos(8, n - 15 + i, b(i));
    pos(8, n - 8, true);
  };
  formato(0); // reserva as posições
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const bits = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const b = ((bits >>> i) & 1) === 1, a = n - 11 + (i % 3), c = Math.floor(i / 3);
      pos(a, c, b); pos(c, a, b);
    }
  }
  let i = 0;
  for (let dir = n - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let vert = 0; vert < n; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = dir - j, subindo = ((dir + 1) & 2) === 0, y = subindo ? n - 1 - vert : vert;
        if (!fixo[y][x] && i < codewords.length * 8) { m[y][x] = ((codewords[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
  }
  const f = MASCARAS[mascara];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixo[y][x] && f(x, y)) m[y][x] = !m[y][x];
  formato(bitsFormato(mascara));
  return m;
}

// Penalidade (regras 1 a 4 da norma) para escolher a máscara mais legível.
function penalidade(m) {
  const n = m.length;
  let p = 0;
  const linhas = (get) => {
    for (let a = 0; a < n; a++) {
      let cor = get(a, 0), run = 1;
      const seq = [get(a, 0)];
      for (let b = 1; b < n; b++) {
        const c = get(a, b);
        seq.push(c);
        if (c === cor) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { cor = c; run = 1; }
      }
      const s = seq.map((x) => (x ? 1 : 0)).join('');
      for (const padrao of ['10111010000', '00001011101']) for (let k = s.indexOf(padrao); k !== -1; k = s.indexOf(padrao, k + 1)) p += 40;
    }
  };
  linhas((a, b) => m[a][b]);
  linhas((a, b) => m[b][a]);
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3; }
  const escuros = m.flat().filter(Boolean).length;
  p += Math.floor(Math.abs(escuros * 20 - n * n * 10) / (n * n)) * 10;
  return p;
}

function gerarQR(texto) {
  const bytes = [...Buffer.from(String(texto), 'utf8')];
  let v = 1;
  while (v <= 10 && codewordsDados(v) * 8 < 4 + (v <= 9 ? 8 : 16) + bytes.length * 8) v++;
  if (v > 10) throw new Error('Texto longo demais para o QR.');
  const codewords = intercalar(codificarDados(bytes, v), v);
  let melhor = null;
  for (let k = 0; k < 8; k++) {
    const m = montar(v, codewords, k);
    const pen = penalidade(m);
    if (!melhor || pen < melhor.pen) melhor = { m, pen, mascara: k };
  }
  return { versao: v, mascara: melhor.mascara, modulos: melhor.m };
}

function qrSVG(texto, { margem = 4, escala = 8 } = {}) {
  const { modulos } = gerarQR(texto);
  const n = modulos.length, t = n + margem * 2;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (modulos[y][x]) d += `M${x + margem},${y + margem}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${t} ${t}" width="${t * escala}" height="${t * escala}" shape-rendering="crispEdges" role="img"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

module.exports = { gerarQR, qrSVG, _interno: { gfMul, rsDivisor, rsResto, bitsFormato, codewordsDados, posicoesAlinhamento, intercalar, codificarDados, MASCARAS } };
