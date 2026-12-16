'use strict';
// Relatórios por período, canal, meio e garçom, descendo até o lançamento e o pedido; conciliação de um pedido.

module.exports = function relatorios(ctx) {
  const { q, Falha, num, nomeMesa, nomeEquipe, saldo, pedido } = ctx;
  const { local } = require('./reservas');
  const NOME_MEIO = { pix: 'Pix (teste)', cartao: 'Cartão (teste)', dinheiro: 'Dinheiro' };
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const inicioUTC = (dia) => new Date(dia + 'T00:00').toISOString();

  // Divide um recebimento entre as categorias do pedido, na proporção dos itens, sem perder centavos.
  function ratear(valor, itens) {
    const total = itens.reduce((a, i) => a + i.valor, 0);
    let resto = valor;
    return itens.map((i, n) => { const v = n === itens.length - 1 ? resto : Math.round((valor * i.valor) / total); resto -= v; return { categoria: i.categoria, valor: v }; });
  }

  function relatorioPeriodo({ de, ate, canal, meio, garcom, turno, busca } = {}, { completo = false } = {}) {
    const h = local().slice(0, 10);
    const d1 = dataValida(de) ? de : h, d2 = dataValida(ate) ? ate : d1;
    if (d2 < d1) throw new Falha(400, 'A data final é anterior à inicial.');
    const fimUTC = new Date(new Date(d2 + 'T00:00').getTime() + 86400000).toISOString();
    const cond = ['r.em_ajuste = 0', 'r.criado_em >= ?', 'r.criado_em < ?'];
    const args = [inicioUTC(d1), fimUTC];
    if (['mesa', 'retirada'].includes(canal)) { cond.push('p.canal = ?'); args.push(canal); }
    if (['pix', 'cartao', 'dinheiro'].includes(meio)) { cond.push('r.meio = ?'); args.push(meio); }
    if (garcom === 'cliente') cond.push('r.garcom_id IS NULL');
    else if (garcom) { cond.push('r.garcom_id = ?'); args.push(Number(garcom)); }
    if (turno) { cond.push('r.turno_id = ?'); args.push(Number(turno)); }
    const termo = String(busca || '').trim().slice(0, 60);
    if (termo) {
      const n = Number(termo.replace(/^#?0*/, '')), like = `%${termo.replace(/[%_]/g, '')}%`;
      cond.push(`(p.id = ? OR r.referencia LIKE ? OR p.codigo LIKE ? OR p.nome_cliente LIKE ?
        OR EXISTS (SELECT 1 FROM itens i WHERE i.pedido_id = p.id AND i.nome LIKE ?)
        OR EXISTS (SELECT 1 FROM mesas m WHERE m.id = p.mesa_id AND ('Mesa ' || m.identificador) LIKE ?))`);
      args.push(Number.isInteger(n) && n > 0 ? n : -1, like, like, like, like, like);
    }
    const lanc = q(`SELECT r.id, r.criado_em, r.meio, r.valor, r.troco, r.referencia, r.garcom_id, r.pedido_id, p.canal, p.mesa_id, p.codigo, p.origem,
        c.taxa, c.liquido, c.status AS conta_status
      FROM recebimentos r JOIN pedidos p ON p.id = r.pedido_id LEFT JOIN contas c ON c.recebimento_id = r.id
      WHERE ${cond.join(' AND ')} ORDER BY r.criado_em, r.id`).all(...args).map((l) => ({
      ...l, numero: num(l.pedido_id), mesa: l.canal === 'retirada' ? 'Retirada ' + l.codigo : nomeMesa(l.mesa_id), garcom: nomeEquipe(l.garcom_id) || 'Cliente (celular)',
      dia: local(new Date(l.criado_em)).slice(0, 10), hora: local(new Date(l.criado_em)).slice(11, 13), taxa: l.conta_status === 'cancelada' ? 0 : l.taxa || 0, liquido: l.conta_status === 'cancelada' ? l.valor : l.liquido ?? l.valor,
    }));
    const agrupar = (chave, rotulo) => {
      const m = new Map();
      for (const l of lanc) {
        const k = chave(l);
        const g = m.get(k) || { chave: k, rotulo: rotulo(l), valor: 0, taxa: 0, qtd: 0, pedidos: new Set() };
        g.valor += l.valor; g.taxa += l.taxa; g.qtd++; g.pedidos.add(l.pedido_id);
        m.set(k, g);
      }
      return [...m.values()].map((g) => ({ ...g, pedidos: g.pedidos.size })).sort((a, b) => b.valor - a.valor);
    };
    const pedidos = [...new Set(lanc.map((l) => l.pedido_id))];
    // Custo dos insumos (CMV) dos pedidos do período, pelo custo médio do momento da venda, líquido de cancelamentos.
    const cmv = pedidos.length ? Math.round(-q(`SELECT COALESCE(SUM(quantidade * custo_unit),0) AS s FROM estoque_movimentos WHERE tipo IN ('venda','cancelamento') AND pedido_id IN (${pedidos.map(() => '?').join(',')})`).get(...pedidos).s) : 0;
    const bruto = lanc.reduce((a, l) => a + l.valor, 0), taxas = lanc.reduce((a, l) => a + l.taxa, 0);
    // Estornos entram no período em que foram feitos (a venda original continua no período dela), com os mesmos filtros.
    const condE = ['r.em_ajuste = 0', 's.criado_em >= ?', 's.criado_em < ?', ...cond.slice(3)];
    const estornos = q(`SELECT s.id, s.valor, s.referencia, s.motivo, s.criado_em, r.meio, r.pedido_id, p.canal, p.mesa_id, p.codigo, e.nome AS por_nome
      FROM estornos s JOIN recebimentos r ON r.id = s.recebimento_id JOIN pedidos p ON p.id = r.pedido_id JOIN equipe e ON e.id = s.por
      WHERE ${condE.join(' AND ')} ORDER BY s.id DESC`).all(...args).map((x) => ({ ...x, numero: num(x.pedido_id), mesa: x.canal === 'retirada' ? 'Retirada ' + x.codigo : nomeMesa(x.mesa_id) }));
    const totEst = estornos.reduce((a, x) => a + x.valor, 0);
    const categorias = new Map(), itensPorPedido = new Map();
    for (const l of lanc) {
      if (!itensPorPedido.has(l.pedido_id)) itensPorPedido.set(l.pedido_id, q('SELECT p.categoria, SUM(i.preco * i.qtd) AS valor FROM itens i JOIN produtos p ON p.id = i.produto_id WHERE i.pedido_id = ? GROUP BY p.categoria ORDER BY p.categoria').all(l.pedido_id));
      for (const x of ratear(l.valor, itensPorPedido.get(l.pedido_id))) categorias.set(x.categoria, (categorias.get(x.categoria) || 0) + x.valor);
    }
    // Vendido e a receber pertencem ao pedido, não ao pagamento: só valem sem filtro de meio, pessoa ou busca.
    const comCanal = ['mesa', 'retirada'].includes(canal);
    const vendas = meio || garcom || termo ? null
      : q(`SELECT * FROM pedidos WHERE status <> 'cancelado' AND criado_em >= ? AND criado_em < ?${comCanal ? ' AND canal = ?' : ''}${turno ? ' AND turno_id = ?' : ''}`)
        .all(inicioUTC(d1), fimUTC, ...(comCanal ? [canal] : []), ...(turno ? [Number(turno)] : []));
    return {
      filtros: { de: d1, ate: d2, canal: canal || '', meio: meio || '', garcom: garcom || '', turno: turno || '', busca: termo },
      vendido: vendas && vendas.reduce((a, p) => a + p.total, 0),
      aReceber: vendas && vendas.filter((p) => p.status === 'aguardando_pagamento').reduce((a, p) => a + saldo(p).saldo, 0),
      porHora: agrupar((l) => l.hora, (l) => l.hora + 'h').sort((a, b) => a.chave.localeCompare(b.chave)),
      porCategoria: [...categorias].map(([chave, valor]) => ({ chave, rotulo: chave, valor })).sort((a, b) => b.valor - a.valor),
      turnos: q('SELECT id, aberto_em, fechado_em FROM turnos ORDER BY id DESC LIMIT 60').all(),
      totais: { bruto, estornos: totEst, taxas, liquido: bruto - totEst - taxas, lancamentos: lanc.length, pedidos: pedidos.length, ticket: pedidos.length ? Math.round(bruto / pedidos.length) : 0, cmv, margem: bruto - totEst - taxas - cmv },
      estornos,
      porDia: agrupar((l) => l.dia, (l) => l.dia).sort((a, b) => a.chave.localeCompare(b.chave)),
      porCanal: agrupar((l) => l.canal, (l) => (l.canal === 'retirada' ? 'Retirada' : 'Mesa')),
      porMeio: agrupar((l) => l.meio, (l) => NOME_MEIO[l.meio]),
      porGarcom: agrupar((l) => (l.garcom_id ? String(l.garcom_id) : 'cliente'), (l) => l.garcom),
      lancamentos: lanc.slice(-500).reverse(),
      garcons: q("SELECT id, nome FROM equipe e WHERE EXISTS (SELECT 1 FROM equipe_perfis p WHERE p.equipe_id = e.id AND p.papel IN ('garcom','caixa')) OR EXISTS (SELECT 1 FROM recebimentos r WHERE r.garcom_id = e.id) ORDER BY nome").all(),
      ...(completo ? { todos: lanc } : {}),
    };
  }

  // CSV para planilha em português: ponto e vírgula, vírgula decimal e BOM.
  // Texto que a planilha leria como fórmula ganha um apóstrofo na frente.
  function relatorioCSV(usuario, filtros) {
    const r = relatorioPeriodo(filtros, { completo: true });
    const cel = (v) => { const t = String(v ?? ''); const s = /^[=+\-@\t\r]/.test(t) ? "'" + t : t; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const val = (c) => (c / 100).toFixed(2).replace('.', ',');
    const linhas = ['Data;Hora;Pedido;Canal;Local;Meio;Tipo;Valor;Taxa;Responsável;Referência'];
    const linha = (x, tipo, valor, taxa, por) => {
      const l = local(new Date(x.criado_em));
      linhas.push([l.slice(0, 10).split('-').reverse().join('/'), l.slice(11, 16), cel(x.numero), x.canal === 'retirada' ? 'Retirada' : 'Mesa', cel(x.mesa), NOME_MEIO[x.meio], tipo, val(valor), val(taxa), cel(por), cel(x.referencia)].join(';'));
    };
    for (const l of r.todos) linha(l, 'Recebimento', l.valor, l.taxa, l.garcom);
    for (const e of r.estornos) linha(e, 'Estorno', -e.valor, 0, e.por_nome);
    ctx.auditar(ctx.quemEquipe(usuario), 'relatorio_exportado', `${r.filtros.de} a ${r.filtros.ate}`, { linhas: linhas.length - 1 });
    return { arquivo: `kamarote-${r.filtros.de}-a-${r.filtros.ate}.csv`, csv: '﻿' + linhas.join('\r\n') + '\r\n' };
  }

  // Liga o pedido aos movimentos físicos (estoque) e financeiros (recebimentos, contas a receber, repasse, ajustes).
  function conciliacaoPedido(id) {
    const p = pedido(id);
    if (!p) throw new Falha(404, 'Pedido não encontrado.');
    const s = saldo(p);
    return {
      pedido: { id: p.id, numero: num(p.id), canal: p.canal, local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), status: p.status, total: p.total, pago: s.pago, saldo: s.saldo,
        criado_em: p.criado_em, quitado_em: p.quitado_em, origem: p.origem, garcom: nomeEquipe(p.garcom_id), turno_id: p.turno_id },
      historico: q('SELECT quando, quem, acao FROM auditoria WHERE objeto = ? ORDER BY id').all(num(p.id)),
      itens: q('SELECT i.id, i.nome, i.qtd, i.preco, i.observacao, t.status AS tarefa FROM itens i LEFT JOIN tarefas t ON t.item_id = i.id WHERE i.pedido_id = ? ORDER BY i.id').all(p.id),
      estoque: q('SELECT m.tipo, m.quantidade, m.saldo_apos, m.custo_unit, m.item_id, m.quando, ins.nome, ins.unidade FROM estoque_movimentos m JOIN insumos ins ON ins.id = m.insumo_id WHERE m.pedido_id = ? ORDER BY m.id').all(p.id)
        .map((m) => ({ ...m, custo: Math.round(-m.quantidade * m.custo_unit) })),
      recebimentos: q(`SELECT r.id, r.meio, r.valor, r.referencia, r.criado_em, r.em_ajuste, e.nome AS garcom, c.id AS conta_id, c.status AS conta_status, c.taxa, c.liquido, c.vencimento, c.repasse_id
        FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id LEFT JOIN contas c ON c.recebimento_id = r.id WHERE r.pedido_id = ? ORDER BY r.id`).all(p.id),
      ajustes: q('SELECT id, motivo, valor, status, tratamento, justificativa FROM ajustes WHERE pedido_id = ?').all(p.id),
      estornos: q('SELECT s.id, s.valor, s.referencia, s.motivo, s.criado_em, r.meio, e.nome AS por_nome FROM estornos s JOIN recebimentos r ON r.id = s.recebimento_id JOIN equipe e ON e.id = s.por WHERE r.pedido_id = ? ORDER BY s.id').all(p.id),
    };
  }

  return { relatorioPeriodo, relatorioCSV, conciliacaoPedido };
};
