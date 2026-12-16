'use strict';
// Etapa 1: cadastro de mesas e equipe, pedido iniciado pelo garçom, duas mesas novas
// com garçons diferentes em paralelo, contagem física do caixa e Pix tardio.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ambienteDeTeste, ok, idem } = require('./ajuda');

const amb = ambienteDeTeste();
test.before(amb.subir);
test.after(amb.encerrar);

let gestor, ana, diego, cozinha, g0, prod, mesa21, mesa22, mesa23, diegoId, anaId;
const tokenDe = (m) => m.link.split('/m/')[1];

test('gestão cadastra mesas e equipe; regras de unicidade e permissões', async () => {
  gestor = await amb.entrar('Marta', '1234', 'gestor');
  cozinha = await amb.entrar('Carlos', '4444', 'cozinha');
  ana = await amb.entrar('Ana', '2222', 'garcom');
  ok(await gestor('POST', '/api/gestor/mesas', { identificador: '21', lugares: 4 }));
  ok(await gestor('POST', '/api/gestor/mesas', { identificador: '22', lugares: 6, pode_unir: false }));
  ok(await gestor('POST', '/api/gestor/mesas', { identificador: 'Varanda 1', lugares: 2 }));
  assert.equal((await gestor('POST', '/api/gestor/mesas', { identificador: '21', lugares: 2 })).status, 409, 'identificador único');
  assert.equal((await gestor('POST', '/api/gestor/mesas', { identificador: '', lugares: 2 })).status, 400);
  assert.equal((await cozinha('POST', '/api/gestor/mesas', { identificador: '30', lugares: 2 })).status, 403, 'cozinha não cadastra mesa');

  const d = ok(await gestor('POST', '/api/gestor/equipe', { nome: 'Diego', papel: 'garcom', pin: '5555' }));
  diegoId = d.id;
  assert.equal((await gestor('POST', '/api/gestor/equipe', { nome: 'diego', papel: 'garcom', pin: '5555' })).status, 409, 'nome único');
  assert.equal((await gestor('POST', '/api/gestor/equipe', { nome: 'Eva', papel: 'garcom', pin: '12' })).status, 400, 'PIN curto');
  diego = await amb.entrar('Diego', '5555', 'garcom');

  await amb.reiniciar();
  g0 = ok(await gestor('GET', '/api/gestor'));
  mesa21 = g0.mesas.find((m) => m.identificador === '21');
  mesa22 = g0.mesas.find((m) => m.identificador === '22');
  assert.ok(mesa21 && mesa22, 'mesas persistem após reinício');
  assert.equal(mesa22.pode_unir, false);
  assert.equal(mesa22.lugares, 6);
  anaId = g0.equipe.find((e) => e.nome === 'Ana').id;
  assert.ok(g0.equipe.find((e) => e.nome === 'Diego').ativo);
  prod = Object.fromEntries(g0.produtos.map((p) => [p.nome, p]));
});

test('turno com fundos; dois garçons atendem duas mesas novas ao mesmo tempo com pedidos iniciados no tablet', async () => {
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: { [anaId]: 10000, [diegoId]: 10000 } }));
  const vAna = ok(await ana('GET', '/api/garcom'));
  assert.ok(vAna.cardapio.length > 0, 'garçom recebe o cardápio para montar pedido');
  assert.ok(vAna.mesas.some((m) => m.id === mesa21.id) && vAna.mesas.some((m) => m.id === mesa22.id), 'mesas novas aparecem para o salão');

  const [pa, pd] = await Promise.all([
    ana('POST', `/api/garcom/mesas/${mesa21.id}/pedidos`, { itens: [{ produto_id: prod['Costela na brasa'].id, qtd: 1 }, { produto_id: prod['Suco de laranja'].id, qtd: 1 }], observacao: 'mesa 21', idem: 'ana-1' }),
    diego('POST', `/api/garcom/mesas/${mesa22.id}/pedidos`, { itens: [{ produto_id: prod['Burger da casa'].id, qtd: 1 }, { produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: 'diego-1' }),
  ]);
  const p21 = ok(pa).pedidoId, p22 = ok(pd).pedidoId;
  assert.equal(ok(await ana('POST', `/api/garcom/mesas/${mesa21.id}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: 'ana-1' })).pedidoId, p21, 'toque repetido não duplica');

  // Mesa 21: R$ 40 em dinheiro (nota de 50) + R$ 40 no cartão de teste
  const din = ok(await ana('POST', `/api/garcom/pedidos/${p21}/dinheiro`, { entregue: 5000, idem: idem() }));
  assert.equal(din.troco, 0, 'nota de 50 para saldo de 80: recebe 50, sem troco');
  // corrigindo o cenário: ela queria pagar 40 em dinheiro. O sistema registra o que foi entregue.
  assert.equal(din.saldo, 3000);
  assert.equal((await ana('POST', `/api/garcom/pedidos/${p21}/cartao`, { valor: 9000, idem: idem() })).status, 409, 'cartão acima do saldo é recusado');
  const cart = ok(await ana('POST', `/api/garcom/pedidos/${p21}/cartao`, { valor: 3000, autorizacao: '123456', idem: idem() }));
  assert.equal(cart.quitou, true);
  assert.match(cart.recebimento.referencia, /^CARTAOTESTE-/);

  // Mesa 22: Pix gerado pelo garçom no tablet
  const pix = ok(await diego('POST', `/api/garcom/pedidos/${p22}/pix`, { valor: 4700 }));
  ok(await diego('POST', `/api/provedor-teste/pix/${pix.tentativa.referencia}/confirmar`));

  const fila = ok(await cozinha('GET', '/api/cozinha')).tarefas;
  assert.deepEqual(fila.map((t) => `${t.mesa}:${t.nome}`).sort(), ['Mesa 21:Costela na brasa', 'Mesa 22:Burger da casa']);
  const entregas = ok(await diego('GET', '/api/garcom')).entregas;
  assert.deepEqual(entregas.map((t) => `${t.mesa}:${t.nome}`).sort(), ['Mesa 21:Suco de laranja', 'Mesa 22:Refrigerante lata']);

  const mesas = ok(await ana('GET', '/api/garcom')).mesas;
  const m21 = mesas.find((m) => m.id === mesa21.id), m22 = mesas.find((m) => m.id === mesa22.id);
  assert.equal(m21.pedidos.length, 1); assert.equal(m22.pedidos.length, 1);
  assert.equal(m21.pedidos[0].garcom, 'Ana'); assert.equal(m22.pedidos[0].garcom, 'Diego');
  assert.equal(m21.pedidos[0].origem, 'garcom');

  // Mesa 08 continua funcionando ao lado (regressão rápida)
  const m08 = g0.mesas.find((m) => m.identificador === '08');
  const cli = amb.navegador();
  const p8 = ok(await cli('POST', `/api/mesa/${tokenDe(m08)}/pedidos`, { itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: 'c8' })).pedidoId;
  const pix8 = ok(await cli('POST', `/api/mesa/${tokenDe(m08)}/pedidos/${p8}/pix`, { valor: 800 }));
  ok(await cli('POST', `/api/provedor-teste/pix/${pix8.tentativa.referencia}/confirmar`));
  assert.equal(ok(await cli('GET', `/api/mesa/${tokenDe(m08)}`)).pedidos[0].status, 'pago');
});

test('caixa: R$ 140 esperados e R$ 130 contados mostram R$ 10 a menos; conferência exige justificativa', async () => {
  // Ana: fundo 100 + 50 em dinheiro = 150. Para chegar ao exemplo de 140, a gestão retira 10 para troco de outro caixa.
  ok(await gestor('POST', '/api/gestor/caixa/movimento', { garcomId: anaId, tipo: 'sangria', valor: 1000, motivo: 'Troco emprestado ao bar' }));
  let meu = ok(await ana('GET', '/api/garcom')).caixa;
  assert.equal(meu.esperado, 14000);
  const contagem = ok(await ana('POST', '/api/garcom/caixa/contar', { contado: 13000 }));
  assert.equal(contagem.diferenca, -1000);
  const rel = ok(await gestor('GET', '/api/gestor')).turno;
  const cAna = rel.caixas.find((c) => c.nome === 'Ana');
  assert.equal(cAna.esperado, 14000); assert.equal(cAna.contado, 13000); assert.equal(cAna.diferenca, -1000); assert.equal(cAna.situacao, 'a_conferir');
  const sem = await gestor('POST', '/api/gestor/caixa/conferir', { garcomId: anaId });
  assert.equal(sem.status, 400);
  assert.match(sem.dados.erro, /R\$ 10,00 a menos/);
  assert.equal((await gestor('POST', '/api/gestor/turno/fechar')).status, 409, 'não fecha com caixa a conferir');
  ok(await gestor('POST', '/api/gestor/caixa/conferir', { garcomId: anaId, justificativa: 'Troco dado a mais na mesa 21, conferido com a Ana' }));
  // Diego: fundo 100, recebeu só Pix; conta 100
  ok(await diego('POST', '/api/garcom/caixa/contar', { contado: 10000 }));
  ok(await gestor('POST', '/api/gestor/caixa/conferir', { garcomId: diegoId }));
  // Bruno tinha fundo 0 e não usou o caixa: não bloqueia
  const r2 = ok(await gestor('GET', '/api/gestor')).turno;
  assert.equal(r2.dinheiro, 5000); assert.equal(r2.cartao, 3000); assert.equal(r2.pix, 4700 + 800);
  const cAna2 = r2.caixas.find((c) => c.nome === 'Ana');
  assert.equal(cAna2.conferido_por, 'Marta');
  assert.match(cAna2.justificativa, /Troco/);
});

let pedidoCancelado, refCancelado, pedidoAberto, refAberto, turno1;
test('Pix tardio: pedido cancelado e turno fechado, sem outro turno aberto', async () => {
  ok(await gestor('POST', '/api/gestor/mesas', { identificador: '23', lugares: 4 }));
  mesa23 = ok(await gestor('GET', '/api/gestor')).mesas.find((m) => m.identificador === '23');
  const cliA = amb.navegador(), cliB = amb.navegador();
  pedidoCancelado = ok(await cliA('POST', `/api/mesa/${tokenDe(mesa23)}/pedidos`, { itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: 'a' })).pedidoId;
  refCancelado = ok(await cliA('POST', `/api/mesa/${tokenDe(mesa23)}/pedidos/${pedidoCancelado}/pix`, { valor: 800 })).tentativa.referencia;
  ok(await ana('POST', `/api/garcom/pedidos/${pedidoCancelado}/cancelar`));
  pedidoAberto = ok(await cliB('POST', `/api/mesa/${tokenDe(mesa23)}/pedidos`, { itens: [{ produto_id: prod['Água sem gás'].id, qtd: 1 }], idem: 'b' })).pedidoId;
  refAberto = ok(await cliB('POST', `/api/mesa/${tokenDe(mesa23)}/pedidos/${pedidoAberto}/pix`, { valor: 500 })).tentativa.referencia;

  const antes = ok(await gestor('GET', '/api/gestor')).turno;
  turno1 = antes.turno.id;
  ok(await gestor('POST', '/api/gestor/turno/fechar'));
  const foto = ok(await gestor('GET', `/api/gestor/turnos/${turno1}`));

  const conf = ok(await gestor('POST', `/api/provedor-teste/pix/${refCancelado}/confirmar`));
  assert.equal(conf.ajuste, 'pix_tardio_cancelado');
  ok(await gestor('POST', `/api/provedor-teste/pix/${refCancelado}/confirmar`)); // repetida
  const depois = ok(await gestor('GET', `/api/gestor/turnos/${turno1}`));
  assert.equal(depois.bruto, foto.bruto, 'fotografia do fechamento não muda');
  assert.equal(depois.lancamentos.length, foto.lancamentos.length);
  assert.equal(depois.ajustesPosteriores.length, 1, 'ajuste posterior aparece à parte');
  assert.equal(depois.ajustesPosteriores[0].pedido_id, pedidoCancelado);
  const g = ok(await gestor('GET', '/api/gestor'));
  assert.equal(g.ajustes.length, 1, 'gestão vê o crédito pendente');
  assert.equal(g.ajustes[0].pedido_status, 'cancelado');
  assert.equal((await gestor('POST', `/api/gestor/ajustes/${g.ajustes[0].id}`, { tratamento: 'estornar' })).status, 400, 'tratamento exige justificativa');
  ok(await gestor('POST', `/api/gestor/ajustes/${g.ajustes[0].id}`, { tratamento: 'estornar', justificativa: 'Cliente pagou após cancelamento; devolver pelo provedor' }));
  const resolvido = ok(await gestor('GET', `/api/gestor/turnos/${turno1}`)).ajustesPosteriores[0];
  assert.equal(resolvido.status, 'resolvido'); assert.equal(resolvido.resolvido_por, 'Marta'); assert.ok(resolvido.estorno.referencia.startsWith('ESTORNO-TESTE-'));
  assert.equal(ok(await gestor('GET', '/api/gestor')).ajustes.length, 0);
});

test('Pix tardio com outro turno aberto: crédito entra em ajuste no turno novo, fora das vendas', async () => {
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: {} }));
  const conf = ok(await gestor('POST', `/api/provedor-teste/pix/${refAberto}/confirmar`));
  assert.equal(conf.ajuste, 'pix_tardio_turno_fechado');
  const t2 = ok(await gestor('GET', '/api/gestor')).turno;
  assert.notEqual(t2.turno.id, turno1);
  assert.equal(t2.bruto, 0, 'ajuste não conta como venda do turno novo');
  assert.equal(t2.emAjuste, 500);
  assert.equal(t2.ajustes.length, 1);
  assert.equal(ok(await cozinha('GET', '/api/cozinha')).tarefas.filter((t) => t.pedido_id === pedidoAberto).length, 0, 'não libera preparo de turno encerrado');
  const a = ok(await gestor('GET', '/api/gestor')).ajustes[0];
  ok(await gestor('POST', `/api/gestor/ajustes/${a.id}`, { tratamento: 'manter', justificativa: 'Água entregue na mesa; manter o valor' }));
  const t2b = ok(await gestor('GET', '/api/gestor')).turno;
  assert.equal(t2b.ajustes[0].tratamento, 'manter');
  // cancelado com turno aberto
  const cli = amb.navegador();
  const pid = ok(await cli('POST', `/api/mesa/${tokenDe(mesa21)}/pedidos`, { itens: [{ produto_id: prod['Água sem gás'].id, qtd: 1 }], idem: 'x' })).pedidoId;
  const ref = ok(await cli('POST', `/api/mesa/${tokenDe(mesa21)}/pedidos/${pid}/pix`, { valor: 500 })).tentativa.referencia;
  ok(await ana('POST', `/api/garcom/pedidos/${pid}/cancelar`));
  assert.equal(ok(await gestor('POST', `/api/provedor-teste/pix/${ref}/confirmar`)).ajuste, 'pix_tardio_cancelado');
  const t2c = ok(await gestor('GET', '/api/gestor')).turno;
  assert.equal(t2c.bruto, 0);
  assert.equal(t2c.divergencias.length, 1);
});

test('desativar pessoa revoga a sessão; mesas inativas e link renovado', async () => {
  ok(await gestor('PATCH', `/api/gestor/equipe/${diegoId}`, { ativo: false }));
  assert.equal((await diego('GET', '/api/garcom')).status, 401, 'tablet do Diego perde acesso na próxima operação');
  assert.equal((await gestor('POST', '/api/entrar', { login: 'Diego', senha: '5555' })).status, 401);
  ok(await gestor('PATCH', `/api/gestor/equipe/${diegoId}`, { ativo: true, pin: '7777' }));
  const d2 = await amb.entrar('Diego', '7777', 'garcom');
  ok(await d2('GET', '/api/garcom'));
  ok(await gestor('POST', `/api/gestor/equipe/${diegoId}/revogar`));
  assert.equal((await d2('GET', '/api/garcom')).status, 401);
  const marta = ok(await gestor('GET', '/api/gestor')).equipe.find((e) => e.nome === 'Marta');
  assert.equal((await gestor('PATCH', `/api/gestor/equipe/${marta.id}`, { ativo: false })).status, 409, 'não desativa a si mesmo');

  // Mesa 21 está ocupada: não desativa
  assert.equal((await gestor('PATCH', `/api/gestor/mesas/${mesa21.id}`, { ativa: false })).status, 409);
  const varanda = ok(await gestor('GET', '/api/gestor')).mesas.find((m) => m.identificador === 'Varanda 1');
  ok(await gestor('PATCH', `/api/gestor/mesas/${varanda.id}`, { ativa: false }));
  const cli = amb.navegador();
  assert.equal((await cli('GET', `/api/mesa/${tokenDe(varanda)}`)).status, 410);
  ok(await gestor('PATCH', `/api/gestor/mesas/${varanda.id}`, { ativa: true, lugares: 3 }));
  ok(await gestor('POST', `/api/gestor/mesas/${varanda.id}/novo-link`));
  assert.equal((await cli('GET', `/api/mesa/${tokenDe(varanda)}`)).status, 404, 'link antigo deixa de valer');
  const nova = ok(await gestor('GET', '/api/gestor')).mesas.find((m) => m.identificador === 'Varanda 1');
  assert.equal(ok(await cli('GET', `/api/mesa/${tokenDe(nova)}`)).mesa.nome, 'Mesa Varanda 1');
  const aud = ok(await gestor('GET', '/api/gestor/auditoria'));
  assert.ok(aud.some((a) => a.acao === 'sessoes_revogadas') && aud.some((a) => a.acao === 'caixa_conferido'));
});
