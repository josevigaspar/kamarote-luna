'use strict';
// Etapa 6: configurações do restaurante, lista de pedidos e números do painel do dia.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ambienteDeTeste, ok, idem } = require('./ajuda');

const amb = ambienteDeTeste();
let marta, ana;
test.before(() => amb.subir());
test.after(() => amb.encerrar());

test('configurações: a gestão salva os dados da casa, o público vê só o que interessa e valores errados são recusados', async () => {
  marta = await amb.entrar('marta', '1234', 'gestor');
  ana = await amb.entrar('ana', '2222', 'garcom');
  const visitante = amb.navegador();
  assert.equal(ok(await visitante('GET', '/api/info')).loja.nome, 'Kamarote Luna');
  ok(await marta('PATCH', '/api/gestor/politicas', { loja_nome: '  Casa   Fictícia ', loja_documento: '00.000.000/0001-91', loja_telefone: '(11) 4000-0000', loja_endereco: 'Rua de Teste, 10', loja_cidade: 'São Paulo, SP', loja_horario: 'Terça a domingo' }));
  const info = ok(await visitante('GET', '/api/info'));
  assert.deepEqual(info.loja, { nome: 'Casa Fictícia', telefone: '(11) 4000-0000', endereco: 'Rua de Teste, 10, São Paulo, SP', horario: 'Terça a domingo' });
  for (const errado of [{ loja_nome: '' }, { loja_documento: '123' }, { loja_email: 'sem-arroba' }, { loja_cep: '1' }, { loja_horario: 'x'.repeat(121) }]) assert.equal((await marta('PATCH', '/api/gestor/politicas', errado)).status, 400, JSON.stringify(errado));
  assert.equal((await ana('PATCH', '/api/gestor/politicas', { loja_nome: 'Outra' })).status, 403);
  const g = ok(await marta('GET', '/api/gestor'));
  assert.equal(g.politicas.find((p) => p.chave === 'loja_nome').valor, 'Casa Fictícia');
  assert.ok(g.politicas.every((p) => p.grupo));
});

test('pedidos e painel do dia: lista, filtros e totais conferem com o que foi vendido', async () => {
  const g = ok(await marta('GET', '/api/gestor'));
  ok(await marta('POST', '/api/gestor/turno/abrir', { fundos: Object.fromEntries(g.garcons.map((x) => [x.id, 10000])) }));
  const [a, b] = g.produtos.filter((p) => p.disponivel && !p.esgotado), [m1, m2] = g.mesas;
  const lancar = (m, p, qtd) => ana('POST', `/api/garcom/mesas/${m.id}/pedidos`, { itens: [{ produto_id: p.id, qtd, observacao: '' }], observacao: '', idem: idem() });
  const p1 = ok(await lancar(m1, a, 2)).pedidoId, p2 = ok(await lancar(m2, b, 1)).pedidoId;
  ok(await ana('POST', `/api/garcom/pedidos/${p1}/dinheiro`, { entregue: a.preco * 2, idem: idem() }));
  ok(await ana('POST', `/api/garcom/pedidos/${p2}/cancelar`));
  const lista = async (q) => ok(await marta('GET', '/api/gestor/pedidos' + q));
  const todos = await lista('');
  assert.equal(todos.quantidade, 2); assert.equal(todos.total, a.preco * 2, 'cancelado não soma');
  assert.deepEqual((await lista('?situacao=pago')).pedidos.map((p) => p.id), [p1]);
  assert.deepEqual((await lista('?situacao=cancelado')).pedidos.map((p) => [p.id, p.saldo]), [[p2, 0]]);
  assert.deepEqual((await lista('?busca=' + p1)).pedidos.map((p) => p.id).includes(p1), true);
  assert.equal((await lista('?canal=retirada')).quantidade, 0);
  assert.equal((await marta('GET', '/api/gestor/pedidos?de=2026-02-02&ate=2026-02-01')).status, 400);
  assert.equal((await ana('GET', '/api/gestor/pedidos')).status, 403);
  const o = ok(await marta('GET', '/api/gestor')).operacao;
  assert.equal(o.pedidosNoTurno.n, 1); assert.equal(o.pedidosNoTurno.valor, a.preco * 2); assert.equal(o.canceladosNoTurno, 1);
  assert.deepEqual({ ...o.maisVendidos[0] }, { nome: a.nome, qtd: 2, valor: a.preco * 2 });
});
