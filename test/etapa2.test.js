'use strict';
// Etapa 2: reservas com mesas unidas, solicitação concorrente, mesas de evento e retirada com previsão.
const test = require('node:test');
const assert = require('node:assert/strict');
const { ambienteDeTeste, ok, idem } = require('./ajuda');
const { local, somaMin } = require('../src/modulos/reservas');

const amb = ambienteDeTeste();
test.before(amb.subir);
test.after(amb.encerrar);

let gestor, ana, bruno, cozinha, prod, mesas = {}, anaId, brunoId;
const amanha = (hhmm) => somaMin(local(), 24 * 60).slice(0, 10) + 'T' + hhmm;
const depois = (hhmm) => somaMin(local(), 48 * 60).slice(0, 10) + 'T' + hhmm;
const cliente = () => amb.navegador();
const nomes = (r) => r.mesas.map((m) => m.identificador).sort();

test('salão de teste: gestão desativa as mesas iniciais e cadastra mesas de capacidades diferentes', async () => {
  gestor = await amb.entrar('Marta', '1234', 'gestor');
  cozinha = await amb.entrar('Carlos', '4444', 'cozinha');
  ana = await amb.entrar('Ana', '2222', 'garcom');
  bruno = await amb.entrar('Bruno', '3333', 'garcom');
  let g = ok(await gestor('GET', '/api/gestor'));
  for (const m of g.mesas) ok(await gestor('PATCH', '/api/gestor/mesas/' + m.id, { ativa: false }));
  for (const [identificador, lugares, pode_unir] of [['31', 2, true], ['32', 4, true], ['33', 4, true], ['34', 4, true], ['35', 6, false]]) ok(await gestor('POST', '/api/gestor/mesas', { identificador, lugares, pode_unir }));
  ok(await gestor('PATCH', '/api/gestor/politicas', { reserva_abertura: '00:00', reserva_ultimo_horario: '23:59', reserva_valor_mesa_adicional: 2500 }));
  assert.equal((await gestor('PATCH', '/api/gestor/politicas', { reserva_abertura: '25:00' })).status, 400);
  assert.equal((await ana('PATCH', '/api/gestor/politicas', { reserva_sinal: 1 })).status, 403, 'garçom não muda política');
  g = ok(await gestor('GET', '/api/gestor'));
  for (const m of g.mesas.filter((x) => x.ativa)) mesas[m.identificador] = m;
  prod = Object.fromEntries(g.produtos.map((p) => [p.nome, p]));
  anaId = g.equipe.find((e) => e.nome === 'Ana').id;
  brunoId = g.equipe.find((e) => e.nome === 'Bruno').id;
  assert.equal(g.politicas.find((p) => p.chave === 'reserva_valor_mesa_adicional').valor, '2500');
});

let grande;
test('reserva de 10 pessoas une três mesas e cobra a mesa adicional pela política', async () => {
  const c = cliente();
  const cfg = ok(await c('GET', '/api/reservas/config'));
  assert.equal(cfg.maxPessoas, 14, '2+4+4+4 unidas');
  grande = ok(await c('POST', '/api/reservas', { nome: 'Família Souza', telefone: '(11) 98888-7777', pessoas: 10, inicio: amanha('20:00'), idem: 'res-grande' }));
  assert.equal(grande.status, 'confirmada');
  assert.equal(grande.unidas, true);
  assert.equal(grande.mesas.length, 3);
  assert.equal(grande.mesas.reduce((a, m) => a + m.lugares, 0), 10, 'menor sobra possível');
  assert.equal(grande.mesas_adicionais, 2);
  assert.equal(grande.valor_adicional, 5000);
  assert.ok(!grande.mesas.some((m) => m.identificador === '35'), 'mesa que não une fica de fora');
  assert.match(grande.telefone, /^•••• \d{4}$/, 'cliente vê telefone mascarado');
  const rep = ok(await c('POST', '/api/reservas', { nome: 'Família Souza', telefone: '11988887777', pessoas: 10, inicio: amanha('20:00'), idem: 'res-grande' }));
  assert.equal(rep.codigo, grande.codigo, 'toque repetido não duplica');
  assert.equal((await c('POST', '/api/reservas', { nome: 'X', telefone: '11988887777', pessoas: 2, inicio: amanha('20:00') })).status, 400, 'nome curto');
  assert.equal((await c('POST', '/api/reservas', { nome: 'Passado', telefone: '11988887777', pessoas: 2, inicio: somaMin(local(), -120) })).status, 400, 'horário passado');
  assert.equal((await c('POST', '/api/reservas', { nome: 'Grande demais', telefone: '11988887777', pessoas: 20, inicio: amanha('20:00') })).status, 409);
});

test('duas solicitações concorrentes pela última mesa de 6: uma confirma, a outra recebe horários alternativos', async () => {
  const [r1, r2] = await Promise.all([
    cliente()('POST', '/api/reservas', { nome: 'Grupo A', telefone: '11911112222', pessoas: 6, inicio: amanha('20:30'), idem: 'conc-a' }),
    cliente()('POST', '/api/reservas', { nome: 'Grupo B', telefone: '11933334444', pessoas: 6, inicio: amanha('20:30'), idem: 'conc-b' }),
  ]);
  const st = [r1.status, r2.status].sort();
  assert.deepEqual(st, [200, 409], 'exatamente uma confirmada');
  const negada = r1.status === 409 ? r1 : r2;
  assert.match(negada.dados.erro, /Não há mesas para 6/);
  const aceita = r1.status === 200 ? r1.dados : r2.dados;
  assert.deepEqual(nomes(aceita), ['35']);
  const dia = ok(await gestor('GET', '/api/gestor/reservas?dia=' + amanha('00:00').slice(0, 10)));
  const usadas = dia.reservas.flatMap((r) => r.mesas.map((m) => m.id));
  assert.equal(new Set(usadas).size, usadas.length, 'nenhuma mesa reservada duas vezes no mesmo horário');
});

test('mesa de evento só vale dentro do evento e não aparece no salão antes dele', async () => {
  const ev = ok(await gestor('POST', '/api/gestor/eventos', { nome: 'Show de sábado', inicio: amanha('19:00'), fim: amanha('23:59') }));
  ok(await gestor('POST', `/api/gestor/eventos/${ev.id}/mesas`, { identificador: 'Palco 1', lugares: 8 }));
  const r = ok(await cliente()('POST', '/api/reservas', { nome: 'Turma do show', telefone: '11955556666', pessoas: 8, inicio: amanha('21:00') }));
  assert.deepEqual(nomes(r), ['Palco 1'], 'durante o evento usa a mesa temporária');
  const fora = ok(await cliente()('POST', '/api/reservas', { nome: 'Outro dia', telefone: '11955556666', pessoas: 8, inicio: depois('21:00') }));
  assert.ok(!nomes(fora).includes('Palco 1'), 'fora da janela, a mesa do evento não existe');
  const vAna = ok(await ana('GET', '/api/garcom'));
  assert.ok(!vAna.mesas.some((m) => m.nome === 'Mesa Palco 1'), 'garçom não vê mesa de evento futuro');
  const g = ok(await gestor('GET', '/api/gestor'));
  assert.equal(g.eventos[0].mesas.length, 1);
});

test('cliente cancela pelo código; a mesa volta a ficar disponível', async () => {
  const c = cliente();
  const vista = ok(await c('GET', '/api/reservas/' + grande.codigo.toLowerCase()));
  assert.equal(vista.codigo, grande.codigo, 'código aceita minúsculas');
  ok(await c('POST', `/api/reservas/${grande.codigo}/cancelar`));
  assert.equal(ok(await c('GET', '/api/reservas/' + grande.codigo)).status, 'cancelada');
  const nova = ok(await cliente()('POST', '/api/reservas', { nome: 'Grupo B', telefone: '11933334444', pessoas: 6, inicio: amanha('20:30') }));
  assert.equal(nova.mesas.length, 2, 'agora une 4+2');
  assert.equal((await gestor('GET', '/api/reservas/NAOEXISTE')).status, 404);
});

test('reserva de hoje: garçom vê no cartão da mesa, marca chegada, atende e ao liberar a reserva é concluída; falta registrada', async () => {
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: { [anaId]: 5000, [brunoId]: 5000 } }));
  const r = ok(await gestor('POST', '/api/gestor/reservas', { nome: 'Sr. Lima', pessoas: 3, inicio: local() }));
  const falta = ok(await gestor('POST', '/api/gestor/reservas', { nome: 'Dona Rosa', pessoas: 2, inicio: local() }));
  let v = ok(await ana('GET', '/api/garcom'));
  const mesa = v.mesas.find((m) => m.id === r.mesas[0].id);
  assert.equal(mesa.reservas[0].nome, 'Sr. Lima', 'reserva aparece no cartão da mesa');
  ok(await ana('POST', `/api/garcom/reservas/${r.id}/chegou`));
  assert.equal((await ana('POST', `/api/garcom/reservas/${r.id}/nao_compareceu`)).status, 409, 'situação já mudou');
  v = ok(await ana('GET', '/api/garcom'));
  assert.ok(v.mesas.find((m) => m.id === mesa.id).ocupacao, 'chegada abre a mesa');
  const p = ok(await ana('POST', `/api/garcom/mesas/${mesa.id}/pedidos`, { itens: [{ produto_id: prod['Suco de laranja'].id, qtd: 1 }], idem: idem() })).pedidoId;
  ok(await ana('POST', `/api/garcom/pedidos/${p}/dinheiro`, { entregue: 2000, idem: idem() }));
  v = ok(await ana('GET', '/api/garcom'));
  for (const e of v.entregas) ok(await ana('POST', '/api/garcom/tarefas/' + e.id, { status: 'entregue' }));
  ok(await ana('POST', `/api/garcom/mesas/${mesa.id}/liberar`));
  const dia = ok(await gestor('GET', '/api/gestor/reservas'));
  assert.equal(dia.reservas.find((x) => x.id === r.id).status, 'concluida');
  ok(await bruno('POST', `/api/garcom/reservas/${falta.id}/nao_compareceu`));
  const f = ok(await gestor('GET', '/api/gestor/reservas')).reservas.find((x) => x.id === falta.id);
  assert.equal(f.status, 'nao_compareceu');
  assert.equal(f.atualizado_por, 'Bruno', 'autoria registrada');
});

let ret;
test('retirada: pedido do cliente, Pix de teste, previsão calculada, atualizada pela cozinha e pela equipe, entrega única com código', async () => {
  const c = cliente();
  const info = ok(await c('GET', '/api/retirada'));
  assert.ok(info.ativa && info.aberto);
  assert.equal((await c('POST', '/api/retirada/pedidos', { nome: 'Paula', telefone: '1', itens: [{ produto_id: prod['Burger da casa'].id, qtd: 1 }], idem: idem() })).status, 400, 'telefone obrigatório');
  const criado = ok(await c('POST', '/api/retirada/pedidos', { nome: 'Paula Reis', telefone: '11977776666', itens: [{ produto_id: prod['Burger da casa'].id, qtd: 1 }, { produto_id: prod['Refrigerante lata'].id, qtd: 2 }], idem: 'ret-1' }));
  assert.equal(ok(await c('POST', '/api/retirada/pedidos', { nome: 'Paula Reis', telefone: '11977776666', itens: [{ produto_id: prod['Burger da casa'].id, qtd: 1 }], idem: 'ret-1' })).codigo, criado.codigo, 'sem duplicar');
  ret = ok(await c('GET', '/api/retirada/' + criado.codigo));
  assert.equal(ret.etapa, 'aguardando_pagamento');
  assert.equal(ret.previsao_em, null, 'previsão começa a contar após o pagamento');
  assert.equal(ret.total, prod['Burger da casa'].preco + 2 * prod['Refrigerante lata'].preco, 'preço vem do servidor');

  const pix = ok(await c('POST', `/api/retirada/${criado.codigo}/pix`, { idem: idem() }));
  assert.match(pix.tentativa.referencia, /^PIXTESTE-/, 'pagamento identificado como teste');
  ok(await c('POST', `/api/provedor-teste/pix/${pix.tentativa.referencia}/confirmar`));
  ret = ok(await c('GET', '/api/retirada/' + criado.codigo));
  assert.equal(ret.etapa, 'recebido');
  const min1 = (new Date(ret.previsao_em) - Date.now()) / 60000;
  assert.ok(min1 > 18 && min1 < 22, 'balcão 5 + burger 15 = cerca de 20 min, veio ' + min1);

  const coz = ok(await cozinha('GET', '/api/cozinha'));
  const tarefa = coz.tarefas.find((t) => t.codigo === criado.codigo);
  assert.equal(tarefa.mesa, `Retirada ${criado.codigo} · Paula Reis`, 'cozinha sabe que é retirada');
  const vAna = ok(await ana('GET', '/api/garcom'));
  assert.ok(!vAna.entregas.some((e) => e.pedido_id === criado.pedidoId), 'retirada não vai para entregas de mesa');
  const naLista = vAna.retiradas.find((x) => x.codigo === criado.codigo);
  assert.equal(naLista.etapa, 'recebido');

  ok(await cozinha('POST', '/api/cozinha/tarefas/' + tarefa.id, { status: 'em_preparo' }));
  ret = ok(await c('GET', '/api/retirada/' + criado.codigo));
  assert.equal(ret.etapa, 'em_preparo');
  assert.equal(ret.historico.at(-1).etapa, 'em_preparo');

  assert.equal((await ana('POST', `/api/garcom/retirada/${criado.pedidoId}/previsao`, { minutos: 30, nota: '' })).status, 400, 'motivo obrigatório');
  ok(await ana('POST', `/api/garcom/retirada/${criado.pedidoId}/previsao`, { minutos: 30, nota: 'Chapa cheia, mais 10 minutos' }));
  ret = ok(await c('GET', '/api/retirada/' + criado.codigo));
  const min2 = (new Date(ret.previsao_em) - Date.now()) / 60000;
  assert.ok(min2 > 28 && min2 < 31, 'previsão atualizada');
  assert.equal(ret.historico.at(-1).nota, 'Chapa cheia, mais 10 minutos', 'cliente vê o motivo');
  assert.equal(ret.historico.at(-1).titulo, 'Previsão ajustada');

  assert.equal((await ana('POST', `/api/garcom/retirada/${criado.pedidoId}/entregar`, { codigo: criado.codigo })).status, 409, 'não entrega com prato em preparo');
  ok(await cozinha('POST', '/api/cozinha/tarefas/' + tarefa.id, { status: 'pronto' }));
  ret = ok(await c('GET', '/api/retirada/' + criado.codigo));
  assert.equal(ret.etapa, 'pronto');
  assert.equal((await ana('POST', `/api/garcom/retirada/${criado.pedidoId}/entregar`, { codigo: 'ERRADO' })).status, 409, 'código errado');
  const [e1, e2] = await Promise.all([
    ana('POST', `/api/garcom/retirada/${criado.pedidoId}/entregar`, { codigo: criado.codigo.toLowerCase() }),
    bruno('POST', `/api/garcom/retirada/${criado.pedidoId}/entregar`, { codigo: criado.codigo }),
  ]);
  assert.deepEqual([e1.status, e2.status].sort(), [200, 409], 'entrega acontece uma única vez');
  ret = ok(await c('GET', '/api/retirada/' + criado.codigo));
  assert.equal(ret.etapa, 'retirado');
});

test('retirada lançada no balcão pelo garçom, paga em dinheiro, entra no caixa do garçom e no relatório como Retirada', async () => {
  const r = ok(await bruno('POST', '/api/garcom/retirada', { nome: 'Balcão João', itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: idem() }));
  ok(await bruno('POST', `/api/garcom/pedidos/${r.pedidoId}/dinheiro`, { entregue: 1000, idem: idem() }));
  const v = ok(await bruno('GET', '/api/garcom'));
  const item = v.retiradas.find((x) => x.codigo === r.codigo);
  assert.equal(item.etapa, 'pronto', 'só bebida: já fica pronta no balcão');
  assert.equal(item.garcom, 'Bruno');
  ok(await bruno('POST', `/api/garcom/retirada/${r.pedidoId}/entregar`, { codigo: r.codigo }));
  assert.equal(v.caixa.dinheiro, 800);
  const g = ok(await gestor('GET', '/api/gestor'));
  const l = g.turno.lancamentos.find((x) => x.pedido_id === r.pedidoId);
  assert.equal(l.mesa, 'Retirada');
  assert.equal(l.valor, 800);
  assert.equal(g.turno.bruto, prod['Suco de laranja'].preco + ret.total + prod['Refrigerante lata'].preco, 'suco da mesa + retirada da Paula + balcão');
  assert.ok(g.retiradas.some((x) => x.codigo === r.codigo), 'gestão vê as retiradas');
});

test('retirada pausada pela política não aceita pedido de cliente; tudo persiste após reiniciar', async () => {
  ok(await gestor('PATCH', '/api/gestor/politicas', { retirada_ativa: false }));
  assert.equal((await cliente()('POST', '/api/retirada/pedidos', { nome: 'Fora', telefone: '11999998888', itens: [{ produto_id: prod['Refrigerante lata'].id, qtd: 1 }], idem: idem() })).status, 409);
  await amb.reiniciar();
  const c = cliente();
  assert.equal(ok(await c('GET', '/api/retirada/' + ret.codigo)).etapa, 'retirado');
  assert.equal(ok(await c('GET', '/api/retirada')).ativa, false);
  const dia = ok(await gestor('GET', '/api/gestor/reservas?dia=' + amanha('00:00').slice(0, 10)));
  assert.ok(dia.reservas.length >= 4);
});
