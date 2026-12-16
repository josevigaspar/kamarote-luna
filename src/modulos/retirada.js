'use strict';
// Retirada no balcão: pedido sem mesa, pagamento de teste, previsão que se atualiza e entrega única conferindo o código.
const crypto = require('node:crypto');

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codigoNovo = () => Array.from(crypto.randomBytes(6), (b) => ALFABETO[b % ALFABETO.length]).join('');
const ETAPAS = { aguardando_pagamento: 'Aguardando pagamento', recebido: 'Pedido recebido', em_preparo: 'Em preparo', pronto: 'Pronto para retirar', retirado: 'Retirado', cancelado: 'Cancelado' };

module.exports = function retirada(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, configNum, num, pedido, saldo, turnoAberto, montarVenda, inserirItens, resumoPedidoEquipe, cardapio, ganchos, nomeEquipe, api } = ctx;
  const emMin = (min) => new Date(Date.now() + min * 60000).toISOString();

  function etapaDe(p) {
    if (p.status === 'cancelado') return 'cancelado';
    if (p.status === 'aguardando_pagamento') return 'aguardando_pagamento';
    if (p.retirado_em) return 'retirado';
    const t = q('SELECT status, destino FROM tarefas WHERE pedido_id = ?').all(p.id);
    if (t.some((x) => x.status === 'em_preparo')) return 'em_preparo';
    if (t.some((x) => x.status === 'na_fila')) return 'recebido';
    return 'pronto';
  }
  // Previsão = balcão + maior tempo de preparo do pedido + fila da cozinha à frente.
  function calcularPrevisaoMin(pedidoId) {
    const maior = q("SELECT COALESCE(MAX(p.tempo_preparo),0) AS m FROM itens i JOIN produtos p ON p.id = i.produto_id WHERE i.pedido_id = ? AND i.destino = 'cozinha'").get(pedidoId).m;
    if (!maior) return configNum('retirada_minutos_base', 5);
    const fila = q("SELECT COUNT(*) AS n FROM tarefas WHERE destino = 'cozinha' AND status IN ('na_fila','em_preparo') AND pedido_id <> ?").get(pedidoId).n;
    return configNum('retirada_minutos_base', 5) + maior + fila * configNum('retirada_minutos_por_item_na_fila', 2);
  }
  function registrar(p, etapa, previsao, nota, por) {
    q('INSERT INTO retirada_historico (pedido_id, etapa, previsao_em, nota, quando, por) VALUES (?,?,?,?,?,?)').run(p.id, etapa, previsao, nota || '', agora(), por);
  }

  ganchos.quitacao.push((p, quem) => {
    if (p.canal !== 'retirada') return;
    const prev = emMin(calcularPrevisaoMin(p.id));
    q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(prev, p.id);
    registrar(p, etapaDe(p) === 'pronto' ? 'pronto' : 'recebido', prev, 'Pagamento confirmado.', quem);
  });
  ganchos.tarefa.push((t, novo, usuario) => {
    const p = pedido(t.pedido_id);
    if (p.canal !== 'retirada') return;
    const etapa = etapaDe(p);
    const ultimo = q('SELECT etapa FROM retirada_historico WHERE pedido_id = ? ORDER BY id DESC LIMIT 1').get(p.id)?.etapa;
    if (etapa === ultimo) return;
    if (etapa === 'em_preparo') {
      // Ao começar o preparo, a previsão passa a contar do tempo real de cozinha.
      const maior = q("SELECT COALESCE(MAX(pr.tempo_preparo),0) AS m FROM itens i JOIN produtos pr ON pr.id = i.produto_id WHERE i.pedido_id = ? AND i.destino = 'cozinha'").get(p.id).m;
      const prev = emMin(maior + configNum('retirada_minutos_base', 5));
      q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(prev, p.id);
      registrar(p, 'em_preparo', prev, 'A cozinha começou o preparo.', quemEquipe(usuario));
    } else if (etapa === 'pronto') {
      q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(agora(), p.id);
      registrar(p, 'pronto', agora(), 'Pode vir buscar.', quemEquipe(usuario));
    }
  });

  function infoPublica() {
    return { ativa: configNum('retirada_ativa', 1) === 1, aberto: !!turnoAberto(), cardapio: cardapio().filter((p) => p.disponivel), estimativaMin: estimativaAgora() };
  }
  function estimativaAgora() {
    const fila = q("SELECT COUNT(*) AS n FROM tarefas WHERE destino = 'cozinha' AND status IN ('na_fila','em_preparo')").get().n;
    return configNum('retirada_minutos_base', 5) + 15 + fila * configNum('retirada_minutos_por_item_na_fila', 2);
  }

  function criarRetirada(sessao, dados, usuario = null, clienteId = null) {
    const { itens, observacao = '', idem } = dados || {};
    if (!idem || typeof idem !== 'string' || idem.length > 80) throw new Falha(400, 'Envio sem identificador. Atualize a página e tente de novo.');
    const nome = String(dados.nome || '').trim();
    if (nome.length < 2 || nome.length > 60) throw new Falha(400, 'Informe o nome de quem vai retirar.');
    const telefone = String(dados.telefone || '').replace(/\D/g, '');
    if (!usuario && (telefone.length < 10 || telefone.length > 13)) throw new Falha(400, 'Informe um telefone com DDD.');
    return tx(() => {
      const rep = q('SELECT * FROM pedidos WHERE sessao_cliente = ? AND idem = ?').get(sessao, idem);
      if (rep) return { codigo: rep.codigo, pedidoId: rep.id, repetido: true };
      if (!usuario && configNum('retirada_ativa', 1) !== 1) throw new Falha(409, 'A retirada está pausada agora. Tente mais tarde.');
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'O restaurante está fechado agora. A retirada abre junto com o turno.');
      const { total, venda } = montarVenda(itens);
      let codigo;
      do codigo = codigoNovo(); while (q('SELECT 1 FROM pedidos WHERE codigo = ?').get(codigo));
      const r = q(`INSERT INTO pedidos (canal, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, origem, garcom_id, codigo, nome_cliente, telefone, cliente_id)
        VALUES ('retirada', ?,?,?,?, 'aguardando_pagamento', ?,?,?,?,?,?,?,?)`).run(turno.id, sessao, idem, total, String(observacao).slice(0, 300), agora(), usuario ? usuario.papel : 'cliente', usuario?.id ?? null, codigo, nome, telefone, clienteId);
      const pid = Number(r.lastInsertRowid);
      inserirItens(pid, venda);
      registrar({ id: pid }, 'aguardando_pagamento', null, 'Pedido criado.', usuario ? quemEquipe(usuario) : 'cliente');
      auditar(usuario ? quemEquipe(usuario) : 'cliente', 'retirada_criada', num(pid), { codigo, total });
      return { codigo, pedidoId: pid, repetido: false };
    });
  }
  const porCodigo = (codigo) => {
    const p = q("SELECT * FROM pedidos WHERE canal = 'retirada' AND codigo = ?").get(String(codigo || '').toUpperCase());
    if (!p) throw new Falha(404, 'Pedido de retirada não encontrado. Confira o código.');
    return p;
  };
  function historico(pid) {
    return q('SELECT etapa, previsao_em, nota, quando FROM retirada_historico WHERE pedido_id = ? ORDER BY id').all(pid).map((h) => ({ ...h, titulo: ETAPAS[h.etapa] || (h.etapa === 'ajuste' ? 'Previsão ajustada' : h.etapa) }));
  }
  function verRetirada(codigo) {
    const p = porCodigo(codigo);
    const etapa = etapaDe(p);
    const s = saldo(p);
    return {
      codigo: p.codigo, numero: num(p.id), nome: p.nome_cliente.split(' ')[0], etapa, etapaNome: ETAPAS[etapa], total: p.total, pago: s.pago, saldo: s.saldo,
      previsao_em: p.previsao_em, retirado_em: p.retirado_em, criado_em: p.criado_em,
      recusa: resumoPedidoEquipe(p).recusa,
      itens: q('SELECT nome, qtd, preco, observacao FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id),
      pixPendente: q("SELECT meio, valor, referencia FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id) || null,
      historico: historico(p.id), filaNaFrente: q("SELECT COUNT(DISTINCT pedido_id) AS n FROM tarefas WHERE destino = 'cozinha' AND status IN ('na_fila','em_preparo') AND pedido_id < ?").get(p.id).n,
    };
  }
  function pixRetirada(codigo, dados) {
    return tx(() => {
      const p = porCodigo(codigo);
      return ctx.criarPixInterno(p, { valor: saldo(p).saldo, idem: dados?.idem }, 'cliente', dados?.meio === 'cartao' ? 'cartao' : 'pix');
    });
  }
  function cancelarPixRetirada(codigo) {
    return tx(() => {
      const p = porCodigo(codigo);
      q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      return { ok: true };
    });
  }
  function listarRetiradas() {
    const limite = new Date(Date.now() - 3 * 3600000).toISOString();
    return q("SELECT * FROM pedidos WHERE canal = 'retirada' AND ((status <> 'cancelado' AND retirado_em IS NULL) OR criado_em > ?) ORDER BY retirado_em IS NOT NULL, status = 'cancelado', id").all(limite).map((p) => ({
      ...resumoPedidoEquipe(p), canal: 'retirada', codigo: p.codigo, nome: p.nome_cliente, telefone: p.telefone, etapa: etapaDe(p), etapaNome: ETAPAS[etapaDe(p)],
      previsao_em: p.previsao_em, retirado_em: p.retirado_em, retirado_por: nomeEquipe(p.retirado_por), historico: historico(p.id),
    }));
  }
  function ajustarPrevisao(usuario, pedidoId, { minutos, nota }) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p || p.canal !== 'retirada') throw new Falha(404, 'Pedido de retirada não encontrado.');
      if (p.status !== 'pago' || p.retirado_em) throw new Falha(409, 'Só dá para ajustar a previsão de pedido pago que ainda não foi retirado.');
      const m = Number(minutos);
      if (!Number.isInteger(m) || m < 0 || m > 240) throw new Falha(400, 'Informe em quantos minutos fica pronto (0 a 240).');
      const n = String(nota || '').trim();
      if (n.length < 3) throw new Falha(400, 'Escreva o motivo. O cliente vê esta mensagem.');
      const prev = emMin(m);
      q('UPDATE pedidos SET previsao_em = ? WHERE id = ?').run(prev, p.id);
      registrar(p, 'ajuste', prev, n.slice(0, 160), quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'retirada_previsao', num(p.id), { minutos: m, nota: n });
      return { ok: true, previsao_em: prev };
    });
  }
  function entregarRetirada(usuario, pedidoId, { codigo }) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p || p.canal !== 'retirada') throw new Falha(404, 'Pedido de retirada não encontrado.');
      if (p.retirado_em) throw new Falha(409, `Este pedido já foi retirado às ${new Date(p.retirado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} (entregue por ${nomeEquipe(p.retirado_por)}).`);
      if (p.status !== 'pago') throw new Falha(409, 'O pedido ainda não está pago.');
      if (String(codigo || '').trim().toUpperCase() !== p.codigo) throw new Falha(409, 'O código não confere. Peça ao cliente o código mostrado no celular.');
      if (etapaDe(p) !== 'pronto') throw new Falha(409, 'Ainda há itens em preparo na cozinha.');
      const r = q('UPDATE pedidos SET retirado_em = ?, retirado_por = ? WHERE id = ? AND retirado_em IS NULL').run(agora(), usuario.id, p.id);
      if (r.changes !== 1) throw new Falha(409, 'Este pedido já foi retirado.');
      q("UPDATE tarefas SET status = 'entregue', atualizada_em = ?, atualizada_por = ? WHERE pedido_id = ? AND status <> 'entregue'").run(agora(), usuario.id, p.id);
      registrar(p, 'retirado', null, 'Entregue no balcão.', quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'retirada_entregue', num(p.id), { codigo: p.codigo });
      return { ok: true };
    });
  }
  function criarRetiradaEquipe(usuario, dados) { return criarRetirada(`${usuario.papel}:${usuario.id}`, dados, usuario); }

  void api;
  return { infoRetirada: infoPublica, criarRetirada, criarRetiradaEquipe, verRetirada, pixRetirada, cancelarPixRetirada, listarRetiradas, ajustarPrevisao, entregarRetirada, etapaRetirada: etapaDe };
};
