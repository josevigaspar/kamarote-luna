'use strict';
// Ensaio automatizado da primeira venda da mesa 08, em banco temporário isolado
// (não mistura com o turno real em dados/kamarote.db).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { iniciar } = require('../src/server');

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kamarote-teste-'));
const arquivo = path.join(pasta, 'ensaio.db');
let srv, base;

// Um "navegador" com cookies próprios (sessões distintas).
function navegador() {
  const jar = {};
  return async function req(metodo, url, corpo) {
    const headers = { Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') };
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    const r = await fetch(base + url, { method: metodo, headers, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv.split('='); jar[k] = v; }
    const dados = await r.json().catch(() => null);
    return { status: r.status, dados };
  };
}
const ok = (r) => { assert.ok(r.status === 200, `esperado 200, veio ${r.status}: ${JSON.stringify(r.dados)}`); return r.dados; };

async function subir() { srv = await iniciar({ porta: 0, arquivo, host: '127.0.0.1', silencioso: true }); base = `http://127.0.0.1:${srv.porta}`; }

const gestor = navegador(), ana = navegador(), bruno = navegador(), cozinha = navegador();
const celularFamilia = navegador(), celularOutraPessoa = navegador(), segundoNavegador = navegador(), familiaSeguinte = navegador();
let mesa8, costela, suco, refri, pedido80, pedido8;

test.before(subir);
test.after(async () => { await srv.fechar(); fs.rmSync(pasta, { recursive: true, force: true }); });

test('login de cada perfil e bloqueio de perfil errado', async () => {
  ok(await gestor('POST', '/api/entrar', { login: 'Marta', senha: '1234' }));
  ok(await ana('POST', '/api/entrar', { login: 'Ana', senha: '2222' }));
  ok(await bruno('POST', '/api/entrar', { login: 'Bruno', senha: '3333' }));
  ok(await cozinha('POST', '/api/entrar', { login: 'Carlos', senha: '4444' }));
  assert.equal((await gestor('POST', '/api/entrar', { login: 'Ana', senha: '0000' })).status, 401);
  assert.equal((await cozinha('GET', '/api/gestor')).status, 403, 'cozinha não abre a gestão');
  assert.equal((await cozinha('GET', '/api/garcom')).status, 403, 'cozinha não vê recebimentos do garçom');
  assert.equal((await celularFamilia('GET', '/api/gestor/turnos/1')).status, 401, 'cliente não abre relatório');
});

test('1. gestão cria produto, ajusta preço e disponibilidade, abre turno com fundos; outro navegador vê o cardápio', async () => {
  const g = ok(await gestor('GET', '/api/gestor'));
  mesa8 = g.mesas.find((m) => m.id === 8).link.split('/m/')[1];
  const novo = ok(await gestor('POST', '/api/gestor/produtos', { nome: 'Limonada da casa', categoria: 'Bebidas', preco: 1300, destino: 'salao', estoque: 10 }));
  ok(await gestor('PATCH', `/api/gestor/produtos/${novo.id}`, { preco: 1400 }));
  let visto = ok(await segundoNavegador('GET', `/api/mesa/${mesa8}`));
  assert.equal(visto.cardapio.find((p) => p.nome === 'Limonada da casa').preco, 1400);
  ok(await gestor('PATCH', `/api/gestor/produtos/${novo.id}`, { disponivel: false }));
  visto = ok(await segundoNavegador('GET', `/api/mesa/${mesa8}`));
  assert.ok(!visto.cardapio.some((p) => p.nome === 'Limonada da casa'), 'item fora do cardápio some para o cliente');

  costela = g.produtos.find((p) => p.nome === 'Costela na brasa');
  suco = g.produtos.find((p) => p.nome === 'Suco de laranja');
  refri = g.produtos.find((p) => p.nome === 'Refrigerante lata');
  assert.equal(costela.preco + suco.preco, 8000);
  assert.equal(refri.preco, 800);

  // Sem turno, ninguém pede
  const semTurno = await celularFamilia('POST', `/api/mesa/${mesa8}/pedidos`, { itens: [{ produto_id: suco.id, qtd: 1 }], idem: 'x0' });
  assert.equal(semTurno.status, 409);

  const ids = Object.fromEntries(g.garcons.map((x) => [x.nome, x.id]));
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: { [ids.Ana]: 10000, [ids.Bruno]: 5000 } }));
  assert.equal((await gestor('POST', '/api/gestor/turno/abrir', {})).status, 409, 'um turno aberto por vez');
});

test('2-3. pedido de R$ 80 no celular, Pix de R$ 40 deixa R$ 40, nada vai ao preparo', async () => {
  const corpo = { itens: [{ produto_id: costela.id, qtd: 1 }, { produto_id: suco.id, qtd: 1 }], observacao: 'Costela bem passada', idem: 'familia-1', preco: 1 };
  const a = ok(await celularFamilia('POST', `/api/mesa/${mesa8}/pedidos`, corpo));
  const b = ok(await celularFamilia('POST', `/api/mesa/${mesa8}/pedidos`, corpo));
  assert.equal(a.pedidoId, b.pedidoId, 'envio repetido não duplica o pedido');
  pedido80 = a.pedidoId;
  let v = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  assert.equal(v.pedidos.length, 1);
  assert.equal(v.pedidos[0].total, 8000, 'preço vem do servidor, não do navegador');
  assert.equal(v.faltaPagar, 8000);

  // Outra sessão não acessa o pedido da família
  assert.equal((await celularOutraPessoa('POST', `/api/mesa/${mesa8}/pedidos/${pedido80}/pix`, { valor: 100 })).status, 404);
  // Valor acima do saldo é recusado
  assert.equal((await celularFamilia('POST', `/api/mesa/${mesa8}/pedidos/${pedido80}/pix`, { valor: 9000 })).status, 409);

  const pix = ok(await celularFamilia('POST', `/api/mesa/${mesa8}/pedidos/${pedido80}/pix`, { valor: 4000, idem: 'pix-1' }));
  const outra = ok(await celularFamilia('POST', `/api/mesa/${mesa8}/pedidos/${pedido80}/pix`, { valor: 4000, idem: 'pix-2' }));
  assert.equal(outra.tentativa.referencia, pix.tentativa.referencia, 'com Pix pendente, reaproveita a cobrança original');
  ok(await gestor('POST', `/api/provedor-teste/pix/${pix.tentativa.referencia}/confirmar`));
  const rep = ok(await gestor('POST', `/api/provedor-teste/pix/${pix.tentativa.referencia}/confirmar`));
  assert.equal(rep.repetida, true, 'confirmação repetida não gera novo recebimento');

  v = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  assert.equal(v.pedidos[0].pago, 4000);
  assert.equal(v.faltaPagar, 4000);
  assert.equal(ok(await cozinha('GET', '/api/cozinha')).tarefas.length, 0, 'nada na cozinha antes da quitação');
  assert.equal(ok(await ana('GET', '/api/garcom')).entregas.length, 0, 'nada no salão antes da quitação');
});

test('recarga e reinício do servidor preservam o pagamento parcial', async () => {
  await srv.fechar();
  await subir();
  const v = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  assert.equal(v.faltaPagar, 4000);
  assert.match(v.proximoPasso, /Escolha como pagar R\$ 40,00/);
});

test('3. chamado de pagamento: duas tentativas de assumir, garçom recebe nota de R$ 50 e devolve R$ 10', async () => {
  const ch = ok(await celularFamilia('POST', `/api/mesa/${mesa8}/chamados`, { tipo: 'pagamento', pedidoId: pedido80, nota: 5000 }));
  const [x, y] = await Promise.all([ana('POST', `/api/garcom/chamados/${ch.chamadoId}/assumir`), bruno('POST', `/api/garcom/chamados/${ch.chamadoId}/assumir`)]);
  const vencedor = x.status === 200 ? ana : bruno;
  assert.deepEqual([x.status, y.status].sort(), [200, 409], 'só um garçom assume');
  const perdedor = x.status === 200 ? y : x;
  assert.match(perdedor.dados.erro, /já assumiu/);
  const v = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  assert.ok(v.pedidos[0].chamado.garcom, 'cliente vê quem está vindo');

  // Para o relatório isolado, quem recebe é a Ana: se Bruno venceu, Ana recebe mesmo assim (qualquer garçom pode finalizar).
  const r1 = ok(await ana('POST', `/api/garcom/pedidos/${pedido80}/dinheiro`, { entregue: 5000, idem: 'din-1' }));
  const r2 = ok(await ana('POST', `/api/garcom/pedidos/${pedido80}/dinheiro`, { entregue: 5000, idem: 'din-1' }));
  assert.equal(r1.troco, 1000);
  assert.equal(r1.recebimento.valor, 4000);
  assert.equal(r1.quitou, true);
  assert.equal(r2.repetido, true, 'toque repetido não lança duas vezes');
  assert.equal((await ana('POST', `/api/garcom/pedidos/${pedido80}/dinheiro`, { entregue: 1000, idem: 'din-2' })).status, 409, 'pedido pago não recebe mais');
  void vencedor;
});

test('4. após a quitação: prato na cozinha, bebida no salão, liberados uma vez; entrega não altera outros itens', async () => {
  // Nova confirmação do Pix após a quitação não cria novas tarefas
  const fila = ok(await cozinha('GET', '/api/cozinha')).tarefas;
  assert.equal(fila.length, 1);
  assert.equal(fila[0].nome, 'Costela na brasa');
  assert.equal(fila[0].observacao, 'Costela bem passada');
  assert.ok(!('total' in fila[0]) && !('valor' in fila[0]), 'cozinha não recebe valores');
  const salao = ok(await ana('GET', '/api/garcom')).entregas;
  assert.equal(salao.length, 1);
  assert.equal(salao[0].nome, 'Suco de laranja');
  assert.equal(salao[0].destino, 'salao');

  // Garçom não pode mexer no preparo da cozinha; cozinha não entrega bebida
  assert.equal((await ana('POST', `/api/garcom/tarefas/${fila[0].id}`, { status: 'em_preparo' })).status, 409);
  assert.equal((await cozinha('POST', `/api/cozinha/tarefas/${salao[0].id}`, { status: 'entregue' })).status, 409);

  ok(await ana('POST', `/api/garcom/tarefas/${salao[0].id}`, { status: 'entregue' }));
  ok(await ana('POST', `/api/garcom/tarefas/${salao[0].id}`, { status: 'entregue' }));
  let v = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  const it = Object.fromEntries(v.pedidos[0].itens.map((i) => [i.nome, i.situacao]));
  assert.equal(it['Suco de laranja'], 'Entregue');
  assert.equal(it['Costela na brasa'], 'Na fila da cozinha', 'entregar a bebida mantém o prato como estava');

  ok(await cozinha('POST', `/api/cozinha/tarefas/${fila[0].id}`, { status: 'em_preparo' }));
  ok(await cozinha('POST', `/api/cozinha/tarefas/${fila[0].id}`, { status: 'pronto' }));
  const pronto = ok(await bruno('GET', '/api/garcom')).entregas;
  assert.equal(pronto.length, 1);
  ok(await bruno('POST', `/api/garcom/tarefas/${pronto[0].id}`, { status: 'entregue' }));
  v = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  assert.ok(v.pedidos[0].itens.every((i) => i.entregue));
});

test('5. outra pessoa pede bebida de R$ 8 com Pix e vê só a própria rodada; mesa liberada abre nova ocupação', async () => {
  const p = ok(await celularOutraPessoa('POST', `/api/mesa/${mesa8}/pedidos`, { itens: [{ produto_id: refri.id, qtd: 1 }], idem: 'outra-1' }));
  pedido8 = p.pedidoId;
  let v = ok(await celularOutraPessoa('GET', `/api/mesa/${mesa8}`));
  assert.equal(v.pedidos.length, 1, 'vê só o próprio pedido');
  assert.equal(v.pedidos[0].total, 800);
  const pix = ok(await celularOutraPessoa('POST', `/api/mesa/${mesa8}/pedidos/${pedido8}/pix`, { valor: 800 }));

  // Liberar a mesa com pendência é bloqueado e explica o motivo
  const bloqueio = await ana('POST', '/api/garcom/mesas/8/liberar');
  assert.equal(bloqueio.status, 409);
  assert.match(bloqueio.dados.erro, /a pagar/);

  ok(await gestor('POST', `/api/provedor-teste/pix/${pix.tentativa.referencia}/confirmar`));
  const bebida = ok(await ana('GET', '/api/garcom')).entregas.find((t) => t.pedido_id === pedido8);
  ok(await ana('POST', `/api/garcom/tarefas/${bebida.id}`, { status: 'entregue' }));
  ok(await ana('POST', '/api/garcom/mesas/8/liberar'));

  v = ok(await familiaSeguinte('GET', `/api/mesa/${mesa8}`));
  assert.equal(v.pedidos.length, 0, 'família seguinte não vê pedidos anteriores');
  const antigo = ok(await celularFamilia('GET', `/api/mesa/${mesa8}`));
  assert.equal(antigo.pedidos.length, 0, 'celular da família anterior também não vê mais a visita encerrada');
  ok(await familiaSeguinte('POST', `/api/mesa/${mesa8}/pedidos`, { itens: [{ produto_id: refri.id, qtd: 1 }], idem: 'nova-1' }));
  const nova = ok(await familiaSeguinte('GET', `/api/mesa/${mesa8}`));
  assert.equal(nova.pedidos.length, 1);
  const mesas = ok(await ana('GET', '/api/garcom')).mesas;
  const m8 = mesas.find((m) => m.id === 8);
  assert.ok(m8.ocupacao > 1, 'nova ocupação');
  assert.equal(m8.pedidos.length, 1);
  // pedido sem pagamento pode ser cancelado (fora do relatório)
  ok(await ana('POST', `/api/garcom/pedidos/${nova.pedidos[0].id}/cancelar`));
});

test('6. relatório do turno: R$ 88 brutos, R$ 48 Pix, R$ 40 dinheiro além do fundo, lançamentos rastreáveis', async () => {
  const g = ok(await gestor('GET', '/api/gestor'));
  const rel = g.turno;
  assert.equal(rel.vendas, 2);
  assert.equal(rel.bruto, 8800);
  assert.equal(rel.pix, 4800);
  assert.equal(rel.dinheiro, 4000);
  const caixaAna = rel.caixas.find((c) => c.nome === 'Ana');
  assert.equal(caixaAna.fundo, 10000);
  assert.equal(caixaAna.esperado, 14000);
  assert.equal(rel.divergencias.length, 0);
  assert.equal(rel.lancamentos.length, 3);
  const din = rel.lancamentos.find((l) => l.meio === 'dinheiro');
  assert.equal(din.garcom, 'Ana');
  const det = ok(await gestor('GET', `/api/gestor/lancamentos/${din.id}`));
  assert.equal(det.pedido.id, pedido80);
  assert.equal(det.pedido.mesa, 'Mesa 08');
  assert.equal(det.lancamento.troco, 1000);
  assert.equal(det.lancamento.entregue, 5000);
  // Fechamento exige contagem e conferência de cada caixa usado
  assert.equal((await gestor('POST', '/api/gestor/turno/fechar')).status, 409);
  ok(await ana('POST', '/api/garcom/caixa/contar', { contado: 14000 }));
  ok(await gestor('POST', '/api/gestor/caixa/contar', { garcomId: rel.caixas.find((c) => c.nome === 'Bruno').garcom_id, contado: 5000 }));
  for (const c of rel.caixas) ok(await gestor('POST', '/api/gestor/caixa/conferir', { garcomId: c.garcom_id }));
  ok(await gestor('POST', '/api/gestor/turno/fechar'));
  const fechado = ok(await gestor('GET', `/api/gestor/turnos/${rel.turno.id}`));
  assert.ok(fechado.turno.fechado_em);
});

test('estoque e preço conferidos no servidor', async () => {
  const g = ok(await gestor('GET', '/api/gestor'));
  const ids = Object.fromEntries(g.garcons.map((x) => [x.nome, x.id]));
  ok(await gestor('POST', '/api/gestor/turno/abrir', { fundos: { [ids.Ana]: 0 } }));
  const ult = ok(await gestor('POST', '/api/gestor/produtos', { nome: 'Pudim', categoria: 'Sobremesas', preco: 1500, destino: 'cozinha', estoque: 1 }));
  const c1 = navegador(), c2 = navegador();
  const [a, b] = await Promise.all([
    c1('POST', `/api/mesa/${mesa8}/pedidos`, { itens: [{ produto_id: ult.id, qtd: 1 }], idem: 'u1' }),
    c2('POST', `/api/mesa/${mesa8}/pedidos`, { itens: [{ produto_id: ult.id, qtd: 1 }], idem: 'u2' }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409], 'só um leva a última unidade');
  assert.equal((await c1('POST', `/api/mesa/${mesa8}/pedidos`, { itens: [{ produto_id: costela.id, qtd: 0 }], idem: 'u3' })).status, 400);
  assert.equal((await c1('GET', '/api/mesa/token-invalido')).status, 404);
});
