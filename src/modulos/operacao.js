'use strict';
// Visão do turno para a gestão: o que está acontecendo agora e com quem está cada pedido.

module.exports = function operacao(ctx) {
  const { q, num, nomeMesa, nomeEquipe, saldo, turnoAberto, ocupacaoAberta, Falha, api } = ctx;
  const { local } = require('./reservas');

  function etapa(p) {
    if (p.status === 'aguardando_pagamento') return { etapa: 'pagamento', texto: 'Aguardando pagamento', com: p.canal === 'retirada' ? 'Cliente ou balcão' : 'Cliente ou garçom' };
    const t = q('SELECT destino, status FROM tarefas WHERE pedido_id = ?').all(p.id);
    const tem = (status) => t.some((x) => x.destino === 'cozinha' && x.status === status);
    if (p.canal === 'retirada' && p.retirado_em) return null;
    if (tem('na_fila')) return { etapa: 'fila', texto: 'Na fila da cozinha', com: 'Cozinha' };
    if (tem('em_preparo')) return { etapa: 'preparo', texto: 'Em preparo', com: 'Cozinha' };
    if (p.canal === 'retirada') return { etapa: 'entrega', texto: 'Pronto para retirar', com: 'Balcão' };
    if (t.some((x) => x.status !== 'entregue')) return { etapa: 'entrega', texto: 'Pronto para levar', com: 'Garçom' };
    return null;
  }

  function operacaoAgora() {
    const t = turnoAberto();
    const pedidos = !t ? [] : q("SELECT * FROM pedidos WHERE turno_id = ? AND status <> 'cancelado' ORDER BY id").all(t.id).flatMap((p) => {
      const e = etapa(p);
      if (!e) return [];
      return [{ id: p.id, numero: num(p.id), local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), ...e, total: p.total,
        saldo: p.status === 'aguardando_pagamento' ? saldo(p).saldo : 0, desde: p.quitado_em || p.criado_em,
        itens: q('SELECT nome, qtd FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id) }];
    });
    const hoje = local().slice(0, 10);
    const conta = (cond) => q(`SELECT COUNT(*) AS n, COALESCE(SUM(valor),0) AS valor FROM contas WHERE tipo = 'pagar' AND status = 'aberta' AND ${cond}`).get(hoje);
    const anterior = q('SELECT id FROM turnos WHERE fechado_em IS NOT NULL ORDER BY id DESC LIMIT 1').get();
    const mesas = q('SELECT * FROM mesas WHERE ativa = 1').all().filter((m) => api.mesaNoSalaoAgora(m));
    return {
      pedidos,
      pedidosNoTurno: t ? q("SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS valor, SUM(canal = 'retirada') AS retirada FROM pedidos WHERE turno_id = ? AND status <> 'cancelado'").get(t.id) : null,
      canceladosNoTurno: t ? q("SELECT COUNT(*) AS n FROM pedidos WHERE turno_id = ? AND status = 'cancelado'").get(t.id).n : 0,
      maisVendidos: t ? q("SELECT i.nome, SUM(i.qtd) AS qtd, SUM(i.qtd * i.preco) AS valor FROM itens i JOIN pedidos p ON p.id = i.pedido_id WHERE p.turno_id = ? AND p.status <> 'cancelado' GROUP BY i.produto_id ORDER BY qtd DESC, valor DESC LIMIT 6").all(t.id) : [],
      contasPagar: { vencidas: conta('vencimento < ?'), hoje: conta('vencimento = ?') },
      turnoAnterior: anterior ? { id: anterior.id, bruto: q('SELECT COALESCE(SUM(valor),0) AS s FROM recebimentos WHERE turno_id = ? AND em_ajuste = 0').get(anterior.id).s } : null,
      chamados: q("SELECT * FROM chamados WHERE status <> 'concluido' ORDER BY id").all().map((c) => ({ id: c.id, mesa: nomeMesa(c.mesa_id), tipo: c.tipo, criado_em: c.criado_em, com: nomeEquipe(c.assumido_por) })),
      mesas: { total: mesas.length, ocupadas: mesas.filter((m) => ocupacaoAberta(m.id)).length },
      estoqueBaixo: api.listarInsumos().filter((i) => i.abaixo).map((i) => ({ id: i.id, nome: i.nome, estoque: i.estoque, unidade: i.unidade, minimo: i.estoque_minimo })),
    };
  }

  // Lista de pedidos da gestão: qualquer período, com situação e busca.
  const SITUACAO = { aberto: "p.status = 'aguardando_pagamento'", pago: "p.status = 'pago'", cancelado: "p.status = 'cancelado'" };
  function listarPedidos({ de, ate, situacao, canal, busca } = {}) {
    const dia = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) ? s : null);
    const d1 = dia(de) || local().slice(0, 10), d2 = dia(ate) || d1;
    if (d2 < d1) throw new Falha(400, 'A data final é anterior à inicial.');
    const fim = new Date(d2 + 'T00:00'); fim.setDate(fim.getDate() + 1);
    const cond = ['p.criado_em >= ?', 'p.criado_em < ?'], args = [new Date(d1 + 'T00:00').toISOString(), fim.toISOString()];
    if (SITUACAO[situacao]) cond.push(SITUACAO[situacao]);
    if (['mesa', 'retirada'].includes(canal)) { cond.push('p.canal = ?'); args.push(canal); }
    const termo = String(busca || '').trim().slice(0, 60);
    if (termo) {
      const n = Number(termo.replace(/^#?0*/, '')), like = `%${termo.replace(/[%_]/g, '')}%`;
      cond.push(`(p.id = ? OR p.codigo LIKE ? OR p.nome_cliente LIKE ? OR EXISTS (SELECT 1 FROM itens i WHERE i.pedido_id = p.id AND i.nome LIKE ?)
        OR EXISTS (SELECT 1 FROM mesas m WHERE m.id = p.mesa_id AND ('Mesa ' || m.identificador) LIKE ?))`);
      args.push(Number.isInteger(n) && n > 0 ? n : -1, like, like, like, like);
    }
    const onde = cond.join(' AND ');
    const soma = q(`SELECT COUNT(*) AS n, COALESCE(SUM(CASE WHEN p.status <> 'cancelado' THEN p.total END),0) AS total FROM pedidos p WHERE ${onde}`).get(...args);
    const linhas = q(`SELECT p.* FROM pedidos p WHERE ${onde} ORDER BY p.id DESC LIMIT 300`).all(...args).map((p) => {
      const e = p.status === 'cancelado' ? null : etapa(p), s = saldo(p);
      return { id: p.id, numero: num(p.id), criado_em: p.criado_em, turno_id: p.turno_id, canal: p.canal, local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), cliente: p.nome_cliente || '',
        origem: p.origem === 'cliente' ? 'Celular do cliente' : nomeEquipe(p.garcom_id) || 'Equipe', status: p.status, etapa: e?.texto || (p.status === 'cancelado' ? 'Cancelado' : 'Concluído'), total: p.total, saldo: p.status === 'aguardando_pagamento' ? s.saldo : 0,
        itens: q('SELECT nome, qtd FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id) };
    });
    return { filtros: { de: d1, ate: d2, situacao: situacao || '', canal: canal || '', busca: termo }, quantidade: soma.n, total: soma.total, pedidos: linhas };
  }
  return { operacaoAgora, listarPedidos };
};
