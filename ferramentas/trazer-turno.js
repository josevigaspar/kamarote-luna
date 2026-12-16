'use strict';
// Traz o turno aberto da demonstração para a hora atual, mantendo os intervalos entre os acontecimentos.
// Assim os pedidos fictícios não aparecem com horas de atraso. Pode rodar com o sistema ligado.
// Só funciona se o turno aberto tiver vindo de dados-ficticios.js. Valores, saldos e turnos fechados não mudam.
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { gravarCopia } = require('../src/copias');

const arquivo = process.argv[2] || path.join(__dirname, '..', 'dados', 'kamarote.db');
const db = new DatabaseSync(arquivo);
db.exec('PRAGMA busy_timeout = 5000');
const sair = (texto) => { console.log(texto); db.close(); process.exit(0); };

const turno = db.prepare('SELECT * FROM turnos WHERE fechado_em IS NULL').get();
if (!turno) sair('Não há turno aberto. Abra um turno na Gestão.');
const DO_TURNO = `SELECT id FROM pedidos WHERE turno_id = ${turno.id}`;
const FICTICIOS = `${DO_TURNO} AND idem LIKE 'ficticio-%'`;
if (!db.prepare(`SELECT COUNT(*) AS n FROM (${FICTICIOS})`).get().n) sair('O turno aberto não tem pedidos fictícios. Nada foi alterado.');

const ALVOS = [
  ['turnos', ['aberto_em'], `id = ${turno.id}`],
  ['pedidos', ['criado_em', 'quitado_em', 'previsao_em', 'retirado_em'], `turno_id = ${turno.id}`],
  ['recebimentos', ['criado_em'], `turno_id = ${turno.id}`],
  ['estornos', ['criado_em'], `turno_id = ${turno.id}`],
  ['ajustes', ['criado_em', 'resolvido_em'], `turno_id = ${turno.id}`],
  ['caixas', ['contado_em', 'conferido_em'], `turno_id = ${turno.id}`],
  ['caixa_movimentos', ['criado_em'], `caixa_id IN (SELECT id FROM caixas WHERE turno_id = ${turno.id})`],
  ['tentativas', ['criada_em', 'confirmada_em'], `pedido_id IN (${DO_TURNO})`],
  ['tarefas', ['liberada_em', 'atualizada_em'], `pedido_id IN (${DO_TURNO})`],
  ['retirada_historico', ['quando', 'previsao_em'], `pedido_id IN (${DO_TURNO})`],
  ['estoque_movimentos', ['quando'], `pedido_id IN (${DO_TURNO})`],
  ['ocupacoes', ['aberta_em', 'encerrada_em'], `aberta_em >= '${turno.aberto_em}'`],
  ['chamados', ['criado_em', 'assumido_em', 'concluido_em'], `criado_em >= '${turno.aberto_em}'`],
  ['contas', ['criado_em'], `recebimento_id IN (SELECT id FROM recebimentos WHERE turno_id = ${turno.id})`],
  // No histórico, só as linhas dos pedidos fictícios acompanham.
  ['auditoria', ['quando'], `objeto IN (SELECT '#' || printf('%04d', id) FROM (${FICTICIOS}))`],
];
const ultimo = Math.max(...ALVOS.filter(([t]) => ['pedidos', 'tarefas', 'chamados', 'ocupacoes'].includes(t)).flatMap(([t, colunas, onde]) =>
  colunas.filter((c) => c !== 'previsao_em').map((c) => Date.parse(db.prepare(`SELECT MAX(${c}) AS m FROM ${t} WHERE ${onde}`).get().m || turno.aberto_em))));
const segundos = Math.floor((Date.now() - ultimo) / 1000);
if (Math.abs(segundos) < 300) sair('O turno já está na hora atual. Nada foi alterado.');

const copia = arquivo === ':memory:' ? null : gravarCopia(db, arquivo, 'antes-de-trazer-turno');
const dia = (ms) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const dias = Math.round((dia(Date.now()) - dia(ultimo)) / 86400000);
db.exec('BEGIN IMMEDIATE');
try {
  for (const [tabela, colunas, onde] of ALVOS.slice().reverse()) {
    const novos = colunas.map((c) => `${c} = CASE WHEN ${c} IS NULL THEN NULL ELSE strftime('%Y-%m-%dT%H:%M:%fZ', ${c}, '${segundos} seconds') END`);
    db.exec(`UPDATE ${tabela} SET ${novos.join(', ')} WHERE ${onde}`);
  }
  if (dias) db.exec(`UPDATE contas SET vencimento = date(vencimento, '${dias} days') WHERE status = 'aberta' AND recebimento_id IN (SELECT id FROM recebimentos WHERE turno_id = ${turno.id})`);
  db.exec('COMMIT');
} catch (e) { db.exec('ROLLBACK'); throw e; }
sair(`Pronto. O turno ${turno.id} foi trazido para agora. Cópia de segurança: ${copia}. Atualize as telas abertas com F5.`);
