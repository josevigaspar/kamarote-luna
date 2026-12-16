'use strict';
// Faz as vezes das partes do Node que o sistema usa, para as mesmas regras de src/ rodarem no navegador.
// Só entra na demonstração do GitHub Pages. O sistema de verdade usa o Node e não passa por aqui.
const { scrypt } = require('noble/scrypt');
const { sha256 } = require('noble/sha2');

const alfabeto64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
class Bytes extends Uint8Array {
  toString(formato = 'utf8') {
    if (formato === 'hex') return Array.from(this, (b) => b.toString(16).padStart(2, '0')).join('');
    if (formato === 'base64url') {
      let s = '';
      for (let i = 0; i < this.length; i += 3) {
        const n = (this[i] << 16) | ((this[i + 1] || 0) << 8) | (this[i + 2] || 0);
        s += alfabeto64[n >> 18] + alfabeto64[(n >> 12) & 63] + (i + 1 < this.length ? alfabeto64[(n >> 6) & 63] : '') + (i + 2 < this.length ? alfabeto64[n & 63] : '');
      }
      return s;
    }
    return new TextDecoder().decode(this);
  }
}
const Memoria = {
  from(v, formato) {
    if (formato === 'hex') return Bytes.from(String(v).match(/../g) || [], (h) => parseInt(h, 16));
    return typeof v === 'string' ? new Bytes(new TextEncoder().encode(v)) : new Bytes(v);
  },
};
const crypto = {
  randomBytes: (n) => globalThis.crypto.getRandomValues(new Bytes(n)),
  randomInt: (a, b) => a + Math.floor((globalThis.crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * (b - a)),
  randomUUID: () => globalThis.crypto.randomUUID(),
  // Mesmos parâmetros padrão do Node: N=16384, r=8, p=1.
  scryptSync: (senha, sal, tamanho) => new Bytes(scrypt(String(senha), String(sal), { N: 16384, r: 8, p: 1, dkLen: tamanho })),
  createHash: () => { let t = ''; return { update(x) { t += x; return this; }, digest: (f) => new Bytes(sha256(t)).toString(f) }; },
  timingSafeEqual: (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; },
};

const path = {
  normalize(p) {
    const partes = [];
    for (const x of p.split('/')) { if (x === '..') partes.pop(); else if (x && x !== '.') partes.push(x); }
    return (p[0] === '/' ? '/' : '') + partes.join('/');
  },
  join: (...p) => path.normalize(p.filter(Boolean).join('/')),
  dirname: (p) => p.replace(/\/[^/]*$/, '') || '/',
  basename: (p, ext) => { const b = p.split('/').pop(); return ext && b.endsWith(ext) ? b.slice(0, -ext.length) : b; },
  extname: (p) => (p.match(/\.[^./]+$/) || [''])[0],
  isAbsolute: (p) => p[0] === '/',
};

// ---------- Banco: node:sqlite por cima do sql.js ----------
// Existe um banco só, guardado em `estado`. Abrir de novo devolve o mesmo; fechar não faz nada.
const estado = { SQL: null, banco: null, copias: [], lerArquivo: null, atender: null };
const valores = (a) => {
  if (a.length === 1 && a[0] && typeof a[0] === 'object' && !(a[0] instanceof Uint8Array)) {
    return Object.fromEntries(Object.entries(a[0]).flatMap(([k, v]) => [[':' + k, v], ['$' + k, v], ['@' + k, v]]));
  }
  if (a.some((v) => v === undefined)) throw new TypeError('Valor indefinido enviado ao banco.');
  return a;
};
class Consulta {
  constructor(sql) { this.sql = sql; estado.banco.prepare(sql).free(); }
  usar(a, fn) { const s = estado.banco.prepare(this.sql); try { s.bind(valores(a)); return fn(s); } finally { s.free(); } }
  get(...a) { return this.usar(a, (s) => (s.step() ? s.getAsObject() : undefined)); }
  all(...a) { return this.usar(a, (s) => { const l = []; while (s.step()) l.push(s.getAsObject()); return l; }); }
  run(...a) {
    this.usar(a, (s) => { while (s.step()); });
    return { changes: estado.banco.getRowsModified(), lastInsertRowid: estado.banco.exec('SELECT last_insert_rowid()')[0].values[0][0] };
  }
}
class DatabaseSync {
  prepare(sql) { return new Consulta(sql); }
  exec(sql) {
    const copia = /^VACUUM INTO '(.+)'$/.exec(sql.trim());
    // Na demonstração a cópia aparece na lista, mas não há pasta onde gravar o arquivo.
    if (copia) { estado.copias.push({ nome: path.basename(copia[1]), data: new Date().toISOString(), tamanho: estado.tamanho || 0 }); return; }
    estado.banco.exec(sql.replace(/PRAGMA journal_mode\s*=\s*WAL;/g, ''));
  }
  close() {}
}

const fs = {
  mkdirSync() {},
  existsSync: () => true,
  readdirSync: () => estado.copias.map((c) => c.nome),
  statSync: (p) => { const c = estado.copias.find((x) => x.nome === path.basename(p)); return { mtime: new Date(c.data), size: c.tamanho }; },
  readFile: (p, volta) => { estado.lerArquivo(path.basename(p)).then((d) => volta(null, d), volta); },
};
const http = { createServer: (fn) => { estado.atender = fn; return { listen: (p, h, volta) => volta(), address: () => ({ port: 443 }), close: (f) => f() }; } };
const os = { networkInterfaces: () => ({}) };

module.exports = { estado, DatabaseSync, Buffer: Memoria, modulos: { 'node:crypto': crypto, 'node:path': path, 'node:fs': fs, 'node:http': http, 'node:os': os, 'node:sqlite': { DatabaseSync } } };
