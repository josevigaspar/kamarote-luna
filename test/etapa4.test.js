'use strict';
// Etapa 4: estorno de pedido pago ligado ao caixa, contas e estoque; QR impresso das mesas;
// cópia de segurança e restauração conferida; repetição após queda de conexão não duplica.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ambienteDeTeste, ok, idem } = require('./ajuda');
const { gerarQR } = require('../src/qr');
const { restaurar, conferir } = require('../src/copias');

const amb = ambienteDeTeste();
test.before(amb.subir);
test.after(amb.encerrar);

let gestor, ana, bruno, cozinha, prod, anaId, brunoId, m1, m2;
const insumo = async (nome) => ok(await gestor('GET', '/api/gestor/estoque')).insumos.find((i) => i.nome === nome);

test('preparação: turno aberto e duas mesas novas em operação', async () => {
  gestor = await amb.entrar('Marta', '1234', 'gestor');
  ana = await amb.entrar('Ana', '2222', 'garcom');
  bruno = await amb.entrar('Bruno', '3333', 'garcom');
  cozinha = await amb.entrar('Carlos', '4444', 'cozinha');
  const g = ok(await gestor('GET', '/api/gestor'));
  prod = Object.fromEntries(g.produtos.map((p) => [p.nome, p]));
  anaId = g.equipe.find((e) => e.nome === 'Ana').id;
  brunoId = g.equipe.find((e) => e.nome === 'Bruno').id;
  m1 = ok(await gestor('POST', '/api/gestor/mesas', { identificador: '21', lugares: 4 }));
  m2 = ok(await gestor('POST', '/api/gestor/mesas', { identificador: '22', lugares: 2 }));
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: { [anaId]: 5000, [brunoId]: 5000 } }));
});

let pDin, pCartao;
test('estorno de pedido pago em dinheiro: sai da gaveta do garçom, cancela o pedido, some da cozinha e devolve o estoque', async () => {
  const lata = await insumo('Refrigerante lata');
  pDin = ok(await ana('POST', `/api/garcom/mesas/${m1.id}/pedidos`, { itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 2 }, { produto_id: prod['Burger da casa'].id, qtd: 1 }], idem: idem() })).pedidoId;
  ok(await ana('POST', `/api/garcom/pedidos/${pDin}/dinheiro`, { entregue: 10000, idem: idem() }));
  assert.ok(ok(await cozinha('GET', '/api/cozinha')).tarefas.some((t) => t.pedido_id === pDin), 'burger foi para a cozinha');
  const esperadoAntes = ok(await ana('GET', '/api/garcom')).caixa.esperado;
  const relAntes = ok(await gestor('GET', '/api/gestor/relatorio'));

  assert.equal((await ana('POST', `/api/gestor/pedidos/${pDin}/estornar`, { motivo: 'cliente desistiu' })).status, 403, 'garçom não estorna');
  const pv = ok(await gestor('GET', `/api/gestor/pedidos/${pDin}/estorno`));
  assert.equal(pv.recebimentos.length, 1);
  assert.match(pv.recebimentos[0].efeito, /gaveta de Ana/);
  assert.equal(pv.sugerirDevolverEstoque, true, 'nada preparado ainda');
  assert.equal((await gestor('POST', `/api/gestor/pedidos/${pDin}/estornar`, { motivo: '' })).status, 400, 'estorno exige motivo');
  const chave = idem();
  const e = ok(await gestor('POST', `/api/gestor/pedidos/${pDin}/estornar`, { motivo: 'Cliente desistiu antes do preparo', devolverEstoque: true, idem: chave }));
  assert.equal(e.total, pv.total);
  assert.match(e.estornos[0].referencia, /^ESTORNO-TESTE-/, 'estorno identificado como teste');
  assert.equal(ok(await gestor('POST', `/api/gestor/pedidos/${pDin}/estornar`, { motivo: 'Cliente desistiu antes do preparo', devolverEstoque: true, idem: chave })).repetido, true, 'toque repetido não estorna duas vezes');
  assert.equal((await gestor('POST', `/api/gestor/pedidos/${pDin}/estornar`, { motivo: 'de novo, outra chave' })).status, 409);

  const caixa = ok(await ana('GET', '/api/garcom')).caixa;
  assert.equal(caixa.esperado, esperadoAntes - pv.total, 'devolução sai da gaveta');
  assert.ok(caixa.movimentos.some((m) => m.tipo === 'sangria' && /estorno/.test(m.motivo)));
  assert.ok(!ok(await cozinha('GET', '/api/cozinha')).tarefas.some((t) => t.pedido_id === pDin), 'cozinha não prepara pedido estornado');
  assert.equal((await insumo('Refrigerante lata')).estoque, lata.estoque, 'insumos devolvidos');

  const rel = ok(await gestor('GET', '/api/gestor/relatorio'));
  assert.equal(rel.totais.bruto, relAntes.totais.bruto, 'a venda original continua registrada');
  assert.equal(rel.totais.estornos, pv.total, 'o estorno aparece separado');
  assert.equal(rel.totais.liquido, rel.totais.bruto - rel.totais.estornos - rel.totais.taxas);
  const conc = ok(await gestor('GET', `/api/gestor/pedidos/${pDin}/conciliacao`));
  assert.equal(conc.pedido.status, 'cancelado');
  assert.equal(conc.estornos.length, 1);
  assert.equal(conc.estornos[0].por_nome, 'Marta');
  // Mesa pode ser liberada: pedido estornado não deixa pendência.
  ok(await ana('POST', `/api/garcom/mesas/${m1.id}/liberar`));
});

test('estorno no cartão com conta em aberto cancela a conta a receber; depois do repasse vira conta a pagar', async () => {
  pCartao = ok(await bruno('POST', `/api/garcom/mesas/${m2.id}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() })).pedidoId;
  ok(await bruno('POST', `/api/garcom/pedidos/${pCartao}/cartao`, { valor: prod['Suco de laranja'].preco, autorizacao: 'X1', idem: idem() }));
  let conc = ok(await gestor('GET', `/api/gestor/pedidos/${pCartao}/conciliacao`));
  const contaId = conc.recebimentos[0].conta_id;
  ok(await gestor('POST', `/api/gestor/pedidos/${pCartao}/estornar`, { motivo: 'Cobrança em duplicidade (teste)' }));
  conc = ok(await gestor('GET', `/api/gestor/pedidos/${pCartao}/conciliacao`));
  assert.equal(conc.recebimentos[0].conta_status, 'cancelada', 'operadora não vai repassar');
  const fin = ok(await gestor('GET', '/api/gestor/financeiro?tipo=receber&status=cancelada'));
  assert.ok(fin.contas.some((c) => c.id === contaId));

  // Pix já repassado: o estorno vira conta a pagar.
  const p3 = ok(await bruno('POST', `/api/garcom/mesas/${m2.id}/pedidos`, { itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: idem() })).pedidoId;
  ok(await bruno('POST', `/api/garcom/pedidos/${p3}/cartao`, { valor: prod['Refrigerante lata'].preco, autorizacao: 'X2', idem: idem() }));
  const prev = ok(await gestor('GET', '/api/gestor/financeiro?tipo=receber')).resumo.repasses.find((r) => r.meio === 'cartao');
  ok(await gestor('POST', '/api/gestor/repasses', { meio: 'cartao', ids: prev.ids, recebido: prev.liquido }));
  const pv = ok(await gestor('GET', `/api/gestor/pedidos/${p3}/estorno`));
  assert.match(pv.recebimentos[0].efeito, /conta a pagar/);
  ok(await gestor('POST', `/api/gestor/pedidos/${p3}/estornar`, { motivo: 'Lata vencida (teste)' }));
  const pagar = ok(await gestor('GET', '/api/gestor/financeiro?tipo=pagar'));
  assert.ok(pagar.contas.some((c) => c.categoria === 'Estornos' && c.valor === prod['Refrigerante lata'].preco));
  // Pedido ainda não pago se cancela normalmente; o garçom recebe a orientação de estorno quando já pago.
  const p4 = ok(await bruno('POST', `/api/garcom/mesas/${m2.id}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() })).pedidoId;
  ok(await bruno('POST', `/api/garcom/pedidos/${p4}/cartao`, { valor: prod['Suco de laranja'].preco, autorizacao: 'X3', idem: idem() }));
  const r = await bruno('POST', `/api/garcom/pedidos/${p4}/cancelar`);
  assert.equal(r.status, 409);
  assert.match(r.dados.erro, /estorno/);
});

test('queda de conexão: o mesmo envio repetido depois da volta não duplica pedido nem pagamento', async () => {
  const chave = idem();
  const corpo = { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: chave };
  const [a, b] = await Promise.all([ana('POST', `/api/garcom/mesas/${m1.id}/pedidos`, corpo), ana('POST', `/api/garcom/mesas/${m1.id}/pedidos`, corpo)]);
  assert.equal(ok(a).pedidoId, ok(b).pedidoId);
  const pg = idem();
  const [x, y] = await Promise.all([ana('POST', `/api/garcom/pedidos/${ok(a).pedidoId}/dinheiro`, { entregue: 2000, idem: pg }), ana('POST', `/api/garcom/pedidos/${ok(a).pedidoId}/dinheiro`, { entregue: 2000, idem: pg })]);
  ok(x); ok(y);
  const conc = ok(await gestor('GET', `/api/gestor/pedidos/${ok(a).pedidoId}/conciliacao`));
  assert.equal(conc.recebimentos.length, 1);
});

test('folha de QR das mesas: só para a gestão, um cartão por mesa ativa, com o link certo', async () => {
  const sem = await fetch(amb.base + '/gestor/qr', { redirect: 'manual' });
  assert.equal(sem.status, 302, 'sem login vai para a entrada da equipe');
  const g = ok(await gestor('GET', '/api/gestor'));
  const ativas = g.mesas.filter((m) => m.ativa);
  // Reaproveita o cookie da gestão.
  const login = await fetch(amb.base + '/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ login: 'marta', senha: '1234' }) });
  const cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const html = await (await fetch(amb.base + '/gestor/qr', { headers: { Cookie: cookie } })).text();
  assert.equal((html.match(/<svg /g) || []).length, ativas.length);
  const m21 = ativas.find((m) => m.identificador === '21');
  const tok = m21.link.split('/m/')[1];
  const link = html.match(new RegExp(`(http://[^<]+/m/${tok})`))[1];
  const caminho = gerarQR(link).modulos.flatMap((linha, y) => linha.map((v, x) => (v ? `M${x + 4},${y + 4}h1v1h-1z` : ''))).join('');
  assert.ok(html.includes(`d="${caminho}"`), 'o desenho impresso é o QR do link da Mesa 21');
  const so = await (await fetch(amb.base + `/gestor/qr?mesa=${m21.id}`, { headers: { Cookie: cookie } })).text();
  assert.equal((so.match(/<svg /g) || []).length, 1, 'reimprimir uma mesa só');
});

test('cópia de segurança e restauração conferida: nada se perde, o banco substituído também fica guardado', async () => {
  assert.equal((await ana('POST', '/api/gestor/copias')).status, 403);
  const c = ok(await gestor('POST', '/api/gestor/copias'));
  const lista = ok(await gestor('GET', '/api/gestor/copias'));
  assert.ok(lista.copias.some((x) => x.nome === c.nome));
  const pedidosNaCopia = conferir(path.join(path.dirname(amb.arquivo), 'copias', c.nome)).pedidos;
  // Depois da cópia, mais um pedido.
  ok(await ana('POST', `/api/garcom/mesas/${m1.id}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() }));
  const falso = path.join(path.dirname(amb.arquivo), 'copias', 'falso.db');
  fs.writeFileSync(falso, 'isto não é um banco');
  await amb.srv.fechar();
  assert.throws(() => restaurar(amb.arquivo, 'falso.db'), 'arquivo inválido é recusado');
  assert.throws(() => restaurar(amb.arquivo, 'nao-existe.db'));
  const r = restaurar(amb.arquivo, c.nome);
  assert.equal(r.resumo.pedidos, pedidosNaCopia);
  assert.match(r.guardado, /antes-de-restaurar/);
  assert.ok(conferir(path.join(path.dirname(amb.arquivo), 'copias', r.guardado)).pedidos === pedidosNaCopia + 1, 'o banco substituído foi guardado com o pedido extra');
  await amb.subir();
  gestor = await amb.entrar('Marta', '1234', 'gestor');
  const conc = ok(await gestor('GET', `/api/gestor/pedidos/${pDin}/conciliacao`));
  assert.equal(conc.estornos.length, 1, 'restaurado com o histórico');
  const t = ok(await gestor('GET', '/api/gestor')).turno;
  assert.ok(t, 'turno continua aberto após restaurar');
});
