'use strict';
// Estorno de pedido já recebido (pagamentos de teste): cancela o pedido, devolve cada recebimento
// pelo mesmo meio e mantém a ligação com caixa, contas, repasses e estoque.
const crypto = require('node:crypto');

module.exports = function estornos(ctx) {
  const { q, tx, auditar, quemEquipe, agora, nomeMesa, num, Falha, pedido, turnoAberto, ganchos, api } = ctx;
  const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  function previaEstorno(pedidoId) {
    const p = pedido(pedidoId);
    if (!p) throw new Falha(404, 'Pedido não encontrado.');
    const recs = q(`SELECT r.*, e.nome AS garcom, c.id AS conta_id, c.status AS conta_status, t.fechado_em AS turno_fechado
      FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id LEFT JOIN contas c ON c.recebimento_id = r.id LEFT JOIN turnos t ON t.id = r.turno_id
      WHERE r.pedido_id = ? AND r.em_ajuste = 0 AND NOT EXISTS (SELECT 1 FROM estornos s WHERE s.recebimento_id = r.id) ORDER BY r.id`).all(p.id);
    const comoFica = (r) => {
      if (r.meio === 'dinheiro') return r.turno_fechado ? 'Turno já fechado: vira conta a pagar "devolução ao cliente".' : `Sai da gaveta de ${r.garcom} como devolução ao cliente.`;
      if (r.conta_status === 'baixada') return 'Repasse já recebido: vira conta a pagar à operadora.';
      return 'A conta a receber da operadora é cancelada.';
    };
    const preparado = q("SELECT COUNT(*) AS n FROM tarefas WHERE pedido_id = ? AND status <> 'na_fila'").get(p.id).n;
    return {
      pedido: { id: p.id, numero: num(p.id), local: p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id), total: p.total, status: p.status },
      recebimentos: recs.map((r) => ({ id: r.id, meio: r.meio, valor: r.valor, garcom: r.garcom, efeito: comoFica(r) })),
      total: recs.reduce((a, r) => a + r.valor, 0),
      sugerirDevolverEstoque: preparado === 0,
    };
  }

  function estornarPedido(usuario, pedidoId, { motivo, devolverEstoque, idem } = {}) {
    const m = String(motivo || '').trim();
    if (m.length < 5) throw new Falha(400, 'Descreva o motivo do estorno.');
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (idem && q('SELECT 1 FROM auditoria WHERE acao = ? AND objeto = ? AND detalhe LIKE ?').get('pedido_estornado', num(p.id), `%"idem":"${String(idem).replace(/[%"_]/g, '')}"%`)) return { ok: true, repetido: true };
      if (p.status === 'cancelado') throw new Falha(409, 'Este pedido já foi cancelado.');
      const previa = previaEstorno(p.id);
      if (!previa.recebimentos.length) throw new Falha(409, 'Este pedido não tem recebimento a estornar. Use Cancelar.');
      const t = turnoAberto();
      const feitos = [];
      for (const pr of previa.recebimentos) {
        const r = q('SELECT r.*, tu.fechado_em AS turno_fechado FROM recebimentos r LEFT JOIN turnos tu ON tu.id = r.turno_id WHERE r.id = ?').get(pr.id);
        const ref = 'ESTORNO-TESTE-' + crypto.randomBytes(5).toString('hex').toUpperCase();
        q('INSERT INTO estornos (recebimento_id, turno_id, valor, referencia, motivo, por, criado_em) VALUES (?,?,?,?,?,?,?)').run(r.id, t ? t.id : r.turno_id, r.valor, ref, m.slice(0, 200), usuario.id, agora());
        let efeito;
        if (r.meio === 'dinheiro') {
          if (!r.turno_fechado) {
            const c = api.caixaDoGarcom(r.turno_id, r.garcom_id, true);
            q('INSERT INTO caixa_movimentos (caixa_id, tipo, valor, motivo, por, criado_em) VALUES (?,?,?,?,?,?)').run(c.id, 'sangria', r.valor, `Devolução ao cliente · estorno ${num(p.id)}`, usuario.id, agora());
            q('UPDATE caixas SET conferido_por = NULL, conferido_em = NULL WHERE id = ?').run(c.id);
            efeito = 'gaveta';
          } else {
            api.criarContaInterna({ tipo: 'pagar', categoria: 'Estornos', descricao: `Devolução em dinheiro · pedido ${num(p.id)} · ${ref}`, valor: r.valor, vencimento: hoje(), meio: 'dinheiro' }, quemEquipe(usuario));
            efeito = 'conta_pagar';
          }
        } else {
          const c = q('SELECT * FROM contas WHERE recebimento_id = ?').get(r.id);
          if (c && c.status === 'aberta') {
            q("UPDATE contas SET status = 'cancelada', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run('Estornada: ' + ref, agora(), usuario.id, c.id);
            efeito = 'conta_cancelada';
          } else {
            api.criarContaInterna({ tipo: 'pagar', categoria: 'Estornos', descricao: `Estorno ${r.meio === 'pix' ? 'Pix' : 'cartão'} (teste) · pedido ${num(p.id)} · ${ref}`, valor: r.valor, vencimento: hoje(), meio: r.meio }, quemEquipe(usuario));
            efeito = 'conta_pagar';
          }
        }
        feitos.push({ recebimento: r.id, meio: r.meio, valor: r.valor, referencia: ref, efeito });
      }
      q("UPDATE pedidos SET status = 'cancelado', cancelado_por = ? WHERE id = ?").run(usuario.id, p.id);
      q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE pedido_id = ? AND status <> 'concluido'").run(agora(), p.id);
      if (devolverEstoque) for (const g of ganchos.cancelamento) g(p, usuario);
      auditar(quemEquipe(usuario), 'pedido_estornado', num(p.id), { motivo: m, total: previa.total, devolverEstoque: !!devolverEstoque, estornos: feitos.map((f) => f.referencia), idem: idem || null });
      return { ok: true, total: previa.total, estornos: feitos };
    });
  }

  return { previaEstorno, estornarPedido };
};
