'use strict';
// Etapa 5: login único, perfis, conta do cliente, caixa, cartão de teste no celular,
// cozinha por pedido, horários de reserva, relatório exportado e migração de um banco da versão 4.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { ambienteDeTeste, ok, idem } = require('./ajuda');
const { abrir, confereHash } = require('../src/db');

const amb = ambienteDeTeste();
let marta, ana, bruno, carlos, lia, g0, prod, ids, token1, token2;

test.before(() => amb.subir());
test.after(() => amb.encerrar());

const pagar = async (nav, pid, valor, tk = token1, meio = 'pix') => {
  const t = ok(await nav('POST', `/api/mesa/${tk}/pedidos/${pid}/pix`, { valor, meio, idem: idem() })).tentativa;
  ok(await nav('POST', `/api/provedor-teste/${meio}/${t.referencia}/confirmar`));
};

test('uma entrada para todos os perfis: cada pessoa cai na sua área e só alcança o que recebeu', async () => {
  marta = await amb.entrar('marta', '1234', 'gestor');
  ana = await amb.entrar('Ana', '2222', 'garcom');
  bruno = await amb.entrar('bruno', '3333', 'garcom');
  carlos = await amb.entrar('carlos', '4444', 'cozinha');
  lia = await amb.entrar('lia', '6666', 'caixa');
  const acesso = { gestor: [marta], caixa: [marta, lia], garcom: [marta, ana], cozinha: [marta, carlos] };
  for (const [area, pode] of Object.entries(acesso)) {
    for (const n of [marta, ana, carlos, lia]) assert.equal((await n('GET', '/api/' + area)).status, pode.includes(n) ? 200 : 403, area);
    assert.equal((await amb.navegador()('GET', '/api/' + area)).status, 401);
  }
  g0 = ok(await marta('GET', '/api/gestor'));
  prod = Object.fromEntries(g0.produtos.map((p) => [p.nome, p]));
  ids = Object.fromEntries(g0.equipe.map((e) => [e.nome, e.id]));
  [token1, token2] = g0.mesas.slice(0, 2).map((m) => m.caminho.slice(3));
});

test('páginas: sem sessão vai para Entrar e volta; sem perfil vai para a própria área', async () => {
  const ir = (url, cookie) => fetch(amb.base + url, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });
  assert.equal((await ir('/gestor')).headers.get('location'), '/entrar?voltar=%2Fgestor');
  const l = await fetch(amb.base + '/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'ana', senha: '2222' }) });
  const ck = l.headers.getSetCookie()[0];
  assert.match(ck, /HttpOnly; SameSite=Lax/);
  assert.equal((await ir('/gestor', ck.split(';')[0])).headers.get('location'), '/garcom');
  assert.equal((await ir('/garcom', ck.split(';')[0])).status, 200);
  const token = ck.split(';')[0].split('=')[1];
  assert.equal(amb.srv.db.prepare('SELECT COUNT(*) AS n FROM sessoes WHERE token = ?').get(token).n, 0, 'o banco não guarda o token da sessão');
});

test('outro site não age com a sessão aberta', async () => {
  const r = await fetch(amb.base + '/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'http://outro.exemplo' }, body: '{}' });
  assert.equal(r.status, 403);
});

test('senha errada tem resposta única e limite por aparelho', async () => {
  const n = amb.navegador();
  const inexistente = await n('POST', '/api/entrar', { login: 'fulano', senha: 'x' });
  const errada = await n('POST', '/api/entrar', { login: 'lia', senha: 'x' });
  assert.equal(inexistente.status, 401);
  assert.deepEqual(inexistente.dados, errada.dados, 'não revela se a conta existe');
  for (let i = 0; i < 4; i++) await n('POST', '/api/entrar', { login: 'lia', senha: 'x' + i });
  assert.equal((await n('POST', '/api/entrar', { login: 'lia', senha: '6666' })).status, 429, 'bloqueia mesmo com a senha certa');
  ok(await lia('GET', '/api/caixa'));
  amb.srv.db.exec('DELETE FROM acesso_falhas');
});

test('pessoa com dois perfis, senha provisória e exigência de senha na gestão', async () => {
  assert.equal((await marta('POST', '/api/gestor/equipe', { nome: 'Rafa Souza', perfis: ['gestor'], senha: '1234' })).status, 400, 'gestão não aceita PIN curto');
  const r = ok(await marta('POST', '/api/gestor/equipe', { nome: 'Rafa Souza', perfis: ['garcom', 'caixa'], papel: 'caixa', senha: '7070', trocar_senha: true }));
  assert.equal(r.login, 'rafa.souza');
  const rafa = amb.navegador();
  assert.equal(ok(await rafa('POST', '/api/entrar', { login: 'rafa.souza', senha: '7070' })).destino, '/conta?trocar=1');
  assert.equal((await rafa('GET', '/api/caixa')).status, 403, 'antes de trocar a senha não opera');
  const outro = amb.navegador();
  ok(await outro('POST', '/api/entrar', { login: 'rafa.souza', senha: '7070' }));
  assert.equal((await rafa('POST', '/api/conta/senha', { atual: '0000', nova: '8080' })).status, 400);
  assert.equal(ok(await rafa('POST', '/api/conta/senha', { atual: '7070', nova: '8080' })).destino, '/caixa');
  ok(await rafa('GET', '/api/caixa')); ok(await rafa('GET', '/api/garcom'));
  assert.equal((await outro('GET', '/api/conta')).status, 401, 'trocar a senha encerra os outros aparelhos');
  ok(await marta('PATCH', `/api/gestor/equipe/${r.id}`, { perfis: ['garcom'] }));
  assert.equal((await rafa('GET', '/api/garcom')).status, 401, 'mudar perfil encerra a sessão');
  assert.equal((await marta('PATCH', `/api/gestor/equipe/${r.id}`, { perfis: ['garcom', 'gestor'] })).status, 400, 'dar gestão exige senha forte');
  assert.equal((await marta('PATCH', `/api/gestor/equipe/${ids.Marta}`, { perfis: ['garcom'] })).status, 409);
  ok(await marta('PATCH', `/api/gestor/equipe/${r.id}`, { ativo: false }));
});

test('conta do cliente: cadastro, pedido e reserva ligados à conta, exclusão sem perder a venda', async () => {
  ok(await marta('POST', '/api/gestor/turno/abrir', { fundos: { [ids.Ana]: 10000, [ids.Lia]: 20000 } }));
  const c = amb.navegador();
  const dados = { nome: 'Cliente Teste', telefone: '(11) 90000-0001', email: 'Cliente@Exemplo.test', senha: 'ficticia-1' };
  assert.equal((await c('POST', '/api/cadastro', { ...dados, senha: '1234' })).status, 400);
  assert.equal(ok(await c('POST', '/api/cadastro', dados)).destino, '/conta');
  assert.equal((await amb.navegador()('POST', '/api/cadastro', dados)).status, 409);
  for (const a of ['gestor', 'caixa', 'garcom', 'cozinha']) assert.equal((await c('GET', '/api/' + a)).status, 403);
  const p = ok(await c('POST', `/api/mesa/${token1}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() }));
  const amanha = new Date(Date.now() + 86400000); const dia = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, '0')}-${String(amanha.getDate()).padStart(2, '0')}`;
  const h = ok(await c('GET', `/api/reservas/disponibilidade?dia=${dia}&pessoas=2`)).horarios.find((x) => x.livre);
  ok(await c('POST', '/api/reservas', { nome: 'Cliente Teste', telefone: '11900000001', pessoas: 2, inicio: h.inicio, idem: idem() }));
  let conta = ok(await c('GET', '/api/conta'));
  assert.equal(conta.pedidos.length, 1); assert.equal(conta.reservas.length, 1);
  assert.ok(!JSON.stringify(conta).includes('hash'));
  const outro = amb.navegador();
  assert.equal(ok(await outro('POST', '/api/entrar', { login: 'cliente@exemplo.test', senha: 'ficticia-1' })).destino, '/conta');
  const cli = ok(await marta('GET', '/api/gestor/clientes'))[0];
  const { senha } = ok(await marta('POST', `/api/gestor/clientes/${cli.id}/senha`));
  assert.equal((await outro('GET', '/api/conta')).status, 401);
  ok(await outro('POST', '/api/entrar', { login: '11 90000-0001', senha }));
  ok(await outro('POST', '/api/conta/senha', { atual: senha, nova: 'ficticia-2' }));
  ok(await outro('POST', '/api/conta/excluir', { senha: 'ficticia-2' }));
  assert.equal((await outro('GET', '/api/conta')).status, 401);
  const b = amb.srv.db.prepare('SELECT nome, telefone, email FROM clientes WHERE id = ?').get(cli.id);
  assert.deepEqual({ ...b }, { nome: 'Conta excluída', telefone: null, email: null });
  assert.equal(amb.srv.db.prepare('SELECT cliente_id FROM pedidos WHERE id = ?').get(p.pedidoId).cliente_id, null);
  ok(await ana('POST', `/api/garcom/pedidos/${p.pedidoId}/cancelar`));
});

test('cartão de teste no celular: recusado não cobra nada, aprovado quita e vira conta a receber', async () => {
  const c = amb.navegador();
  const p = ok(await c('POST', `/api/mesa/${token1}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() })).pedidoId;
  const valor = prod['Suco de laranja'].preco;
  const t = ok(await c('POST', `/api/mesa/${token1}/pedidos/${p}/pix`, { valor, meio: 'cartao', idem: idem() })).tentativa;
  assert.match(t.referencia, /^CARTAOTESTE-/);
  ok(await c('POST', `/api/provedor-teste/cartao/${t.referencia}/recusar`));
  let v = ok(await c('GET', `/api/mesa/${token1}`)).pedidos[0];
  assert.deepEqual(v.recusa, { meio: 'cartao', valor }); assert.equal(v.pago, 0); assert.equal(v.pix, null);
  assert.equal((await c('POST', `/api/provedor-teste/cartao/${t.referencia}/confirmar`)).status, 409, 'recusada não vira paga');
  await pagar(c, p, valor, token1, 'cartao');
  v = ok(await c('GET', `/api/mesa/${token1}`)).pedidos[0];
  assert.equal(v.status, 'pago'); assert.equal(v.recebimentos[0].meio, 'cartao'); assert.equal(v.recusa, null);
  const rec = ok(await marta('GET', `/api/gestor/pedidos/${p}/conciliacao`));
  assert.equal(rec.recebimentos[0].conta_status, 'aberta');
  assert.ok(rec.historico.some((h) => h.acao === 'cartao_teste_recusado') && rec.historico.some((h) => h.acao === 'pedido_quitado'));
});

test('cozinha: observação por item e o pedido inteiro avança de uma vez', async () => {
  const b = prod['Burger da casa'];
  const p = ok(await ana('POST', '/api/garcom/mesas/2/pedidos', { idem: idem(), itens: [{ produto_id: b.id, qtd: 1, observacao: 'sem cebola' }, { produto_id: b.id, qtd: 1 }, { produto_id: prod['Batata rústica'].id, qtd: 1 }] })).pedidoId;
  const mesa = ok(await ana('GET', '/api/garcom')).mesas.find((m) => m.id === 2);
  ok(await ana('POST', `/api/garcom/pedidos/${p}/dinheiro`, { entregue: mesa.faltaPagar, idem: idem() }));
  const fila = () => carlos('GET', '/api/cozinha').then((r) => ok(r).tarefas.filter((t) => t.pedido_id === p));
  let t = await fila();
  assert.equal(t.length, 3); assert.equal(t.filter((x) => x.item_obs === 'sem cebola').length, 1);
  assert.equal((await ana('POST', `/api/cozinha/pedidos/${p}`, { status: 'em_preparo' })).status, 403);
  assert.equal(ok(await carlos('POST', `/api/cozinha/pedidos/${p}`, { status: 'em_preparo' })).itens, 3);
  assert.equal(ok(await carlos('POST', `/api/cozinha/pedidos/${p}`, { status: 'em_preparo' })).repetido, true);
  const op = ok(await marta('GET', '/api/gestor')).operacao;
  assert.equal(op.pedidos.find((x) => x.id === p).com, 'Cozinha');
  ok(await carlos('POST', `/api/cozinha/pedidos/${p}`, { status: 'pronto' }));
  t = await fila();
  assert.ok(t.every((x) => x.status === 'pronto'));
});

test('chamado pode ser transferido por quem está com ele', async () => {
  const ch = ok(await amb.navegador()('POST', `/api/mesa/${token2}/chamados`, { tipo: 'ajuda' })).chamadoId;
  ok(await ana('POST', `/api/garcom/chamados/${ch}/assumir`));
  assert.equal((await bruno('POST', `/api/garcom/chamados/${ch}/transferir`, { para: ids.Bruno })).status, 409);
  ok(await ana('POST', `/api/garcom/chamados/${ch}/transferir`, { para: ids.Bruno }));
  assert.ok(ok(await bruno('GET', '/api/garcom')).chamados.find((c) => c.id === ch).meu);
  ok(await bruno('POST', `/api/garcom/chamados/${ch}/concluir`));
});

test('caixa recebe na própria gaveta e só confere outras com autorização da gestão', async () => {
  const p = ok(await ana('POST', '/api/garcom/mesas/3/pedidos', { idem: idem(), itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }] })).pedidoId;
  const v = ok(await lia('GET', '/api/caixa'));
  assert.equal(v.abertos.find((x) => x.id === p).mesa, 'Mesa 03'); assert.equal(v.caixas.length, 0);
  assert.equal(ok(await lia('POST', `/api/caixa/pedidos/${p}/dinheiro`, { entregue: 1000, idem: idem() })).troco, 200);
  assert.equal(ok(await lia('GET', '/api/caixa')).caixa.esperado, 20800);
  const contado = ok(await ana('GET', '/api/garcom')).caixa.esperado;
  ok(await ana('POST', '/api/garcom/caixa/contar', { contado }));
  assert.equal((await lia('POST', '/api/caixa/conferir', { garcomId: ids.Ana })).status, 403);
  ok(await marta('PATCH', '/api/gestor/politicas', { caixa_pode_conferir: true }));
  ok(await lia('POST', '/api/caixa/conferir', { garcomId: ids.Ana }));
  ok(await lia('POST', '/api/caixa/caixa/contar', { contado: 20800 }));
  assert.equal((await lia('POST', '/api/caixa/conferir', { garcomId: ids.Lia })).status, 403, 'ninguém confere a própria gaveta');
});

test('relatório: hora e categoria somam o mesmo total; busca, turno e CSV seguem os filtros', async () => {
  const r = ok(await marta('GET', '/api/gestor/relatorio'));
  const soma = (l) => l.reduce((a, x) => a + x.valor, 0);
  assert.equal(soma(r.porHora), r.totais.bruto); assert.equal(soma(r.porCategoria), r.totais.bruto);
  assert.equal(r.vendido, r.totais.bruto + r.aReceber);
  const b = ok(await marta('GET', '/api/gestor/relatorio?busca=Mesa 03'));
  assert.equal(b.totais.bruto, 800); assert.equal(b.vendido, null);
  assert.equal(ok(await marta('GET', '/api/gestor/relatorio?turno=999')).totais.lancamentos, 0);
  assert.equal((await ana('GET', '/api/gestor/relatorio.csv')).status, 403);
  const l = await fetch(amb.base + '/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'marta', senha: '1234' }) });
  const resp = await fetch(amb.base + '/api/gestor/relatorio.csv?busca=Mesa%2003', { headers: { Cookie: l.headers.getSetCookie()[0].split(';')[0] } });
  assert.match(resp.headers.get('content-type'), /text\/csv/);
  const linhas = Buffer.from(await resp.arrayBuffer()).toString('utf8').split('\r\n').filter(Boolean);
  assert.ok(linhas[0].startsWith('﻿Data;Hora;')); assert.equal(linhas.length, 2); assert.match(linhas[1], /Mesa 03;Dinheiro;Recebimento;8,00;0,00;Lia;/);
});

test('fechar o turno grava uma cópia de segurança', async () => {
  ok(await marta('POST', '/api/gestor/caixa/conferir', { garcomId: ids.Lia }));
  const f = ok(await marta('POST', '/api/gestor/turno/fechar'));
  assert.ok(fs.existsSync(path.join(amb.pasta, 'copias', f.copia)));
});

test('banco da versão 4 migra com cópia, sem perder cadastros, e o mesmo PIN continua valendo', () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kamarote-v4-'));
  const arquivo = path.join(pasta, 'antigo.db');
  // Recria o formato da versão 4 a partir do esquema guardado no próprio código.
  const { criarVersao4 } = require('./ajuda');
  criarVersao4(arquivo);
  const db = abrir(arquivo);
  try {
    assert.equal(db.prepare("SELECT valor FROM config WHERE chave = 'versao_esquema'").get().valor, '5');
    const jo = db.prepare("SELECT * FROM equipe WHERE nome = 'João Lima'").get();
    assert.equal(jo.login, 'joao.lima'); assert.ok(confereHash('9999', jo.pin_hash));
    assert.equal(db.prepare('SELECT papel FROM equipe_perfis WHERE equipe_id = ?').get(jo.id).papel, 'garcom');
    assert.equal(db.prepare('SELECT revogada FROM sessoes WHERE token = ?').get('antiga').revogada, 1);
    assert.equal(db.prepare('SELECT ambiente FROM mesas LIMIT 1').get().ambiente, 'Salão');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM equipe').get().n, 2, 'não cria pessoas num banco existente');
    assert.equal(db.prepare('PRAGMA foreign_key_check').all().length, 0);
    const copias = fs.readdirSync(path.join(pasta, 'copias'));
    assert.equal(copias.length, 1);
    const c = new DatabaseSync(path.join(pasta, 'copias', copias[0]), { readOnly: true });
    assert.equal(c.prepare("SELECT valor FROM config WHERE chave = 'versao_esquema'").get().valor, '4'); c.close();
  } finally { db.close(); fs.rmSync(pasta, { recursive: true, force: true }); }
});
