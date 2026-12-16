'use strict';
// Turno, caixa por garçom (fundo, movimentos, contagem física e conferência),
// ajustes de créditos tardios, estornos de teste e relatório do turno.
const crypto = require('node:crypto');

module.exports = function caixa(ctx) {
  const { q, tx, auditar, quemEquipe, agora, nomeMesa, nomeEquipe, num, reais, Falha, pedido, saldo, turnoAberto, resumoPedidoEquipe } = ctx;
  const centavosValidos = (v, max = 10000000) => Number.isInteger(v) && v >= 0 && v <= max;

  // Quem recebe dinheiro e pode ter gaveta: garçons e caixas (a gestão ganha uma quando atende).
  const quemRecebe = () => q("SELECT DISTINCT e.id, e.nome FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel IN ('garcom','caixa') AND e.ativo = 1 ORDER BY e.nome").all();

  function abrirTurno(usuario, { fundos = {} } = {}) {
    return tx(() => {
      if (turnoAberto()) throw new Falha(409, 'Já existe um turno aberto.');
      const r = q('INSERT INTO turnos (aberto_em, aberto_por) VALUES (?,?)').run(agora(), usuario.id);
      const tid = Number(r.lastInsertRowid);
      for (const g of quemRecebe()) {
        const f = Number(fundos[g.id] ?? 0);
        if (!centavosValidos(f)) throw new Falha(400, 'Fundo inválido.');
        // Só com perfil de caixa, a gaveta nasce com o fundo ou no primeiro recebimento.
        if (!f && !q("SELECT 1 FROM equipe_perfis WHERE equipe_id = ? AND papel = 'garcom'").get(g.id)) continue;
        q('INSERT INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,?)').run(tid, g.id, f);
      }
      auditar(quemEquipe(usuario), 'turno_aberto', 'turno ' + tid, { fundos });
      return { turnoId: tid };
    });
  }

  function caixaDoGarcom(turnoId, garcomId, criar) {
    let c = q('SELECT * FROM caixas WHERE turno_id = ? AND garcom_id = ?').get(turnoId, garcomId);
    if (!c && criar) {
      q('INSERT INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,0)').run(turnoId, garcomId);
      c = q('SELECT * FROM caixas WHERE turno_id = ? AND garcom_id = ?').get(turnoId, garcomId);
    }
    return c;
  }
  function garcomAtivo(id) {
    const g = q("SELECT * FROM equipe WHERE id = ? AND EXISTS (SELECT 1 FROM equipe_perfis p WHERE p.equipe_id = equipe.id AND p.papel IN ('garcom','caixa','gestor'))").get(Number(id))
      || q('SELECT * FROM equipe WHERE id = ? AND EXISTS (SELECT 1 FROM caixas c WHERE c.garcom_id = equipe.id)').get(Number(id));
    if (!g) throw new Falha(404, 'Esta pessoa não tem perfil para receber dinheiro.');
    return g;
  }

  function definirFundo(usuario, garcomId, fundo) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Abra o turno antes de informar o fundo.');
      const g = garcomAtivo(garcomId);
      const f = Number(fundo);
      if (!centavosValidos(f)) throw new Falha(400, 'Fundo inválido.');
      const c = caixaDoGarcom(t.id, g.id, true);
      q('UPDATE caixas SET fundo = ?, conferido_por = NULL, conferido_em = NULL WHERE id = ?').run(f, c.id);
      auditar(quemEquipe(usuario), 'fundo_definido', g.nome, { de: c.fundo, para: f, turno: t.id });
      return { ok: true };
    });
  }

  function movimentarCaixa(usuario, { garcomId, tipo, valor, motivo }) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      if (!['suprimento', 'sangria'].includes(tipo)) throw new Falha(400, 'Escolha reforço de troco ou retirada.');
      const v = Number(valor);
      if (!centavosValidos(v) || v < 1) throw new Falha(400, 'Valor inválido.');
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Descreva o motivo do movimento.');
      const g = garcomAtivo(garcomId);
      const c = caixaDoGarcom(t.id, g.id, true);
      if (tipo === 'sangria' && v > esperadoDe(c).esperado) throw new Falha(409, `A retirada passa do que deve haver na gaveta (${reais(esperadoDe(c).esperado)}).`);
      q('INSERT INTO caixa_movimentos (caixa_id, tipo, valor, motivo, por, criado_em) VALUES (?,?,?,?,?,?)').run(c.id, tipo, v, m.slice(0, 140), usuario.id, agora());
      q('UPDATE caixas SET conferido_por = NULL, conferido_em = NULL WHERE id = ?').run(c.id);
      auditar(quemEquipe(usuario), 'caixa_' + tipo, g.nome, { valor: v, motivo: m });
      return { ok: true };
    });
  }

  function esperadoDe(c) {
    const din = q("SELECT COALESCE(SUM(valor),0) AS s, COUNT(*) AS n FROM recebimentos WHERE turno_id = ? AND garcom_id = ? AND meio = 'dinheiro' AND em_ajuste = 0").get(c.turno_id, c.garcom_id);
    const mov = q('SELECT tipo, COALESCE(SUM(valor),0) AS s FROM caixa_movimentos WHERE caixa_id = ? GROUP BY tipo').all(c.id);
    const suprimentos = mov.find((m) => m.tipo === 'suprimento')?.s || 0;
    const sangrias = mov.find((m) => m.tipo === 'sangria')?.s || 0;
    return { dinheiro: din.s, recebimentos: din.n, suprimentos, sangrias, esperado: c.fundo + din.s + suprimentos - sangrias };
  }
  function resumoCaixa(c) {
    const e = esperadoDe(c);
    const diferenca = c.contado == null ? null : c.contado - e.esperado;
    return {
      caixa_id: c.id, garcom_id: c.garcom_id, nome: nomeEquipe(c.garcom_id), fundo: c.fundo, ...e,
      contado: c.contado, diferenca, contado_em: c.contado_em, contado_por: nomeEquipe(c.contado_por),
      justificativa: c.justificativa, conferido_por: nomeEquipe(c.conferido_por), conferido_em: c.conferido_em,
      situacao: c.contado == null ? 'a_contar' : c.conferido_em ? 'conferido' : 'a_conferir',
      movimentos: q('SELECT m.*, e.nome AS por_nome FROM caixa_movimentos m JOIN equipe e ON e.id = m.por WHERE caixa_id = ? ORDER BY m.id').all(c.id),
    };
  }
  function meuCaixa(usuario) {
    const t = turnoAberto();
    if (!t) return null;
    const c = caixaDoGarcom(t.id, usuario.id, false);
    if (!c) return { fundo: 0, dinheiro: 0, recebimentos: 0, suprimentos: 0, sangrias: 0, esperado: 0, contado: null, diferenca: null, situacao: 'a_contar', movimentos: [] };
    return resumoCaixa(c);
  }

  // Contagem física: garçom conta o próprio caixa; gestão pode contar qualquer um.
  function contarCaixa(usuario, garcomId, contado) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      const alvo = usuario.papel === 'gestor' ? Number(garcomId) : usuario.id;
      const g = garcomAtivo(alvo);
      const v = Number(contado);
      if (!centavosValidos(v)) throw new Falha(400, 'Informe o valor contado.');
      const c = caixaDoGarcom(t.id, g.id, true);
      q('UPDATE caixas SET contado = ?, contado_em = ?, contado_por = ?, conferido_por = NULL, conferido_em = NULL, justificativa = NULL WHERE id = ?').run(v, agora(), usuario.id, c.id);
      const r = resumoCaixa(caixaDoGarcom(t.id, g.id, false));
      auditar(quemEquipe(usuario), 'caixa_contado', g.nome, { contado: v, esperado: r.esperado, diferenca: r.diferenca });
      return r;
    });
  }
  function conferirCaixa(usuario, garcomId, justificativa) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      const g = garcomAtivo(garcomId);
      if (usuario.papel !== 'gestor') {
        if (ctx.configNum('caixa_pode_conferir', 0) !== 1) throw new Falha(403, 'A conferência é feita pela gestão, que pode autorizar o perfil Caixa em Políticas.');
        if (g.id === usuario.id) throw new Falha(403, 'Ninguém confere a própria gaveta. Peça à gestão.');
      }
      const c = caixaDoGarcom(t.id, g.id, false);
      if (!c || c.contado == null) throw new Falha(409, `O caixa de ${g.nome} ainda não foi contado.`);
      const r = resumoCaixa(c);
      const j = String(justificativa || '').trim();
      if (r.diferenca !== 0 && j.length < 5) throw new Falha(400, `Há diferença de ${reais(Math.abs(r.diferenca))} ${r.diferenca < 0 ? 'a menos' : 'a mais'}. Escreva a justificativa.`);
      q('UPDATE caixas SET justificativa = ?, conferido_por = ?, conferido_em = ? WHERE id = ?').run(j || null, usuario.id, agora(), c.id);
      auditar(quemEquipe(usuario), 'caixa_conferido', g.nome, { esperado: r.esperado, contado: r.contado, diferenca: r.diferenca, justificativa: j });
      return { ok: true };
    });
  }

  // ---------- Ajustes (créditos tardios ou excedentes) ----------
  const TEXTO_MOTIVO = {
    pix_tardio_cancelado: 'Pagamento confirmado depois que o pedido foi cancelado',
    pix_tardio_turno_fechado: 'Pagamento confirmado depois do fechamento do turno do pedido',
    excedente: 'Pedido recebeu mais que o total',
  };
  function descreverAjuste(a) {
    const r = a.recebimento_id ? q('SELECT referencia, meio, criado_em, turno_id FROM recebimentos WHERE id = ?').get(a.recebimento_id) : null;
    const p = pedido(a.pedido_id);
    return {
      id: a.id, pedido_id: a.pedido_id, numero: num(a.pedido_id), mesa: nomeMesa(p.mesa_id), pedido_status: p.status, turno_pedido: p.turno_id,
      motivo: a.motivo, texto: TEXTO_MOTIVO[a.motivo], valor: a.valor, status: a.status, tratamento: a.tratamento, justificativa: a.justificativa,
      criado_em: a.criado_em, resolvido_em: a.resolvido_em, resolvido_por: nomeEquipe(a.resolvido_por),
      referencia: r?.referencia || null, turno_recebimento: r?.turno_id || a.turno_id,
      estorno: q('SELECT referencia, valor, criado_em FROM estornos WHERE ajuste_id = ?').get(a.id) || null,
    };
  }
  function ajustesPendentes() {
    return q("SELECT * FROM ajustes WHERE status = 'pendente' ORDER BY id").all().map(descreverAjuste);
  }
  function resolverAjuste(usuario, id, { tratamento, justificativa }) {
    return tx(() => {
      const a = q('SELECT * FROM ajustes WHERE id = ?').get(Number(id));
      if (!a) throw new Falha(404, 'Ajuste não encontrado.');
      if (a.status === 'resolvido') return { ok: true, repetido: true };
      if (!['estornar', 'manter'].includes(tratamento)) throw new Falha(400, 'Escolha devolver ao cliente ou manter o crédito.');
      const j = String(justificativa || '').trim();
      if (j.length < 5) throw new Falha(400, 'Escreva a justificativa do tratamento.');
      if (tratamento === 'estornar') {
        const t = turnoAberto();
        q('INSERT INTO estornos (recebimento_id, ajuste_id, turno_id, valor, referencia, motivo, por, criado_em) VALUES (?,?,?,?,?,?,?,?)')
          .run(a.recebimento_id, a.id, t ? t.id : a.turno_id, a.valor, 'ESTORNO-TESTE-' + crypto.randomBytes(5).toString('hex').toUpperCase(), j, usuario.id, agora());
      }
      q("UPDATE ajustes SET status = 'resolvido', tratamento = ?, justificativa = ?, resolvido_por = ?, resolvido_em = ? WHERE id = ?").run(tratamento, j, usuario.id, agora(), a.id);
      auditar(quemEquipe(usuario), 'ajuste_' + tratamento, num(a.pedido_id), { ajuste: a.id, valor: a.valor, justificativa: j });
      return { ok: true };
    });
  }

  // ---------- Relatório ----------
  function relatorioAoVivo(t) {
    const lanc = q(`SELECT r.*, e.nome AS garcom, p.mesa_id, p.origem FROM recebimentos r
      JOIN pedidos p ON p.id = r.pedido_id LEFT JOIN equipe e ON e.id = r.garcom_id WHERE r.turno_id = ? ORDER BY r.id`).all(t.id)
      .map((r) => ({ id: r.id, meio: r.meio, valor: r.valor, entregue: r.entregue, troco: r.troco, referencia: r.referencia, criado_em: r.criado_em,
        garcom: r.garcom || null, pedido_id: r.pedido_id, numero: num(r.pedido_id), mesa: nomeMesa(r.mesa_id), origem: r.origem, em_ajuste: !!r.em_ajuste }));
    const venda = lanc.filter((l) => !l.em_ajuste);
    const soma = (f) => venda.filter(f).reduce((a, r) => a + r.valor, 0);
    const caixas = q('SELECT * FROM caixas WHERE turno_id = ?').all(t.id).map(resumoCaixa).sort((a, b) => a.nome.localeCompare(b.nome));
    const pedidos = q('SELECT * FROM pedidos WHERE turno_id = ?').all(t.id);
    const pagos = pedidos.filter((p) => p.status === 'pago');
    const ajustes = q('SELECT a.* FROM ajustes a JOIN pedidos p ON p.id = a.pedido_id WHERE a.turno_id = ? OR p.turno_id = ? ORDER BY a.id').all(t.id, t.id).map(descreverAjuste);
    const aguardando = pedidos.filter((p) => p.status === 'aguardando_pagamento').map((p) => ({ numero: num(p.id), pedido_id: p.id, mesa: nomeMesa(p.mesa_id), saldo: saldo(p).saldo }));
    const estornos = q('SELECT s.*, e.nome AS por_nome FROM estornos s JOIN equipe e ON e.id = s.por WHERE s.turno_id = ? ORDER BY s.id').all(t.id);
    const emAjuste = lanc.filter((l) => l.em_ajuste).reduce((a, r) => a + r.valor, 0);
    return {
      turno: { id: t.id, aberto_em: t.aberto_em, aberto_por: nomeEquipe(t.aberto_por), fechado_em: t.fechado_em, fechado_por: nomeEquipe(t.fechado_por) },
      vendas: pagos.length, vendido: pagos.reduce((a, p) => a + p.total, 0),
      bruto: soma(() => true), pix: soma((r) => r.meio === 'pix'), dinheiro: soma((r) => r.meio === 'dinheiro'), cartao: soma((r) => r.meio === 'cartao'),
      emAjuste, estornado: estornos.reduce((a, s) => a + s.valor, 0),
      fundos: caixas.reduce((a, c) => a + c.fundo, 0),
      caixas, lancamentos: lanc, ajustes, estornos, aguardando,
      divergencias: ajustes.filter((a) => a.status === 'pendente'),
    };
  }
  function relatorio(turnoId) {
    const t = q('SELECT * FROM turnos WHERE id = ?').get(Number(turnoId));
    if (!t) throw new Falha(404, 'Turno não encontrado.');
    if (!t.fechado_em || !t.resumo) return relatorioAoVivo(t);
    // Turno fechado: a fotografia do fechamento não muda; ajustes posteriores aparecem à parte.
    const foto = JSON.parse(t.resumo);
    foto.ajustesPosteriores = q('SELECT a.* FROM ajustes a JOIN pedidos p ON p.id = a.pedido_id WHERE p.turno_id = ? AND a.criado_em > ? ORDER BY a.id').all(t.id, t.fechado_em).map(descreverAjuste);
    foto.fotografia = true;
    return foto;
  }
  function pendenciasDeFechamento(t) {
    const motivos = [];
    for (const c of q('SELECT * FROM caixas WHERE turno_id = ?').all(t.id).map(resumoCaixa)) {
      const usado = c.fundo > 0 || c.dinheiro > 0 || c.movimentos.length > 0;
      if (!usado) continue;
      if (c.situacao === 'a_contar') motivos.push(`Caixa de ${c.nome} ainda não foi contado.`);
      else if (c.situacao === 'a_conferir') motivos.push(`Caixa de ${c.nome} foi contado e aguarda conferência da gestão.`);
    }
    return motivos;
  }
  function fecharTurno(usuario) {
    return tx(() => {
      const t = turnoAberto();
      if (!t) throw new Falha(409, 'Não há turno aberto.');
      const pend = pendenciasDeFechamento(t);
      if (pend.length) throw new Falha(409, 'Antes de fechar: ' + pend.join(' '));
      q("UPDATE tentativas SET status = 'expirada' WHERE status = 'pendente' AND pedido_id IN (SELECT id FROM pedidos WHERE turno_id = ?)").run(t.id);
      const fechadoEm = agora();
      q('UPDATE turnos SET fechado_em = ?, fechado_por = ? WHERE id = ?').run(fechadoEm, usuario.id, t.id);
      const rel = relatorioAoVivo(q('SELECT * FROM turnos WHERE id = ?').get(t.id));
      q('UPDATE turnos SET resumo = ? WHERE id = ?').run(JSON.stringify(rel), t.id);
      auditar(quemEquipe(usuario), 'turno_fechado', 'turno ' + t.id, { bruto: rel.bruto });
      return { ok: true, relatorio: rel };
    });
  }
  function detalheLancamento(id) {
    const r = q('SELECT r.*, e.nome AS garcom FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id WHERE r.id = ?').get(Number(id));
    if (!r) throw new Falha(404, 'Lançamento não encontrado.');
    const p = pedido(r.pedido_id);
    const ajuste = q('SELECT * FROM ajustes WHERE recebimento_id = ?').get(r.id);
    return {
      lancamento: { ...r, garcom: r.garcom || null, numero: num(r.pedido_id), em_ajuste: !!r.em_ajuste },
      ajuste: ajuste ? descreverAjuste(ajuste) : null,
      pedido: { ...resumoPedidoEquipe(p), mesa: nomeMesa(p.mesa_id), ocupacao_id: p.ocupacao_id, origem: p.origem, garcom: nomeEquipe(p.garcom_id), turno_id: p.turno_id },
    };
  }

  return { quemRecebe, abrirTurno, definirFundo, movimentarCaixa, contarCaixa, conferirCaixa, meuCaixa, ajustesPendentes, resolverAjuste, relatorio, fecharTurno, detalheLancamento, caixaDoGarcom };
};
