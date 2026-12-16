'use strict';
// Etapa 3: compra de bebidas com dívida ao fornecedor, venda baixando estoque, pagamento da compra,
// conciliação da venda com taxa e repasse, ficha técnica com custo, relatórios até o lançamento e o pedido.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ambienteDeTeste, ok, idem } = require('./ajuda');
const { local, somaMin } = require('../src/modulos/reservas');

const amb = ambienteDeTeste();
test.before(amb.subir);
test.after(amb.encerrar);

let gestor, ana, bruno, cliente, prod, ins, anaId, brunoId, forn, mesa;
const hoje = () => local().slice(0, 10);
const insumo = async (nome) => ok(await gestor('GET', '/api/gestor/estoque')).insumos.find((i) => i.nome === nome);

test('estoque simples dos dados iniciais virou insumo com ficha 1:1 e o cardápio mostra o saldo', async () => {
  gestor = await amb.entrar('Marta', '1234', 'gestor');
  ana = await amb.entrar('Ana', '2222', 'garcom');
  bruno = await amb.entrar('Bruno', '3333', 'garcom');
  cliente = amb.navegador();
  const g = ok(await gestor('GET', '/api/gestor'));
  prod = Object.fromEntries(g.produtos.map((p) => [p.nome, p]));
  anaId = g.equipe.find((e) => e.nome === 'Ana').id;
  brunoId = g.equipe.find((e) => e.nome === 'Bruno').id;
  mesa = g.mesas.find((m) => m.identificador === '08');
  ins = await insumo('Refrigerante lata');
  assert.equal(ins.estoque, 40);
  assert.equal(prod['Refrigerante lata'].estoque, 40, 'cardápio calcula o saldo pelo insumo');
  assert.equal(prod['Refrigerante lata'].porInsumos, true);
  const f = ok(await gestor('GET', `/api/gestor/produtos/${prod['Refrigerante lata'].id}/ficha`));
  assert.equal(f.linhas[0].quantidade, 1);
  assert.equal((await gestor('PATCH', '/api/gestor/produtos/' + prod['Refrigerante lata'].id, { estoque: 5 })).status, 409, 'estoque por ficha não se edita no produto');
});

test('compra de 24 latas a prazo: entra no estoque com custo e gera a dívida com o fornecedor', async () => {
  forn = ok(await gestor('POST', '/api/gestor/fornecedores', { nome: 'Distribuidora Fictícia', documento: '00.000.000/0001-00' }));
  assert.equal((await gestor('POST', '/api/gestor/fornecedores', { nome: 'distribuidora fictícia' })).status, 409);
  assert.equal((await ana('POST', '/api/gestor/compras', {})).status, 403, 'garçom não registra compra');
  const venc = somaMin(local(), 15 * 1440).slice(0, 10);
  const c = ok(await gestor('POST', '/api/gestor/compras', { fornecedor_id: forn.id, nota: '1234', data: hoje(), vencimento: venc, itens: [{ insumo_id: ins.id, quantidade: 24, custo_total: 7200 }], idem: 'compra-1' }));
  assert.equal(ok(await gestor('POST', '/api/gestor/compras', { fornecedor_id: forn.id, data: hoje(), vencimento: venc, itens: [{ insumo_id: ins.id, quantidade: 24, custo_total: 7200 }], idem: 'compra-1' })).id, c.id, 'compra não duplica');
  const i = await insumo('Refrigerante lata');
  assert.equal(i.estoque, 64);
  assert.equal(i.custo_medio, 112.5, 'custo médio: 40 sem custo + 24 a R$ 3,00 = R$ 1,125 por lata');
  const fin = ok(await gestor('GET', '/api/gestor/financeiro?tipo=pagar'));
  const conta = fin.contas.find((x) => x.compra_id === c.id);
  assert.equal(conta.valor, 7200);
  assert.equal(conta.vencimento, venc);
  assert.equal(conta.fornecedor, 'Distribuidora Fictícia');
  assert.equal(fin.resumo.pagarAberto, 7200);
  const mov = ok(await gestor('GET', `/api/gestor/insumos/${ins.id}/movimentos`)).movimentos[0];
  assert.equal(mov.tipo, 'compra');
  assert.equal(mov.compra_id, c.id, 'movimento físico aponta para a compra');
  assert.equal(mov.fornecedor, 'Distribuidora Fictícia');
});

let pedidoCartao;
test('venda de uma lata no cartão de teste baixa uma unidade, guarda o custo e cria a conta a receber com taxa', async () => {
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: { [anaId]: 5000, [brunoId]: 5000 } }));
  pedidoCartao = ok(await ana('POST', `/api/garcom/mesas/${mesa.id}/pedidos`, { itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: idem() })).pedidoId;
  assert.equal((await insumo('Refrigerante lata')).estoque, 63, 'saída no lançamento do pedido');
  ok(await ana('POST', `/api/garcom/pedidos/${pedidoCartao}/cartao`, { valor: 800, autorizacao: 'A1', idem: idem() }));
  const conc = ok(await gestor('GET', `/api/gestor/pedidos/${pedidoCartao}/conciliacao`));
  assert.equal(conc.estoque.length, 1);
  assert.equal(conc.estoque[0].quantidade, -1);
  assert.equal(conc.estoque[0].custo, 113, 'custo da lata vendida pelo custo médio');
  const rec = conc.recebimentos[0];
  assert.equal(rec.meio, 'cartao');
  assert.equal(rec.conta_status, 'aberta');
  assert.equal(rec.taxa, 24, '2,99% de R$ 8,00 (taxa fictícia configurável)');
  assert.equal(rec.liquido, 776);
  assert.equal(rec.vencimento, somaMin(local(), 30 * 1440).slice(0, 10));
});

test('cancelar pedido devolve o insumo; esgotado deixa de ser vendido; ficha técnica com dois insumos calcula custo e margem', async () => {
  const p = ok(await bruno('POST', `/api/garcom/mesas/${mesa.id}/pedidos`, { itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 3 }], idem: idem() })).pedidoId;
  assert.equal((await insumo('Refrigerante lata')).estoque, 60);
  ok(await bruno('POST', `/api/garcom/pedidos/${p}/cancelar`));
  assert.equal((await insumo('Refrigerante lata')).estoque, 63, 'cancelamento devolve');
  const tipos = ok(await gestor('GET', `/api/gestor/pedidos/${p}/conciliacao`)).estoque.map((m) => m.tipo);
  assert.deepEqual(tipos, ['venda', 'cancelamento']);

  const pao = ok(await gestor('POST', '/api/gestor/insumos', { nome: 'Pão de hambúrguer', unidade: 'un', estoque: 2, estoque_minimo: 5 }));
  const carne = ok(await gestor('POST', '/api/gestor/insumos', { nome: 'Blend bovino', unidade: 'g', estoque: 1000 }));
  ok(await gestor('POST', '/api/gestor/compras', { fornecedor_id: forn.id, data: hoje(), vencimento: hoje(), itens: [{ insumo_id: carne.id, quantidade: 1000, custo_total: 4000 }], pagoAgora: { meio: 'pix', referencia: 'comprovante fictício' } }));
  const burger = prod['Burger da casa'].id;
  ok(await gestor('PUT', `/api/gestor/produtos/${burger}/ficha`, { linhas: [{ insumo_id: pao.id, quantidade: 1 }, { insumo_id: carne.id, quantidade: 180 }] }));
  const f = ok(await gestor('GET', `/api/gestor/produtos/${burger}/ficha`));
  assert.equal(f.custo, 360, '180 g × R$ 0,02 (média de 1000 g sem custo + 1000 g a R$ 40)');
  assert.equal(f.disponivel, 2, 'limitado pelo pão');
  assert.ok(f.margem > 0);
  let card = ok(await gestor('GET', '/api/gestor')).produtos.find((x) => x.id === burger);
  assert.equal(card.estoque, 2);
  assert.ok((await insumo('Pão de hambúrguer')).abaixo, 'alerta de estoque mínimo');
  assert.equal((await ana('POST', `/api/garcom/mesas/${mesa.id}/pedidos`, { itens: [{ produto_id: burger, qtd: 3 }], idem: idem() })).status, 409, 'não vende além do insumo');
  ok(await ana('POST', `/api/garcom/mesas/${mesa.id}/pedidos`, { itens: [{ produto_id: burger, qtd: 2 }], idem: idem() }));
  card = ok(await cliente('GET', '/api/mesa/' + mesa.link.split('/m/')[1])).cardapio.find((x) => x.id === burger);
  assert.equal(card.esgotado, true, 'cliente vê esgotado');
  assert.equal(card.podeVender, false);
  const r = await cliente('POST', `/api/mesa/${mesa.link.split('/m/')[1]}/pedidos`, { itens: [{ produto_id: burger, qtd: 1 }], idem: idem() });
  assert.equal(r.status, 409);
  assert.match(r.dados.erro, /esgotou/);
  ok(await gestor('POST', `/api/gestor/insumos/${pao.id}/ajuste`, { contado: 10, motivo: 'Inventário de teste' }));
  assert.equal((await gestor('POST', `/api/gestor/insumos/${pao.id}/ajuste`, { contado: 9, motivo: '' })).status, 400, 'ajuste exige motivo');
  assert.equal((await insumo('Pão de hambúrguer')).estoque, 10);
});

test('pagar a compra baixa a dívida; repasse do cartão concilia a venda sem criar outra', async () => {
  let fin = ok(await gestor('GET', '/api/gestor/financeiro?tipo=pagar'));
  const conta = fin.contas.find((x) => x.valor === 7200);
  ok(await gestor('POST', `/api/gestor/contas/${conta.id}/baixar`, { meio: 'transferencia', referencia: 'TED fictícia' }));
  assert.equal((await gestor('POST', `/api/gestor/contas/${conta.id}/baixar`, { meio: 'transferencia' })).status, 409, 'baixa única');
  fin = ok(await gestor('GET', '/api/gestor/financeiro?tipo=pagar&status=baixada'));
  assert.ok(fin.contas.some((x) => x.id === conta.id && x.baixado_por_nome === 'Marta'));
  assert.equal(fin.resumo.pagarAberto, 0);
  const compras = ok(await gestor('GET', '/api/gestor/estoque')).compras;
  assert.equal(compras.find((c) => c.conta_id === conta.id).conta_status, 'baixada');

  const antes = ok(await gestor('GET', '/api/gestor')).turno.bruto;
  fin = ok(await gestor('GET', '/api/gestor/financeiro?tipo=receber'));
  const prev = fin.resumo.repasses.find((r) => r.meio === 'cartao');
  assert.equal(prev.bruto, 800);
  assert.equal(prev.liquido, 776);
  const rep = ok(await gestor('POST', '/api/gestor/repasses', { meio: 'cartao', ids: prev.ids, recebido: 776, referencia: 'extrato fictício' }));
  assert.equal(rep.diferenca, 0);
  assert.equal((await gestor('POST', '/api/gestor/repasses', { meio: 'cartao', ids: prev.ids, recebido: 776 })).status, 409, 'não concilia duas vezes');
  const conc = ok(await gestor('GET', `/api/gestor/pedidos/${pedidoCartao}/conciliacao`));
  assert.equal(conc.recebimentos[0].conta_status, 'baixada');
  assert.equal(conc.recebimentos[0].repasse_id, rep.id);
  assert.equal(conc.recebimentos.length, 1, 'continua uma única venda');
  assert.equal(ok(await gestor('GET', '/api/gestor')).turno.bruto, antes, 'repasse não muda as vendas');
  const manual = ok(await gestor('POST', '/api/gestor/contas', { tipo: 'pagar', descricao: 'Conta de luz (fictícia)', valor: 35000, vencimento: hoje(), categoria: 'Despesas fixas' }));
  ok(await gestor('POST', `/api/gestor/contas/${manual.id}/cancelar`, { motivo: 'Lançada em duplicidade' }));
  assert.equal((await gestor('POST', `/api/gestor/contas/${conc.recebimentos[0].conta_id}/cancelar`, { motivo: 'teste' })).status, 409);
});

test('relatório por período, canal, meio e garçom desce até o lançamento e o pedido', async () => {
  const tok = mesa.link.split('/m/')[1];
  const p2 = ok(await cliente('POST', `/api/mesa/${tok}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() })).pedidoId;
  const pix = ok(await cliente('POST', `/api/mesa/${tok}/pedidos/${p2}/pix`, { valor: prod['Suco de laranja'].preco, idem: idem() }));
  ok(await cliente('POST', `/api/provedor-teste/pix/${pix.tentativa.referencia}/confirmar`));
  const bur = ok(await gestor('GET', '/api/gestor')).turno.aguardando[0];
  ok(await bruno('POST', `/api/garcom/pedidos/${bur.pedido_id}/dinheiro`, { entregue: 10000, idem: idem() }));
  const ret = ok(await bruno('POST', '/api/garcom/retirada', { nome: 'Balcão', itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 2 }], idem: idem() }));
  ok(await bruno('POST', `/api/garcom/pedidos/${ret.pedidoId}/dinheiro`, { entregue: 1600, idem: idem() }));

  const r = ok(await gestor('GET', `/api/gestor/relatorio?de=${hoje()}&ate=${hoje()}`));
  const esperado = 800 + prod['Suco de laranja'].preco + 2 * prod['Burger da casa'].preco + 1600;
  assert.equal(r.totais.bruto, esperado);
  assert.equal(r.totais.pedidos, 4);
  assert.deepEqual(r.porMeio.map((m) => m.chave).sort(), ['cartao', 'dinheiro', 'pix']);
  assert.equal(r.porCanal.find((c) => c.chave === 'retirada').valor, 1600);
  assert.equal(r.porGarcom.find((g) => g.chave === 'cliente').valor, prod['Suco de laranja'].preco, 'celular do cliente separado');
  assert.ok(r.totais.cmv > 0, 'custo dos insumos vendidos aparece');
  assert.equal(r.totais.margem, r.totais.bruto - r.totais.taxas - r.totais.cmv);
  const soBruno = ok(await gestor('GET', `/api/gestor/relatorio?de=${hoje()}&garcom=${brunoId}`));
  assert.equal(soBruno.totais.bruto, 2 * prod['Burger da casa'].preco + 1600);
  const soRetirada = ok(await gestor('GET', `/api/gestor/relatorio?de=${hoje()}&canal=retirada&meio=dinheiro`));
  assert.equal(soRetirada.lancamentos.length, 1);
  const l = soRetirada.lancamentos[0];
  assert.equal(l.mesa.startsWith('Retirada'), true);
  const det = ok(await gestor('GET', '/api/gestor/lancamentos/' + l.id));
  assert.equal(det.pedido.id, ret.pedidoId, 'lançamento abre o pedido');
  const conc = ok(await gestor('GET', `/api/gestor/pedidos/${ret.pedidoId}/conciliacao`));
  assert.equal(conc.estoque[0].quantidade, -2, 'pedido mostra a saída física');
  const ontem = somaMin(local(), -1440).slice(0, 10);
  assert.equal(ok(await gestor('GET', `/api/gestor/relatorio?de=${ontem}&ate=${ontem}`)).totais.bruto, 0, 'filtro de período');
  assert.equal((await gestor('GET', `/api/gestor/relatorio?de=${hoje()}&ate=${ontem}`)).status, 400);
});

test('dados persistem após reiniciar e o caixa do turno fecha com tudo conciliado', async () => {
  await amb.reiniciar();
  assert.equal((await insumo('Refrigerante lata')).estoque, 61);
  const fin = ok(await gestor('GET', '/api/gestor/financeiro?tipo=receber&status=baixada'));
  assert.ok(fin.contas.length >= 1);
  for (const [n, g] of [[anaId, ana], [brunoId, bruno]]) { void n; const c = ok(await g('GET', '/api/garcom')).caixa; ok(await g('POST', '/api/garcom/caixa/contar', { contado: c.esperado })); }
  for (const id of [anaId, brunoId]) ok(await gestor('POST', '/api/gestor/caixa/conferir', { garcomId: id, justificativa: '' }));
  ok(await gestor('POST', '/api/gestor/turno/fechar'));
});
