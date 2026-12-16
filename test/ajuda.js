'use strict';
// Utilidades de teste: servidor em banco temporário isolado e "navegadores" com cookies próprios.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { iniciar } = require('../src/server');

function ambienteDeTeste() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kamarote-teste-'));
  const arquivo = path.join(pasta, 'ensaio.db');
  const amb = { srv: null, base: '', arquivo, pasta };
  amb.subir = async () => { amb.srv = await iniciar({ porta: 0, arquivo, host: '127.0.0.1', silencioso: true }); amb.base = `http://127.0.0.1:${amb.srv.porta}`; };
  amb.reiniciar = async () => { await amb.srv.fechar(); await amb.subir(); };
  amb.encerrar = async () => { await amb.srv.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); };
  amb.navegador = () => {
    const jar = {};
    return async function req(metodo, url, corpo) {
      const headers = { Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
      if (corpo !== undefined) headers['Content-Type'] = 'application/json';
      const r = await fetch(amb.base + url, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); jar[k] = v; }
      return { status: r.status, dados: await r.json().catch(() => null) };
    };
  };
  amb.entrar = async (nome, senha, papel) => {
    const n = amb.navegador();
    const r = ok(await n('POST', '/api/entrar', { login: nome, senha }));
    if (papel) assert.equal(r.destino, '/' + papel);
    return n;
  };
  return amb;
}
const ok = (r) => { assert.ok(r.status === 200, `esperado 200, veio ${r.status}: ${JSON.stringify(r.dados)}`); return r.dados; };
let seq = 0;
const idem = () => 'idem-' + (++seq) + '-' + Date.now();

// Banco no formato da versão 4, com duas pessoas e uma sessão aberta, para ensaiar a migração.
function criarVersao4(arquivo) {
  const { DatabaseSync } = require('node:sqlite');
  const { SCHEMA, migrar, hashPin } = require('../src/db');
  const db = new DatabaseSync(arquivo);
  db.exec(SCHEMA);
  migrar(db, arquivo, 4);
  const t = new Date().toISOString();
  const ins = db.prepare('INSERT INTO equipe (nome, papel, pin_hash, criado_em) VALUES (?,?,?,?)');
  ins.run('Marta', 'gestor', hashPin('1234'), t);
  ins.run('João Lima', 'garcom', hashPin('9999'), t);
  db.prepare("INSERT INTO mesas (id, token, lugares, identificador, criada_em) VALUES (1, 't1', 4, '01', ?)").run(t);
  db.prepare("INSERT INTO sessoes (token, tipo, equipe_id, criada_em, expira_em) VALUES ('antiga', 'equipe', 1, ?, ?)").run(t, new Date(Date.now() + 3600e3).toISOString());
  db.close();
}

module.exports = { ambienteDeTeste, criarVersao4, ok, idem };
