'use strict';
// Cópias de segurança do banco (VACUUM INTO) e restauração conferida. Nada é apagado: o banco substituído também vira cópia.
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const pastaDe = (arquivo) => path.join(path.dirname(arquivo), 'copias');
const carimbo = () => new Date().toISOString().replace(/[:.]/g, '-');

function gravarCopia(db, arquivo, rotulo) {
  const pasta = pastaDe(arquivo);
  fs.mkdirSync(pasta, { recursive: true });
  const nome = `${path.basename(arquivo, '.db')}-${rotulo}-${carimbo()}.db`;
  db.exec(`VACUUM INTO '${path.join(pasta, nome).replace(/'/g, "''")}'`);
  return nome;
}

function listarCopias(arquivo) {
  const pasta = pastaDe(arquivo);
  if (!fs.existsSync(pasta)) return [];
  return fs.readdirSync(pasta).filter((n) => n.endsWith('.db')).map((n) => {
    const st = fs.statSync(path.join(pasta, n));
    return { nome: n, data: st.mtime.toISOString(), tamanho: st.size };
  }).sort((a, b) => (a.data < b.data ? 1 : -1));
}

// Confere se o arquivo é um banco do Kamarote íntegro. Devolve um resumo.
function conferir(arquivoCopia) {
  const db = new DatabaseSync(arquivoCopia, { readOnly: true });
  try {
    const ok = db.prepare('PRAGMA integrity_check').get();
    if (Object.values(ok)[0] !== 'ok') throw new Error('A cópia está corrompida: ' + Object.values(ok)[0]);
    const v = db.prepare("SELECT valor FROM config WHERE chave = 'versao_esquema'").get();
    const n = (t) => { try { return db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n; } catch { return null; } };
    return { versao: v ? Number(v.valor) : 1, pedidos: n('pedidos'), recebimentos: n('recebimentos'), turnos: n('turnos'), mesas: n('mesas') };
  } catch (e) {
    if (/no such table/.test(e.message)) throw new Error('O arquivo não é um banco do Kamarote.');
    throw e;
  } finally { db.close(); }
}

// Restaura: confere a cópia, guarda o banco atual em copias/ e coloca a cópia no lugar. O sistema deve estar parado.
function restaurar(arquivo, nomeCopia) {
  const origem = path.isAbsolute(nomeCopia) ? nomeCopia : path.join(pastaDe(arquivo), path.basename(nomeCopia));
  if (!fs.existsSync(origem)) throw new Error('Cópia não encontrada: ' + origem);
  const resumo = conferir(origem);
  let guardado = null;
  if (fs.existsSync(arquivo)) {
    const atual = new DatabaseSync(arquivo);
    try { guardado = gravarCopia(atual, arquivo, 'antes-de-restaurar'); } finally { atual.close(); }
  }
  for (const ext of ['-wal', '-shm']) if (fs.existsSync(arquivo + ext)) fs.rmSync(arquivo + ext);
  fs.copyFileSync(origem, arquivo);
  return { resumo, guardado };
}

module.exports = { gravarCopia, listarCopias, conferir, restaurar };

if (require.main === module) {
  const nome = process.argv[2];
  const ensaio = process.argv.includes('--ensaio');
  const arquivo = process.env.KL_DB || path.join(__dirname, '..', 'dados', ensaio ? 'ensaio.db' : 'kamarote.db');
  if (!nome) {
    console.log('Uso: npm run restaurar -- <arquivo-da-copia.db>\n\nCópias disponíveis (mais recente primeiro):');
    for (const c of listarCopias(arquivo)) console.log(`  ${c.nome}  (${new Date(c.data).toLocaleString('pt-BR')})`);
    process.exit(0);
  }
  try {
    const { resumo, guardado } = restaurar(arquivo, nome);
    console.log(`Cópia conferida e restaurada em ${arquivo}`);
    console.log(`  versão ${resumo.versao} · ${resumo.mesas} mesas · ${resumo.turnos} turnos · ${resumo.pedidos} pedidos · ${resumo.recebimentos} recebimentos`);
    if (guardado) console.log(`O banco que estava em uso foi guardado como copias/${guardado}`);
    console.log('Agora abra o sistema com: npm start');
  } catch (e) { console.error('Não restaurei: ' + e.message); process.exit(1); }
}
