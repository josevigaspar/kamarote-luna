'use strict';
// Service worker da demonstração: atende os endereços do sistema dentro do navegador de quem visita.
// Cada navegador tem o seu próprio banco, com dados fictícios. Nada é enviado para a internet.
const { estado, DatabaseSync } = require('node-no-navegador');
const processo = require('processo');
const BASE = new URL(self.registration.scope).pathname; // termina com /
const ENDERECO = self.location.origin + BASE.slice(0, -1);
const VALIDADE = 12 * 3600 * 1000; // sem uso por 12 horas, a demonstração recomeça com dados frescos
const canal = new BroadcastChannel('kl-demonstracao');

// ---------- Guarda do banco no próprio navegador ----------
const idb = new Promise((ok, falha) => {
  const p = indexedDB.open('kamarote-demonstracao', 1);
  p.onupgradeneeded = () => p.result.createObjectStore('guardado');
  p.onsuccess = () => ok(p.result); p.onerror = () => falha(p.error);
});
const guardado = async (modo, fn) => {
  const t = (await idb).transaction('guardado', modo), r = fn(t.objectStore('guardado'));
  return new Promise((ok, falha) => { t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => falha(t.error); });
};
let biscoitos = {}, alteracoes = 0;
const total = () => estado.banco.exec('SELECT total_changes()')[0].values[0][0];
function usarBanco(bytes) { estado.banco = new estado.SQL.Database(bytes); estado.banco.exec('PRAGMA foreign_keys = ON'); estado.tamanho = bytes.length; }
async function salvar(forcar) {
  if (!forcar && total() === alteracoes) return;
  const bytes = estado.banco.export(); // exportar reabre o banco e desliga as chaves estrangeiras
  estado.banco.exec('PRAGMA foreign_keys = ON');
  estado.tamanho = bytes.length;
  alteracoes = total();
  await guardado('readwrite', (g) => g.put({ bytes, biscoitos, copias: estado.copias, uso: Date.now() }, 'atual'));
}

// ---------- Dados fictícios trazidos para o dia de hoje ----------
function trazerParaHoje() {
  const um = (sql) => estado.banco.exec(sql)[0].values[0][0];
  const meiaNoite = (ms) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const dias = Math.round((meiaNoite(Date.now()) - meiaNoite(Date.parse(um('SELECT MAX(criado_em) FROM pedidos')))) / 86400000);
  if (dias > 0) {
    estado.banco.exec('BEGIN');
    for (const [tabela] of estado.banco.exec("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")[0].values) {
      for (const [, coluna, tipo] of estado.banco.exec(`PRAGMA table_info(${tabela})`)[0].values) {
        if (tipo === 'TEXT') estado.banco.exec(`UPDATE ${tabela} SET ${coluna} = date(substr(${coluna}, 1, 10), '+${dias} days') || substr(${coluna}, 11) WHERE ${coluna} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]*'`);
      }
    }
    estado.banco.exec('COMMIT');
  }
  processo.argv = ['', '', '/dados/demonstracao.db'];
  try { require('../ferramentas/trazer-turno'); } catch (e) { if (e !== processo.SAIDA) throw e; }
  estado.copias = [];
}

// ---------- Partida ----------
let pronto = null;
async function partir(limpar) {
  estado.lerArquivo = async (nome) => {
    const r = await fetch(BASE + (nome.endsWith('.html') ? 'telas/' : 'static/') + nome);
    if (!r.ok) throw new Error('Arquivo não encontrado: ' + nome);
    return new Uint8Array(await r.arrayBuffer());
  };
  const baixar = async (u) => { const r = await fetch(BASE + u); if (!r.ok) throw new Error('Falha ao baixar ' + u); return r.arrayBuffer(); };
  if (!estado.SQL) estado.SQL = await initSqlJs({ wasmBinary: await baixar('sql-wasm.wasm') });
  const antes = limpar ? null : await guardado('readonly', (g) => g.get('atual'));
  if (antes && Date.now() - antes.uso < VALIDADE) {
    usarBanco(antes.bytes); biscoitos = antes.biscoitos; estado.copias = antes.copias; alteracoes = total();
  } else {
    usarBanco(new Uint8Array(await baixar('demonstracao.db')));
    biscoitos = {};
    trazerParaHoje();
    await salvar(true);
  }
  if (!estado.atender) {
    processo.env.KL_ENDERECO = ENDERECO;
    const { iniciar } = require('../src/server');
    await iniciar({ arquivo: '/dados/demonstracao.db', silencioso: false });
    // Faz o papel da conexão ao vivo: cada aviso do sistema vai para todas as telas abertas.
    chamar({ metodo: 'GET', url: '/api/eventos', aoEscrever: (t) => { const m = /data: (\d+)/.exec(t); if (m) canal.postMessage(m[1]); } });
  }
}
const garantir = () => (pronto ||= partir().catch((e) => { pronto = null; throw e; }));

// ---------- Pedido e resposta no formato do Node ----------
function chamar({ metodo, url, corpo = '', aoEscrever }) {
  return new Promise((ok, falha) => {
    const ouvintes = {}, cab = {};
    const req = {
      method: metodo, url, socket: { remoteAddress: 'este navegador' }, destroy() {},
      headers: { host: self.location.host, cookie: Object.entries(biscoitos).map(([k, v]) => `${k}=${v}`).join('; '), 'user-agent': self.navigator.userAgent, ...(corpo ? { 'content-type': 'application/json', 'content-length': String(corpo.length) } : {}) },
      on(nome, fn) { ouvintes[nome] = fn; if (nome === 'end') queueMicrotask(() => { if (corpo) ouvintes.data(corpo); fn(); }); },
    };
    const res = {
      status: 200, writableEnded: false,
      setHeader: (k, v) => { cab[k.toLowerCase()] = v; }, getHeader: (k) => cab[k.toLowerCase()],
      writeHead(s, h = {}) { this.status = s; for (const [k, v] of Object.entries(h)) cab[k.toLowerCase()] = v; },
      write: (t) => aoEscrever?.(t),
      end(dados) {
        this.writableEnded = true;
        for (const c of cab['set-cookie'] || []) {
          const [, nome, valor, idade] = /^([^=]+)=([^;]*).*Max-Age=(\d+)/.exec(c);
          if (Number(idade)) biscoitos[nome] = valor; else delete biscoitos[nome];
        }
        delete cab['set-cookie'];
        ok({ status: this.status, cab, dados });
      },
    };
    Promise.resolve(estado.atender(req, res)).catch(falha);
  });
}

// Um pedido por vez, como no servidor: o banco é gravado antes de a resposta sair.
let fila = Promise.resolve();
const emFila = (fn) => { const p = fila.then(fn); fila = p.catch(() => {}); return p; };

async function atender(request, caminho, busca) {
  await garantir();
  const corpo = request.method === 'GET' ? '' : await request.text();
  return emFila(async () => {
    if (caminho === '/reiniciar') { await partir(true); canal.postMessage(String(Date.now())); return Response.redirect(BASE, 302); }
    const antes = JSON.stringify(biscoitos);
    const r = await chamar({ metodo: request.method, url: caminho + busca, corpo });
    await salvar(JSON.stringify(biscoitos) !== antes);
    if (r.status === 302) return Response.redirect(BASE.slice(0, -1) + r.cab.location, 302);
    // A folha de QR é montada pelo servidor, com endereços da raiz.
    const html = typeof r.dados === 'string' && String(r.cab['content-type']).startsWith('text/html');
    const dados = html ? r.dados.replace(/(href|src|action)="\/(?!\/)/g, `$1="${BASE}`) : r.dados;
    return new Response(r.status === 204 ? null : dados, { status: r.status, headers: r.cab });
  });
}

self.addEventListener('install', (e) => e.waitUntil(garantir().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== self.location.origin || !u.pathname.startsWith(BASE)) return;
  const caminho = u.pathname.slice(BASE.length - 1);
  // Arquivos prontos vêm direto do GitHub Pages.
  if (caminho.startsWith('/static/') || /^\/(sw\.js|abrir\.js|sql-wasm\.wasm|demonstracao\.db)$/.test(caminho)) return;
  e.respondWith(atender(e.request, caminho, u.search).catch((erro) => {
    console.error(erro);
    return new Response(JSON.stringify({ erro: 'A demonstração falhou neste navegador: ' + erro.message }), { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }));
});
