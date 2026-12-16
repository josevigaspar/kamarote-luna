'use strict';
// Regras do restaurante. Tudo que envolve preço, saldo, estoque e permissão é decidido aqui, no servidor.
const crypto = require('node:crypto');

class Falha extends Error {
  constructor(status, mensagem) { super(mensagem); this.status = status; }
}

const agora = () => new Date().toISOString();
const reais = (c) => 'R$ ' + (c / 100).toFixed(2).replace('.', ',');
const num = (id) => '#' + String(id).padStart(4, '0');

function criarRegras(db, avisar = () => {}) {
  const cache = new Map();
  const q = (sql) => { let st = cache.get(sql); if (!st) { st = db.prepare(sql); cache.set(sql, st); } return st; };
  const nomeMesa = (id) => id == null ? 'Retirada' : 'Mesa ' + (q('SELECT identificador FROM mesas WHERE id = ?').get(id)?.identificador ?? String(id).padStart(2, '0'));

  const ganchos = { quitacao: [], liberacao: [], tarefa: [], itemVendido: [], cancelamento: [], recebimento: [] };
  const notificarRecebimento = (id) => { const rec = q('SELECT * FROM recebimentos WHERE id = ?').get(Number(id)); for (const g of ganchos.recebimento) g(rec); };
  function tx(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const r = fn();
      db.exec('COMMIT');
      avisar();
      return r;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  }
  function auditar(quem, acao, objeto, detalhe = '') {
    q('INSERT INTO auditoria (quando, quem, acao, objeto, detalhe) VALUES (?,?,?,?,?)')
      .run(agora(), quem, acao, objeto, typeof detalhe === 'string' ? detalhe : JSON.stringify(detalhe));
  }
  const quemEquipe = (u) => `${u.papel}:${u.id}:${u.nome}`;

  // ---------- Leitura básica ----------
  const turnoAberto = () => q('SELECT * FROM turnos WHERE fechado_em IS NULL').get();
  const mesaPorToken = (token) => {
    const m = q('SELECT * FROM mesas WHERE token = ?').get(String(token || ''));
    if (!m) throw new Falha(404, 'Este link de mesa não é válido. Leia novamente o QR da mesa.');
    if (!m.ativa) throw new Falha(410, 'Esta mesa está fora de uso no momento. Chame o garçom.');
    return m;
  };
  const ocupacaoAberta = (mesaId) => q('SELECT * FROM ocupacoes WHERE mesa_id = ? AND encerrada_em IS NULL').get(mesaId);
  function garantirOcupacao(mesaId) {
    let o = ocupacaoAberta(mesaId);
    if (!o) {
      q('INSERT INTO ocupacoes (mesa_id, aberta_em) VALUES (?,?)').run(mesaId, agora());
      o = ocupacaoAberta(mesaId);
      auditar('sistema', 'ocupacao_aberta', nomeMesa(mesaId), { ocupacao: o.id });
    }
    return o;
  }
  const pedido = (id) => q('SELECT * FROM pedidos WHERE id = ?').get(Number(id));
  const itensDo = (pedidoId) => q(`SELECT i.*, t.id AS tarefa_id, t.status AS tarefa_status
      FROM itens i LEFT JOIN tarefas t ON t.item_id = i.id WHERE i.pedido_id = ? ORDER BY i.id`).all(pedidoId);
  const pagoDo = (pedidoId) => q('SELECT COALESCE(SUM(valor),0) AS s FROM recebimentos WHERE pedido_id = ? AND em_ajuste = 0').get(pedidoId).s;
  const nomeEquipe = (id) => (id ? q('SELECT nome FROM equipe WHERE id = ?').get(id)?.nome : null) || null;

  function saldo(p) {
    const pago = pagoDo(p.id);
    return { total: p.total, pago, saldo: Math.max(0, p.total - pago), excedente: Math.max(0, pago - p.total) };
  }

  // Quitação: no primeiro momento em que os recebimentos cobrem o total,
  // grava a quitação e libera cada item uma única vez (item_id é UNIQUE em tarefas).
  function quitarSeCoberto(pedidoId, quem) {
    const p = pedido(pedidoId);
    if (p.status !== 'aguardando_pagamento') return false;
    if (pagoDo(p.id) < p.total) return false;
    const t = agora();
    const mudou = q("UPDATE pedidos SET status = 'pago', quitado_em = ? WHERE id = ? AND status = 'aguardando_pagamento'").run(t, p.id);
    if (mudou.changes !== 1) return false;
    const ins = q("INSERT OR IGNORE INTO tarefas (pedido_id, item_id, destino, status, liberada_em, atualizada_em) VALUES (?,?,?,?,?,?)");
    // Na retirada, bebida pronta já fica separada no balcão; na mesa, o garçom pega na geladeira.
    for (const i of q('SELECT * FROM itens WHERE pedido_id = ?').all(p.id)) ins.run(p.id, i.id, i.destino, p.canal === 'retirada' && i.destino === 'salao' ? 'pronto' : 'na_fila', t, t);
    q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE pedido_id = ? AND tipo = 'pagamento' AND status <> 'concluido'").run(t, p.id);
    auditar(quem, 'pedido_quitado', num(p.id), { total: p.total });
    for (const g of ganchos.quitacao) g(pedido(p.id), quem);
    return true;
  }

  // ---------- Cliente ----------
  function cardapio() {
    return q('SELECT id, nome, categoria, descricao, preco, destino, disponivel, estoque, tempo_preparo FROM produtos ORDER BY categoria = \'Bebidas\', categoria, nome').all()
      .map((p) => {
        const v = api.estoqueVirtual(p.id);
        const estoque = v === undefined ? p.estoque : v;
        return { ...p, estoque, porInsumos: v !== undefined, disponivel: !!p.disponivel, esgotado: estoque === 0, podeVender: !!p.disponivel && estoque !== 0 };
      });
  }

  // Confere itens, disponibilidade, estoque e preço no servidor.
  function montarVenda(itens) {
    if (!Array.isArray(itens) || !itens.length) throw new Falha(400, 'Escolha pelo menos um item.');
    if (itens.length > 40) throw new Falha(400, 'Pedido grande demais. Divida em dois pedidos.');
    const linhas = new Map();
    for (const it of itens) {
      const id = Number(it.produto_id), n = Number(it.qtd);
      if (!Number.isInteger(id) || !Number.isInteger(n) || n < 1 || n > 30) throw new Falha(400, 'Quantidade inválida.');
      // O mesmo produto com observações diferentes fica em linhas separadas; o estoque confere a soma.
      const obs = String(it.observacao ?? '').trim().slice(0, 140);
      const chave = id + '|' + obs;
      const l = linhas.get(chave) || { id, obs, n: 0 };
      l.n += n;
      linhas.set(chave, l);
    }
    let total = 0;
    const venda = [], porProduto = new Map();
    for (const { id, obs, n: qtdLinha } of linhas.values()) {
      const n = (porProduto.get(id) || 0) + qtdLinha;
      porProduto.set(id, n);
      const p = q('SELECT * FROM produtos WHERE id = ?').get(id);
      if (!p) throw new Falha(400, 'Um item do pedido não existe mais.');
      if (!p.disponivel) throw new Falha(409, `${p.nome} está indisponível agora. Remova do pedido.`);
      if (p.estoque !== null && p.estoque < n) throw new Falha(409, p.estoque === 0 ? `${p.nome} esgotou. Remova do pedido.` : `Restam ${p.estoque} de ${p.nome}. Ajuste a quantidade.`);
      total += p.preco * qtdLinha;
      venda.push({ p, n: qtdLinha, obs });
    }
    api.conferirInsumos(venda);
    return { total, venda };
  }
  function inserirItens(pid, venda) {
    const insI = q('INSERT INTO itens (pedido_id, produto_id, nome, preco, qtd, destino, observacao) VALUES (?,?,?,?,?,?,?)');
    for (const { p, n, obs } of venda) {
      const r = insI.run(pid, p.id, p.nome, p.preco, n, p.destino, obs || '');
      if (p.estoque !== null) q('UPDATE produtos SET estoque = estoque - ? WHERE id = ?').run(n, p.id);
      for (const g of ganchos.itemVendido) g(pid, Number(r.lastInsertRowid), p, n);
    }
  }

  function criarPedido(sessao, mesaToken, dados, clienteId = null) {
    return criarPedidoNaMesa(mesaPorToken(mesaToken), sessao, dados, 'cliente', null, clienteId);
  }
  function criarPedidoNaMesa(mesa, sessao, { itens, observacao = '', idem }, origem, garcomId, clienteId = null) {
    if (!idem || typeof idem !== 'string' || idem.length > 80) throw new Falha(400, 'Envio sem identificador. Atualize a página e tente de novo.');
    if (!mesa.ativa) throw new Falha(409, 'Esta mesa está fora de uso.');
    return tx(() => {
      const repetido = q('SELECT id FROM pedidos WHERE sessao_cliente = ? AND idem = ?').get(sessao, idem);
      if (repetido) return { pedidoId: repetido.id, repetido: true };
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'O restaurante ainda não abriu o turno. Chame o garçom.');
      const { total, venda } = montarVenda(itens);
      const ocup = garantirOcupacao(mesa.id);
      const r = q(`INSERT INTO pedidos (ocupacao_id, mesa_id, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, origem, garcom_id, cliente_id)
        VALUES (?,?,?,?,?,?, 'aguardando_pagamento', ?, ?, ?, ?, ?)`).run(ocup.id, mesa.id, turno.id, sessao, idem, total, String(observacao).slice(0, 300), agora(), origem, garcomId, clienteId);
      const pid = Number(r.lastInsertRowid);
      inserirItens(pid, venda);
      auditar(origem === 'garcom' ? 'garcom:' + garcomId : 'cliente', 'pedido_criado', num(pid), { mesa: mesa.id, total, origem });
      return { pedidoId: pid, repetido: false };
    });
  }

  function pedidoDoCliente(sessao, mesaToken, pedidoId) {
    const mesa = mesaPorToken(mesaToken);
    const ocup = ocupacaoAberta(mesa.id);
    const p = pedido(pedidoId);
    if (!p || !ocup || p.sessao_cliente !== sessao || p.ocupacao_id !== ocup.id) throw new Falha(404, 'Pedido não encontrado nesta visita.');
    return p;
  }

  const meioOnline = (m) => { if (!['pix', 'cartao'].includes(m)) throw new Falha(400, 'Escolha Pix ou cartão.'); return m; };
  function criarPix(sessao, mesaToken, pedidoId, dados) {
    return tx(() => criarPixInterno(pedidoDoCliente(sessao, mesaToken, pedidoId), dados, 'cliente', meioOnline(dados.meio || 'pix')));
  }
  function criarPixGarcom(usuario, pedidoId, dados) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      return criarPixInterno(p, dados, quemEquipe(usuario));
    });
  }
  // Cobrança de teste no provedor simulado (Pix ou cartão). Uma por vez em cada pedido.
  function criarPixInterno(p, { valor, idem }, quem, meio = 'pix') {
    {
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido não tem saldo a pagar.');
      if (!turnoAberto()) throw new Falha(409, 'O turno está fechado. Chame o garçom.');
      const ja = q("SELECT * FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id);
      if (ja) return { tentativa: ja, existente: true };
      if (idem) {
        const rep = q('SELECT * FROM tentativas WHERE pedido_id = ? AND idem = ?').get(p.id, String(idem));
        if (rep) return { tentativa: rep, existente: true };
      }
      const { saldo: s } = saldo(p);
      const v = Number(valor);
      if (!Number.isInteger(v) || v < 1) throw new Falha(400, 'Informe um valor válido.');
      if (v > s) throw new Falha(409, `O valor passa do que falta pagar (${reais(s)}).`);
      const ref = (meio === 'pix' ? 'PIXTESTE-' : 'CARTAOTESTE-') + crypto.randomBytes(6).toString('hex').toUpperCase();
      q("INSERT INTO tentativas (pedido_id, meio, valor, referencia, status, idem, criada_em) VALUES (?, ?, ?, ?, 'pendente', ?, ?)")
        .run(p.id, meio, v, ref, String(idem || ref), agora());
      auditar(quem, meio + '_teste_gerado', num(p.id), { valor: v, ref });
      return { tentativa: q('SELECT * FROM tentativas WHERE referencia = ?').get(ref), existente: false };
    }
  }
  function cancelarPixGarcom(usuario, pedidoId) {
    return tx(() => {
      const r = q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(Number(pedidoId));
      if (r.changes) auditar(quemEquipe(usuario), 'pix_teste_cancelado', num(pedidoId));
      return { ok: true };
    });
  }

  function cancelarPix(sessao, mesaToken, pedidoId) {
    return tx(() => {
      const p = pedidoDoCliente(sessao, mesaToken, pedidoId);
      const r = q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      if (r.changes) auditar('cliente', 'pix_teste_cancelado', num(p.id));
      return { ok: true };
    });
  }

  // Simula a notificação do provedor de pagamento (ambiente de teste).
  // Em produção, esta confirmação viria do servidor do provedor, autenticada.
  // Repetir a confirmação não cria outro recebimento nem outro preparo.
  function confirmarPixTeste(referencia) {
    return tx(() => {
      const t = q('SELECT * FROM tentativas WHERE referencia = ?').get(String(referencia || ''));
      if (!t) throw new Falha(404, 'Cobrança de teste não encontrada.');
      if (t.status === 'confirmada') return { repetida: true, pedidoId: t.pedido_id };
      if (t.status === 'recusada') throw new Falha(409, 'Este pagamento já foi recusado. Gere uma nova cobrança.');
      const p = pedido(t.pedido_id);
      const turnoPedido = q('SELECT * FROM turnos WHERE id = ?').get(p.turno_id);
      const aberto = turnoAberto();
      // Pix que chega depois do cancelamento ou do fechamento do turno não muda o histórico:
      // vira um crédito em ajuste, vinculado ao pedido, para a gestão tratar.
      const motivo = p.status === 'cancelado' ? 'pix_tardio_cancelado' : turnoPedido.fechado_em ? 'pix_tardio_turno_fechado' : null;
      const turnoRec = aberto ? aberto.id : p.turno_id;
      q("UPDATE tentativas SET status = 'confirmada', confirmada_em = ? WHERE id = ?").run(agora(), t.id);
      const rec = q('INSERT INTO recebimentos (pedido_id, turno_id, meio, valor, tentativa_id, referencia, criado_em, em_ajuste) VALUES (?,?,?,?,?,?,?,?)')
        .run(p.id, turnoRec, t.meio, t.valor, t.id, t.referencia, agora(), motivo ? 1 : 0);
      const recId = Number(rec.lastInsertRowid);
      notificarRecebimento(recId);
      auditar('provedor-teste', t.meio + '_teste_confirmado', num(p.id), { valor: t.valor, ref: t.referencia, tardio: t.status === 'expirada', motivo });
      if (motivo) {
        q('INSERT INTO ajustes (pedido_id, recebimento_id, turno_id, motivo, valor, criado_em) VALUES (?,?,?,?,?,?)').run(p.id, recId, turnoRec, motivo, t.valor, agora());
        auditar('sistema', 'ajuste_aberto', num(p.id), { motivo, valor: t.valor });
      } else {
        quitarSeCoberto(p.id, 'provedor-teste');
        const ex = saldo(pedido(p.id)).excedente;
        const jaAjustado = q("SELECT COALESCE(SUM(valor),0) AS s FROM ajustes WHERE pedido_id = ? AND motivo = 'excedente'").get(p.id).s;
        if (ex > jaAjustado) {
          q("INSERT INTO ajustes (pedido_id, recebimento_id, turno_id, motivo, valor, criado_em) VALUES (?,?,?, 'excedente', ?, ?)").run(p.id, recId, turnoRec, ex - jaAjustado, agora());
          auditar('sistema', 'ajuste_aberto', num(p.id), { motivo: 'excedente', valor: ex - jaAjustado });
        }
      }
      return { repetida: false, pedidoId: p.id, ajuste: motivo };
    });
  }

  function recusarTeste(referencia) {
    return tx(() => {
      const t = q('SELECT * FROM tentativas WHERE referencia = ?').get(String(referencia || ''));
      if (!t) throw new Falha(404, 'Cobrança de teste não encontrada.');
      if (t.status === 'recusada') return { ok: true, repetida: true };
      if (t.status !== 'pendente') throw new Falha(409, 'Esta cobrança já foi encerrada.');
      q("UPDATE tentativas SET status = 'recusada' WHERE id = ?").run(t.id);
      auditar('provedor-teste', t.meio + '_teste_recusado', num(t.pedido_id), { valor: t.valor, ref: t.referencia });
      return { ok: true };
    });
  }
  // Última cobrança recusada, enquanto nenhuma outra foi tentada depois dela.
  function ultimaRecusa(p) {
    if (p.status !== 'aguardando_pagamento') return null;
    const t = q('SELECT meio, valor, status FROM tentativas WHERE pedido_id = ? ORDER BY id DESC LIMIT 1').get(p.id);
    return t?.status === 'recusada' ? { meio: t.meio, valor: t.valor } : null;
  }

  function chamarGarcom(sessao, mesaToken, { pedidoId, tipo, nota }) {
    const mesa = mesaPorToken(mesaToken);
    return tx(() => {
      const ocup = garantirOcupacao(mesa.id);
      let pid = null;
      if (tipo === 'pagamento') {
        const p = pedidoDoCliente(sessao, mesaToken, pedidoId);
        if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido já está pago.');
        pid = p.id;
      } else if (tipo !== 'ajuda') throw new Falha(400, 'Tipo de chamado inválido.');
      const n = nota == null || nota === '' ? null : Number(nota);
      if (n !== null && (!Number.isInteger(n) || n < 1 || n > 100000)) throw new Falha(400, 'Valor da nota inválido.');
      const aberto = q("SELECT * FROM chamados WHERE ocupacao_id = ? AND tipo = ? AND COALESCE(pedido_id,0) = ? AND status <> 'concluido'").get(ocup.id, tipo, pid || 0);
      if (aberto) {
        if (n !== null) q('UPDATE chamados SET nota = ? WHERE id = ?').run(n, aberto.id);
        return { chamadoId: aberto.id, existente: true };
      }
      const r = q("INSERT INTO chamados (mesa_id, ocupacao_id, pedido_id, sessao_cliente, tipo, nota, status, criado_em) VALUES (?,?,?,?,?,?, 'aberto', ?)")
        .run(mesa.id, ocup.id, pid, sessao, tipo, n, agora());
      auditar('cliente', 'chamado_aberto', nomeMesa(mesa.id), { tipo, pedido: pid });
      return { chamadoId: Number(r.lastInsertRowid), existente: false };
    });
  }

  function tarefaParaCliente(status, destino) {
    if (!status) return 'Aguardando pagamento';
    if (status === 'entregue') return 'Entregue';
    if (destino === 'salao') return 'Garçom vai levar';
    return { na_fila: 'Na fila da cozinha', em_preparo: 'Em preparo', pronto: 'Pronto, a caminho' }[status];
  }

  function visaoCliente(sessao, mesaToken) {
    const mesa = mesaPorToken(mesaToken);
    const ocup = ocupacaoAberta(mesa.id);
    const turno = turnoAberto();
    const pedidos = !ocup ? [] : q('SELECT * FROM pedidos WHERE ocupacao_id = ? AND sessao_cliente = ? ORDER BY id').all(ocup.id, sessao).map((p) => {
      const s = saldo(p);
      const itens = itensDo(p.id).map((i) => ({ nome: i.nome, observacao: i.observacao, qtd: i.qtd, preco: i.preco, situacao: p.status === 'cancelado' ? 'Cancelado' : tarefaParaCliente(i.tarefa_status, i.destino), entregue: i.tarefa_status === 'entregue' }));
      const pix = q("SELECT meio, referencia, valor, criada_em FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id) || null;
      const ch = q("SELECT * FROM chamados WHERE pedido_id = ? AND tipo = 'pagamento' AND status <> 'concluido'").get(p.id);
      const recebimentos = q('SELECT meio, valor, entregue, troco, criado_em FROM recebimentos WHERE pedido_id = ? ORDER BY id').all(p.id);
      const chamado = ch ? { status: ch.status, garcom: nomeEquipe(ch.assumido_por), nota: ch.nota } : null;
      let proximo;
      if (p.status === 'cancelado') proximo = 'Pedido cancelado pela equipe.';
      else if (p.status === 'aguardando_pagamento') {
        if (pix?.meio === 'cartao') proximo = `Cartão de ${reais(pix.valor)} aguardando a resposta da operadora.`;
        else if (pix) proximo = `Pague o Pix de ${reais(pix.valor)}. A tela atualiza sozinha quando o banco confirmar.`;
        else if (chamado && chamado.status === 'assumido') proximo = `${chamado.garcom} está vindo receber ${reais(s.saldo)}${chamado.nota ? ` (nota de ${reais(chamado.nota)}, troco de ${reais(Math.max(0, chamado.nota - s.saldo))})` : ''}.`;
        else if (chamado) proximo = `Garçom chamado para receber ${reais(s.saldo)}${chamado.nota ? `. Você vai pagar com ${reais(chamado.nota)}` : ''}. Aguarde na mesa.`;
        else proximo = `Escolha como pagar ${reais(s.saldo)}. O preparo começa quando o pedido estiver pago.`;
      } else if (itens.every((i) => i.entregue)) proximo = 'Tudo entregue. Bom apetite!';
      else proximo = 'Pago. Os itens estão sendo preparados e serão levados à mesa.';
      return { id: p.id, numero: num(p.id), status: p.status, total: s.total, pago: s.pago, saldo: s.saldo, observacao: p.observacao, criado_em: p.criado_em, itens, pix, recusa: ultimaRecusa(p), chamado, recebimentos, proximo };
    });
    const abertos = pedidos.filter((p) => p.status === 'aguardando_pagamento');
    const faltaPagar = abertos.reduce((a, p) => a + p.saldo, 0);
    let proximoPasso;
    if (!turno) proximoPasso = 'O restaurante ainda não abriu o turno. Chame o garçom.';
    else if (abertos.length) proximoPasso = abertos[0].proximo;
    else if (pedidos.some((p) => p.status === 'pago' && !p.itens.every((i) => i.entregue))) proximoPasso = 'Seu pedido está sendo preparado. Você pode pedir mais quando quiser.';
    else if (pedidos.some((p) => p.status === 'pago')) proximoPasso = 'Tudo entregue. Bom apetite! Para pedir mais, use o cardápio.';
    else proximoPasso = 'Escolha os itens no cardápio e revise o pedido.';
    const ajuda = ocup ? q("SELECT status, assumido_por FROM chamados WHERE ocupacao_id = ? AND sessao_cliente = ? AND tipo = 'ajuda' AND status <> 'concluido'").get(ocup.id, sessao) : null;
    return {
      mesa: { id: mesa.id, nome: nomeMesa(mesa.id) },
      ocupacao: ocup ? ocup.id : null,
      turnoAberto: !!turno,
      faltaPagar, proximoPasso,
      ajuda: ajuda ? { status: ajuda.status, garcom: nomeEquipe(ajuda.assumido_por) } : null,
      cardapio: cardapio().filter((p) => p.disponivel),
      pedidos,
    };
  }

  // ---------- Garçom ----------
  function assumirChamado(usuario, chamadoId) {
    return tx(() => {
      const r = q("UPDATE chamados SET status = 'assumido', assumido_por = ?, assumido_em = ? WHERE id = ? AND status = 'aberto'").run(usuario.id, agora(), Number(chamadoId));
      const c = q('SELECT * FROM chamados WHERE id = ?').get(Number(chamadoId));
      if (!c) throw new Falha(404, 'Chamado não encontrado.');
      if (r.changes !== 1) {
        if (c.assumido_por === usuario.id && c.status === 'assumido') return { ok: true, jaEraSeu: true };
        throw new Falha(409, c.status === 'concluido' ? 'Este chamado já foi concluído.' : `${nomeEquipe(c.assumido_por)} já assumiu este chamado.`);
      }
      auditar(quemEquipe(usuario), 'chamado_assumido', nomeMesa(c.mesa_id), { chamado: c.id });
      return { ok: true };
    });
  }
  // Colegas que podem receber um chamado transferido.
  const colegas = (usuario) => q("SELECT DISTINCT e.id, e.nome FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel = 'garcom' AND e.ativo = 1 AND e.id <> ? ORDER BY e.nome").all(usuario.id);
  function transferirChamado(usuario, chamadoId, para) {
    return tx(() => {
      const c = q('SELECT * FROM chamados WHERE id = ?').get(Number(chamadoId));
      if (!c) throw new Falha(404, 'Chamado não encontrado.');
      if (c.status === 'concluido') throw new Falha(409, 'Este chamado já foi concluído.');
      if (c.status !== 'assumido' || c.assumido_por !== usuario.id) throw new Falha(409, 'Só quem está com o chamado pode transferir.');
      const alvo = colegas(usuario).find((x) => x.id === Number(para));
      if (!alvo) throw new Falha(400, 'Escolha um garçom ativo.');
      q('UPDATE chamados SET assumido_por = ?, assumido_em = ? WHERE id = ?').run(alvo.id, agora(), c.id);
      auditar(quemEquipe(usuario), 'chamado_transferido', nomeMesa(c.mesa_id), { chamado: c.id, para: alvo.nome });
      return { ok: true };
    });
  }
  function concluirChamado(usuario, chamadoId) {
    return tx(() => {
      const c = q('SELECT * FROM chamados WHERE id = ?').get(Number(chamadoId));
      if (!c) throw new Falha(404, 'Chamado não encontrado.');
      if (c.tipo === 'pagamento' && c.status !== 'concluido') {
        const p = pedido(c.pedido_id);
        if (p.status === 'aguardando_pagamento') throw new Falha(409, 'Registre o recebimento antes. O pedido ainda tem saldo.');
      }
      q("UPDATE chamados SET status = 'concluido', concluido_em = ?, assumido_por = COALESCE(assumido_por, ?) WHERE id = ?").run(agora(), usuario.id, c.id);
      auditar(quemEquipe(usuario), 'chamado_concluido', nomeMesa(c.mesa_id), { chamado: c.id });
      return { ok: true };
    });
  }

  function receberDinheiro(usuario, pedidoId, { entregue, idem }) {
    return tx(() => {
      if (idem) {
        const rep = q('SELECT * FROM recebimentos WHERE idem = ?').get(String(idem));
        if (rep) return { recebimento: rep, troco: rep.troco, repetido: true };
      }
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'Não há turno aberto. Peça à gestão para abrir o turno.');
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido não tem saldo a receber.');
      const { saldo: s } = saldo(p);
      const e = Number(entregue);
      if (!Number.isInteger(e) || e < 1 || e > 1000000) throw new Falha(400, 'Informe o valor recebido do cliente.');
      const valor = Math.min(e, s);
      const troco = e - valor;
      q('INSERT OR IGNORE INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,0)').run(turno.id, usuario.id);
      const ref = 'DIN-' + crypto.randomBytes(5).toString('hex').toUpperCase();
      const r = q("INSERT INTO recebimentos (pedido_id, turno_id, meio, valor, entregue, troco, garcom_id, referencia, idem, criado_em) VALUES (?,?, 'dinheiro', ?,?,?,?,?,?,?)")
        .run(p.id, turno.id, valor, e, troco, usuario.id, ref, idem ? String(idem) : null, agora());
      auditar(quemEquipe(usuario), 'dinheiro_recebido', num(p.id), { valor, entregue: e, troco });
      q("UPDATE chamados SET assumido_por = COALESCE(assumido_por, ?), status = CASE WHEN status = 'aberto' THEN 'assumido' ELSE status END, assumido_em = COALESCE(assumido_em, ?) WHERE pedido_id = ? AND tipo = 'pagamento' AND status <> 'concluido'").run(usuario.id, agora(), p.id);
      const quitou = quitarSeCoberto(p.id, quemEquipe(usuario));
      return { recebimento: q('SELECT * FROM recebimentos WHERE id = ?').get(Number(r.lastInsertRowid)), troco, quitou, saldo: saldo(pedido(p.id)).saldo };
    });
  }

  // Cartão na maquininha: registro manual de TESTE até a integração com a maquininha da Luna.
  function receberCartao(usuario, pedidoId, { valor, autorizacao, idem }) {
    return tx(() => {
      if (idem) {
        const rep = q('SELECT * FROM recebimentos WHERE idem = ?').get(String(idem));
        if (rep) return { recebimento: rep, repetido: true };
      }
      const turno = turnoAberto();
      if (!turno) throw new Falha(409, 'Não há turno aberto.');
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, 'Este pedido não tem saldo a receber.');
      const s = saldo(p).saldo;
      const v = Number(valor);
      if (!Number.isInteger(v) || v < 1) throw new Falha(400, 'Informe o valor passado na maquininha.');
      if (v > s) throw new Falha(409, `O valor passa do que falta pagar (${reais(s)}).`);
      const ref = 'CARTAOTESTE-' + (String(autorizacao || '').replace(/[^\w-]/g, '').slice(0, 20) || crypto.randomBytes(4).toString('hex').toUpperCase()) + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
      const r = q("INSERT INTO recebimentos (pedido_id, turno_id, meio, valor, garcom_id, referencia, idem, criado_em) VALUES (?,?, 'cartao', ?,?,?,?,?)")
        .run(p.id, turno.id, v, usuario.id, ref, idem ? String(idem) : null, agora());
      auditar(quemEquipe(usuario), 'cartao_teste_registrado', num(p.id), { valor: v, ref });
      notificarRecebimento(r.lastInsertRowid);
      const quitou = quitarSeCoberto(p.id, quemEquipe(usuario));
      return { recebimento: q('SELECT * FROM recebimentos WHERE id = ?').get(Number(r.lastInsertRowid)), quitou, saldo: saldo(pedido(p.id)).saldo };
    });
  }

  function criarPedidoGarcom(usuario, mesaId, dados) {
    const mesa = q('SELECT * FROM mesas WHERE id = ?').get(Number(mesaId));
    if (!mesa) throw new Falha(404, 'Mesa não encontrada.');
    return criarPedidoNaMesa(mesa, 'garcom:' + usuario.id, dados, 'garcom', usuario.id);
  }

  const TRANSICOES = {
    cozinha: { cozinha: { na_fila: ['em_preparo'], em_preparo: ['pronto'] } },
    garcom: { salao: { na_fila: ['entregue'] }, cozinha: { pronto: ['entregue'] } },
    gestor: { salao: { na_fila: ['entregue'] }, cozinha: { na_fila: ['em_preparo'], em_preparo: ['pronto'], pronto: ['entregue'] } },
  };
  function mudarTarefa(usuario, tarefaId, novo) {
    const t = q('SELECT * FROM tarefas WHERE id = ?').get(Number(tarefaId));
    if (!t) throw new Falha(404, 'Tarefa não encontrada.');
    if (t.status === novo) return { ok: true, repetido: true };
    const ok = TRANSICOES[usuario.papel]?.[t.destino]?.[t.status]?.includes(novo);
    if (!ok) throw new Falha(409, 'Esta etapa já mudou ou não cabe ao seu perfil. A tela foi atualizada.');
    q('UPDATE tarefas SET status = ?, atualizada_em = ?, atualizada_por = ? WHERE id = ? AND status = ?').run(novo, agora(), usuario.id, t.id, t.status);
    auditar(quemEquipe(usuario), 'tarefa_' + novo, num(t.pedido_id), { tarefa: t.id });
    for (const g of ganchos.tarefa) g(t, novo, usuario);
    return { ok: true };
  }
  const atualizarTarefa = (usuario, tarefaId, novo) => tx(() => mudarTarefa(usuario, tarefaId, novo));
  // A cozinha trabalha por pedido: inicia ou termina todos os pratos dele de uma vez.
  function atualizarPedidoCozinha(usuario, pedidoId, novo) {
    const de = { em_preparo: 'na_fila', pronto: 'em_preparo' }[novo];
    if (!de) throw new Falha(400, 'Etapa inválida.');
    return tx(() => {
      const alvo = q("SELECT id FROM tarefas WHERE pedido_id = ? AND destino = 'cozinha' AND status = ? ORDER BY id").all(Number(pedidoId), de);
      for (const t of alvo) mudarTarefa(usuario, t.id, novo);
      return { ok: true, itens: alvo.length, repetido: !alvo.length };
    });
  }

  function cancelarPedido(usuario, pedidoId) {
    return tx(() => {
      const p = pedido(pedidoId);
      if (!p) throw new Falha(404, 'Pedido não encontrado.');
      if (p.status !== 'aguardando_pagamento') throw new Falha(409, p.status === 'pago' ? 'Pedido já pago não se cancela: peça à gestão o estorno (em Relatórios, abra o pedido e use Estornar pedido).' : 'Este pedido já foi cancelado.');
      if (pagoDo(p.id) > 0) throw new Falha(409, 'Este pedido já tem recebimento. Peça à gestão o estorno (em Relatórios, abra o pedido e use Estornar pedido).');
      q("UPDATE pedidos SET status = 'cancelado', cancelado_por = ? WHERE id = ?").run(usuario.id, p.id);
      for (const i of q('SELECT * FROM itens WHERE pedido_id = ?').all(p.id)) q('UPDATE produtos SET estoque = estoque + ? WHERE id = ? AND estoque IS NOT NULL').run(i.qtd, i.produto_id);
      q("UPDATE tentativas SET status = 'expirada' WHERE pedido_id = ? AND status = 'pendente'").run(p.id);
      q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE pedido_id = ? AND status <> 'concluido'").run(agora(), p.id);
      for (const g of ganchos.cancelamento) g(p, usuario);
      auditar(quemEquipe(usuario), 'pedido_cancelado', num(p.id));
      return { ok: true };
    });
  }

  function pendenciasDaOcupacao(ocupId) {
    const motivos = [];
    for (const p of q("SELECT * FROM pedidos WHERE ocupacao_id = ? AND status <> 'cancelado'").all(ocupId)) {
      const s = saldo(p);
      if (p.status === 'aguardando_pagamento') motivos.push(`Pedido ${num(p.id)} ainda tem ${reais(s.saldo)} a pagar.`);
      const falta = q("SELECT COUNT(*) AS n FROM tarefas WHERE pedido_id = ? AND status <> 'entregue'").get(p.id).n;
      if (falta) motivos.push(`Pedido ${num(p.id)} tem ${falta} item(ns) sem entrega registrada.`);
    }
    return motivos;
  }

  function liberarMesa(usuario, mesaId) {
    return tx(() => {
      const ocup = ocupacaoAberta(Number(mesaId));
      if (!ocup) return { ok: true, jaLivre: true };
      const motivos = pendenciasDaOcupacao(ocup.id);
      if (motivos.length) throw new Falha(409, 'A mesa não pode ser liberada: ' + motivos.join(' ') + ' Regularize ou peça à gestão.');
      q('UPDATE ocupacoes SET encerrada_em = ?, encerrada_por = ? WHERE id = ?').run(agora(), usuario.id, ocup.id);
      q("UPDATE chamados SET status = 'concluido', concluido_em = ? WHERE ocupacao_id = ? AND status <> 'concluido'").run(agora(), ocup.id);
      auditar(quemEquipe(usuario), 'mesa_liberada', nomeMesa(ocup.mesa_id), { ocupacao: ocup.id });
      for (const g of ganchos.liberacao) g(ocup.mesa_id, usuario);
      return { ok: true };
    });
  }

  function resumoPedidoEquipe(p) {
    const s = saldo(p);
    return {
      id: p.id, numero: num(p.id), status: p.status, total: s.total, pago: s.pago, saldo: s.saldo, excedente: s.excedente,
      observacao: p.observacao, criado_em: p.criado_em, quitado_em: p.quitado_em, origem: p.origem, garcom: nomeEquipe(p.garcom_id),
      recusa: ultimaRecusa(p),
      itens: itensDo(p.id).map((i) => ({ nome: i.nome, observacao: i.observacao, qtd: i.qtd, preco: i.preco, destino: i.destino, tarefa_id: i.tarefa_id, tarefa_status: i.tarefa_status })),
      pixPendente: q("SELECT meio, valor, referencia FROM tentativas WHERE pedido_id = ? AND status = 'pendente'").get(p.id) || null,
      recebimentos: q('SELECT r.id, r.meio, r.valor, r.entregue, r.troco, r.referencia, r.criado_em, r.em_ajuste, e.nome AS garcom FROM recebimentos r LEFT JOIN equipe e ON e.id = r.garcom_id WHERE r.pedido_id = ? ORDER BY r.id').all(p.id),
    };
  }

  function visaoGarcom(usuario) {
    const turno = turnoAberto();
    const reservasHoje = api.reservasDoSalao();
    const mesas = q('SELECT * FROM mesas ORDER BY CAST(identificador AS INTEGER), identificador').all().filter((m) => api.mesaNoSalaoAgora(m) || ocupacaoAberta(m.id)).map((m) => {
      const o = ocupacaoAberta(m.id);
      const reservas = reservasHoje.filter((r) => r.mesas.some((x) => x.id === m.id)).map((r) => ({ id: r.id, codigo: r.codigo, nome: r.nome, pessoas: r.pessoas, inicio: r.inicio, status: r.status, atrasada: r.atrasada, unidaCom: r.mesas.filter((x) => x.id !== m.id).map((x) => x.nome) }));
      const pedidos = o ? q('SELECT * FROM pedidos WHERE ocupacao_id = ? ORDER BY id').all(o.id).map(resumoPedidoEquipe) : [];
      return { id: m.id, nome: nomeMesa(m.id), ambiente: m.ambiente, lugares: m.lugares, evento_id: m.evento_id, reservas, ocupacao: o ? o.id : null, aberta_em: o?.aberta_em || null, pedidos,
        faltaPagar: pedidos.filter((p) => p.status === 'aguardando_pagamento').reduce((a, p) => a + p.saldo, 0),
        pendencias: o ? pendenciasDaOcupacao(o.id) : [] };
    });
    const chamados = q("SELECT c.*, e.nome AS garcom FROM chamados c LEFT JOIN equipe e ON e.id = c.assumido_por WHERE c.status <> 'concluido' ORDER BY c.id").all().map((c) => {
      const p = c.pedido_id ? pedido(c.pedido_id) : null;
      return { id: c.id, mesa: nomeMesa(c.mesa_id), mesa_id: c.mesa_id, tipo: c.tipo, status: c.status, garcom: c.garcom, meu: c.assumido_por === usuario.id, nota: c.nota, criado_em: c.criado_em,
        pedido: p ? { id: p.id, numero: num(p.id), saldo: saldo(p).saldo } : null };
    });
    const entregas = q(`SELECT t.id, t.status, t.destino, t.liberada_em, i.nome, i.qtd, i.observacao AS item_obs, p.id AS pedido_id, p.mesa_id, p.observacao
      FROM tarefas t JOIN itens i ON i.id = t.item_id JOIN pedidos p ON p.id = t.pedido_id
      WHERE p.canal = 'mesa' AND p.status <> 'cancelado' AND ((t.destino = 'salao' AND t.status = 'na_fila') OR (t.destino = 'cozinha' AND t.status = 'pronto')) ORDER BY t.liberada_em, t.id`).all()
      .map((t) => ({ ...t, mesa: nomeMesa(t.mesa_id), numero: num(t.pedido_id) }));
    return { usuario: { nome: usuario.nome, papel: usuario.papel }, turno: turno ? { id: turno.id, aberto_em: turno.aberto_em } : null, chamados, mesas, entregas,
      colegas: colegas(usuario), caixa: api.meuCaixa(usuario), cardapio: cardapio().filter((p) => p.disponivel), reservas: reservasHoje, retiradas: api.listarRetiradas() };
  }

  // ---------- Caixa (recebe qualquer pedido em aberto; confere só se a política permitir) ----------
  function visaoCaixa(usuario) {
    const turno = turnoAberto();
    const local = (p) => (p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id));
    const abertos = q("SELECT * FROM pedidos WHERE status = 'aguardando_pagamento' ORDER BY id").all()
      .map((p) => ({ ...resumoPedidoEquipe(p), canal: p.canal, mesa_id: p.mesa_id, codigo: p.codigo, nome: p.nome_cliente, mesa: local(p) }));
    const podeConferir = configNum('caixa_pode_conferir', 0) === 1;
    const recebidos = !turno ? [] : q('SELECT r.id, r.meio, r.valor, r.troco, r.criado_em, r.pedido_id, p.mesa_id, p.canal, p.codigo FROM recebimentos r JOIN pedidos p ON p.id = r.pedido_id WHERE r.turno_id = ? AND r.garcom_id = ? AND r.em_ajuste = 0 ORDER BY r.id DESC LIMIT 40').all(turno.id, usuario.id)
      .map((r) => ({ ...r, numero: num(r.pedido_id), mesa: local(r) }));
    return { usuario: { nome: usuario.nome, papel: usuario.papel }, turno: turno ? { id: turno.id, aberto_em: turno.aberto_em } : null, abertos, recebidos,
      caixa: api.meuCaixa(usuario), retiradas: api.listarRetiradas(), cardapio: cardapio().filter((p) => p.disponivel),
      podeConferir, caixas: podeConferir && turno ? api.relatorio(turno.id).caixas.filter((c) => c.garcom_id !== usuario.id) : [] };
  }

  // ---------- Cozinha (sem acesso a valores) ----------
  function visaoCozinha(usuario) {
    const tarefas = q(`SELECT t.id, t.status, t.liberada_em, t.atualizada_em, i.nome, i.qtd, i.observacao AS item_obs, p.id AS pedido_id, p.mesa_id, p.observacao, p.canal, p.nome_cliente, p.codigo, p.previsao_em
      FROM tarefas t JOIN itens i ON i.id = t.item_id JOIN pedidos p ON p.id = t.pedido_id
      WHERE t.destino = 'cozinha' AND p.status <> 'cancelado' AND (t.status IN ('na_fila','em_preparo') OR (t.status = 'pronto' AND t.atualizada_em > ?))
      ORDER BY t.liberada_em, t.id`).all(new Date(Date.now() - 30 * 60000).toISOString())
      .map((t) => ({ ...t, mesa: t.canal === 'retirada' ? `Retirada ${t.codigo} · ${t.nome_cliente}` : nomeMesa(t.mesa_id), numero: num(t.pedido_id) }));
    return { usuario: { nome: usuario.nome, papel: usuario.papel }, tarefas };
  }

  // ---------- Gestão ----------
  function validarProduto(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) { const n = String(d.nome || '').trim(); if (n.length < 2 || n.length > 60) throw new Falha(400, 'Nome do produto deve ter de 2 a 60 caracteres.'); out.nome = n; }
    if (!parcial || d.categoria !== undefined) { const c = String(d.categoria || '').trim(); if (c.length < 2 || c.length > 30) throw new Falha(400, 'Informe a categoria.'); out.categoria = c; }
    if (d.descricao !== undefined) out.descricao = String(d.descricao || '').slice(0, 140);
    if (!parcial || d.preco !== undefined) { const p = Number(d.preco); if (!Number.isInteger(p) || p < 1 || p > 1000000) throw new Falha(400, 'Preço inválido.'); out.preco = p; }
    if (!parcial || d.destino !== undefined) { if (!['cozinha', 'salao'].includes(d.destino)) throw new Falha(400, 'Escolha onde o item é preparado.'); out.destino = d.destino; }
    if (d.disponivel !== undefined) out.disponivel = d.disponivel ? 1 : 0;
    if (d.tempo_preparo !== undefined && d.tempo_preparo !== '' && d.tempo_preparo !== null) { const t = Number(d.tempo_preparo); if (!Number.isInteger(t) || t < 0 || t > 240) throw new Falha(400, 'Tempo de preparo deve ser de 0 a 240 minutos.'); out.tempo_preparo = t; }
    if (d.estoque !== undefined) {
      if (d.estoque === null || d.estoque === '') out.estoque = null;
      else { const e = Number(d.estoque); if (!Number.isInteger(e) || e < 0 || e > 100000) throw new Falha(400, 'Estoque inválido.'); out.estoque = e; }
    }
    return out;
  }
  function criarProduto(usuario, dados) {
    const d = validarProduto(dados, false);
    return tx(() => {
      const r = q('INSERT INTO produtos (nome, categoria, descricao, preco, destino, disponivel, estoque, tempo_preparo, atualizado_em) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(d.nome, d.categoria, d.descricao || '', d.preco, d.destino, d.disponivel ?? 1, d.estoque ?? null, d.tempo_preparo ?? (d.destino === 'cozinha' ? 15 : 0), agora());
      auditar(quemEquipe(usuario), 'produto_criado', d.nome, d);
      return { id: Number(r.lastInsertRowid) };
    });
  }
  function editarProduto(usuario, id, dados) {
    const d = validarProduto(dados, true);
    return tx(() => {
      const p = q('SELECT * FROM produtos WHERE id = ?').get(Number(id));
      if (!p) throw new Falha(404, 'Produto não encontrado.');
      if (d.estoque != null && q('SELECT 1 FROM ficha_tecnica WHERE produto_id = ?').get(p.id)) throw new Falha(409, 'O estoque deste produto é controlado pelos insumos da ficha técnica. Use Estoque para ajustar.');
      const campos = Object.keys(d);
      if (!campos.length) return { ok: true };
      q(`UPDATE produtos SET ${campos.map((c) => c + ' = ?').join(', ')}, atualizado_em = ? WHERE id = ?`).run(...campos.map((c) => d[c]), agora(), p.id);
      auditar(quemEquipe(usuario), 'produto_alterado', p.nome, { antes: Object.fromEntries(campos.map((c) => [c, p[c]])), depois: d });
      return { ok: true };
    });
  }

  function visaoGestor(usuario, base) {
    const t = turnoAberto();
    return {
      usuario: { nome: usuario.nome, papel: usuario.papel },
      produtos: cardapio(),
      garcons: api.quemRecebe(),
      turno: t ? api.relatorio(t.id) : null,
      operacao: api.operacaoAgora(),
      turnos: q('SELECT id, aberto_em, fechado_em FROM turnos ORDER BY id DESC LIMIT 30').all(),
      mesas: api.listarMesas(base),
      equipe: api.listarEquipe(),
      ajustes: api.ajustesPendentes(),
      eventos: api.listarEventos(),
      politicas: api.politicas(),
      retiradas: api.listarRetiradas(),
      reservasHoje: api.reservasDoSalao(),
    };
  }

  // ---------- Sessões ----------
  // Login e contas ficam em modulos/acesso.js. Aqui, só o aparelho anônimo que leu o QR da mesa.
  function sessaoCliente(token) {
    if (token) {
      const s = q("SELECT * FROM sessoes WHERE token = ? AND tipo = 'cliente' AND cliente_id IS NULL AND revogada = 0 AND expira_em > ?").get(token, agora());
      if (s) return { token, nova: false };
    }
    const novo = crypto.randomBytes(24).toString('base64url');
    q("INSERT INTO sessoes (token, tipo, criada_em, expira_em) VALUES (?, 'cliente', ?, ?)").run(novo, agora(), new Date(Date.now() + 24 * 3600e3).toISOString());
    return { token: novo, nova: true };
  }

  const api = {
    Falha, cardapio, criarPedido, criarPix, cancelarPix, confirmarPixTeste, chamarGarcom, visaoCliente, assumirChamado, concluirChamado, receberDinheiro, atualizarTarefa, cancelarPedido, liberarMesa, visaoGarcom, visaoCozinha, visaoGestor, sessaoCliente, recusarTeste, transferirChamado, atualizarPedidoCozinha, visaoCaixa,
    criarProduto, editarProduto, criarPixGarcom, cancelarPixGarcom, receberCartao, criarPedidoGarcom,
  };
  const config = (chave, padrao) => { const v = q('SELECT valor FROM config WHERE chave = ?').get(chave)?.valor; return v === undefined ? padrao : v; };
  const configNum = (chave, padrao = 0) => Number(config(chave, padrao));
  const ctx = { criarPixInterno, config, configNum, ganchos, montarVenda, inserirItens, db, q, tx, auditar, quemEquipe, agora, nomeMesa, nomeEquipe, num, reais, Falha, pedido, saldo, turnoAberto, ocupacaoAberta,
    garantirOcupacao, quitarSeCoberto, resumoPedidoEquipe, cardapio, api };
  Object.assign(api, require('./modulos/acesso')(ctx), require('./modulos/operacao')(ctx), require('./modulos/caixa')(ctx), require('./modulos/estabelecimento')(ctx));
  Object.assign(api, require('./modulos/reservas')(ctx), require('./modulos/retirada')(ctx));
  Object.assign(api, require('./modulos/estoque')(ctx), require('./modulos/financeiro')(ctx), require('./modulos/relatorios')(ctx), require('./modulos/estornos')(ctx));
  return api;

}

module.exports = { criarRegras, Falha };
