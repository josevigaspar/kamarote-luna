'use strict';
// QR Code: vetores conhecidos da norma/tutoriais e leitura de volta (decodificador independente da escrita).
const test = require('node:test');
const assert = require('node:assert/strict');
const { gerarQR, _interno: I } = require('../src/qr');

test('Reed-Solomon confere com o exemplo "HELLO WORLD" 1-M', () => {
  const dados = [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17];
  assert.deepEqual(I.rsResto(dados, I.rsDivisor(10)), [196, 35, 39, 119, 235, 215, 231, 226, 93, 23]);
});

test('bits de formato do nível M conferem com a tabela da norma', () => {
  const tabela = ['101010000010010', '101000100100101', '101111001111100', '101101101001011', '100010111111001', '100000011001110', '100111110010111', '100101010100000'];
  tabela.forEach((t, k) => assert.equal(I.bitsFormato(k).toString(2).padStart(15, '0'), t));
});

test('capacidade e padrões de alinhamento por versão', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(I.codewordsDados), [16, 28, 44, 64, 86, 108, 124, 154, 182, 216]);
  assert.deepEqual(I.posicoesAlinhamento(7), [6, 22, 38]);
  assert.deepEqual(I.posicoesAlinhamento(10), [6, 28, 50]);
});

// Decodificador mínimo: lê formato, versão, desfaz máscara, recolhe os blocos, confere a correção e lê o texto.
function ler(m) {
  const n = m.length, v = (n - 17) / 4;
  let f = 0;
  const b = (x, y) => (m[y][x] ? 1 : 0);
  const pos1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
  pos1.forEach(([x, y], i) => { f |= b(x, y) << i; });
  let f2 = 0;
  for (let i = 0; i < 8; i++) f2 |= b(n - 1 - i, 8) << i;
  for (let i = 8; i < 15; i++) f2 |= b(8, n - 15 + i) << i;
  assert.equal(f, f2, 'as duas cópias do formato coincidem');
  const mascara = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => I.bitsFormato(k) === f);
  assert.notEqual(mascara, undefined, 'formato válido de nível M');
  assert.equal(b(8, n - 8), 1, 'módulo escuro');
  if (v >= 7) {
    let bits = 0;
    for (let i = 0; i < 18; i++) bits |= b(n - 11 + (i % 3), Math.floor(i / 3)) << i;
    assert.equal(bits >>> 12, v, 'versão gravada');
    const tabela = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };
    assert.equal(bits, tabela[v], 'bits de versão conferem com a tabela da norma');
  }
  // Áreas de função (recalculadas aqui de forma independente).
  const fixo = Array.from({ length: n }, () => new Array(n).fill(false));
  const marca = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(n - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(n - 1, x1); x++) fixo[y][x] = true; };
  marca(0, 0, 8, 8); marca(n - 8, 0, n - 1, 8); marca(0, n - 8, 8, n - 1);
  marca(6, 0, 6, n - 1); marca(0, 6, n - 1, 6);
  const al = I.posicoesAlinhamento(v);
  for (const a of al) for (const c of al) { if ((a === 6 && c === 6) || (a === 6 && c === al.at(-1)) || (a === al.at(-1) && c === 6)) continue; marca(a - 2, c - 2, a + 2, c + 2); }
  if (v >= 7) { marca(n - 11, 0, n - 9, 5); marca(0, n - 11, 5, n - 9); }
  const bitsLidos = [];
  for (let dir = n - 1; dir >= 1; dir -= 2) {
    if (dir === 6) dir = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = dir - j, y = ((dir + 1) & 2) === 0 ? n - 1 - k : k;
      if (!fixo[y][x]) bitsLidos.push(m[y][x] !== I.MASCARAS[mascara](x, y) ? 1 : 0);
    }
  }
  const total = Math.floor(bitsLidos.length / 8);
  const cw = [];
  for (let i = 0; i < total; i++) cw.push(bitsLidos.slice(i * 8, i * 8 + 8).reduce((a, x) => (a << 1) | x, 0));
  // Desintercala
  const ecc = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26][v], nb = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5][v];
  const curtos = nb - (total % nb), tamCurto = Math.floor(total / nb);
  const blocos = Array.from({ length: nb }, (_, j) => new Array(tamCurto + (j < curtos ? 0 : 1)));
  let k = 0;
  for (let i = 0; i < tamCurto + 1; i++) for (let j = 0; j < nb; j++) {
    const dadosNoBloco = tamCurto - ecc + (j < curtos ? 0 : 1);
    if (i < dadosNoBloco) blocos[j][i] = cw[k++];
  }
  for (let i = 0; i < ecc; i++) for (let j = 0; j < nb; j++) { const dadosNoBloco = tamCurto - ecc + (j < curtos ? 0 : 1); blocos[j][dadosNoBloco + i] = cw[k++]; }
  const dados = [];
  for (const bl of blocos) {
    const d = bl.slice(0, bl.length - ecc), e = bl.slice(bl.length - ecc);
    assert.deepEqual(I.rsResto(d, I.rsDivisor(ecc)), e, 'correção de erros consistente');
    dados.push(...d);
  }
  const bits = dados.flatMap((x) => [7, 6, 5, 4, 3, 2, 1, 0].map((s) => (x >>> s) & 1));
  const le = (p, nbits) => bits.slice(p, p + nbits).reduce((a, x) => (a << 1) | x, 0);
  assert.equal(le(0, 4), 0b0100, 'modo byte');
  const cc = v <= 9 ? 8 : 16, len = le(4, cc);
  const out = [];
  for (let i = 0; i < len; i++) out.push(le(4 + cc + i * 8, 8));
  return Buffer.from(out).toString('utf8');
}

test('QR das mesas lê de volta o mesmo endereço, em várias versões', () => {
  const textos = ['A', 'http://192.168.0.104:3000/m/MesaExemplo1', 'https://kamarote.exemplo/m/' + 'x'.repeat(60), 'Mesa ' + 'ç'.repeat(80), 'z'.repeat(200)];
  const versoes = new Set();
  for (const t of textos) {
    const q = gerarQR(t);
    versoes.add(q.versao);
    assert.equal(ler(q.modulos), t);
  }
  assert.ok([...versoes].some((v) => v >= 7), 'inclui versão com informação de versão');
  assert.throws(() => gerarQR('x'.repeat(400)));
});
