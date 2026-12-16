'use strict';
// Insumos, ficha técnica, movimentos de estoque, fornecedores e compras.
// Cada movimento físico guarda a origem (compra, pedido/item ou ajuste) e cada compra gera a conta a pagar.

module.exports = function estoque(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, num, ganchos, api } = ctx;
  const UNIDADES = { un: 'unidade', g: 'grama', ml: 'mililitro' };

  const ficha = (produtoId) => q(`SELECT f.insumo_id, f.quantidade, i.nome, i.unidade, i.estoque, i.custo_medio, i.ativo
    FROM ficha_tecnica f JOIN insumos i ON i.id = f.insumo_id WHERE f.produto_id = ? ORDER BY i.nome`).all(Number(produtoId));
  // Quantas unidades do produto o estoque de insumos permite vender (undefined = sem ficha).
  function estoqueVirtual(produtoId) {
    const f = ficha(produtoId);
    if (!f.length) return undefined;
    return Math.min(...f.map((x) => (x.ativo ? Math.floor(Math.max(0, x.estoque) / x.quantidade) : 0)));
  }
  const custoProduto = (produtoId) => Math.round(ficha(produtoId).reduce((a, x) => a + x.quantidade * x.custo_medio, 0));

  // Chamado na montagem da venda: soma o consumo de todos os itens do pedido por insumo.
  function conferirInsumos(venda) {
    const nec = new Map();
    for (const { p, n } of venda) {
      for (const f of ficha(p.id)) {
        const e = nec.get(f.insumo_id) || { ...f, total: 0, produtos: new Set() };
        e.total += f.quantidade * n;
        e.produtos.add(p.nome);
        nec.set(f.insumo_id, e);
      }
    }
    for (const e of nec.values()) {
      if (e.ativo && e.estoque >= e.total) continue;
      const prod = [...e.produtos].join(', ');
      throw new Falha(409, !e.ativo || e.estoque < e.quantidade ? `${prod} esgotou. Remova do pedido.` : `Não há ${e.nome} suficiente para ${prod}. Ajuste a quantidade.`);
    }
  }

  function movimentar(insumoId, tipo, qtd, extra = {}) {
    const i = q('SELECT * FROM insumos WHERE id = ?').get(insumoId);
    const saldo = i.estoque + qtd;
    let custo = i.custo_medio;
    if (tipo === 'compra' && qtd > 0) {
      const base = Math.max(0, i.estoque);
      custo = (base * i.custo_medio + extra.custo_total) / (base + qtd);
    }
    q('UPDATE insumos SET estoque = ?, custo_medio = ? WHERE id = ?').run(saldo, custo, i.id);
    q(`INSERT INTO estoque_movimentos (insumo_id, tipo, quantidade, saldo_apos, custo_unit, compra_id, pedido_id, item_id, motivo, quando, por)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`).run(i.id, tipo, qtd, saldo, extra.custo_unit ?? (tipo === 'compra' ? extra.custo_total / qtd : i.custo_medio),
      extra.compra_id ?? null, extra.pedido_id ?? null, extra.item_id ?? null, extra.motivo || '', agora(), extra.por || 'sistema');
    return saldo;
  }

  ganchos.itemVendido.push((pedidoId, itemId, p, n) => {
    for (const f of ficha(p.id)) movimentar(f.insumo_id, 'venda', -f.quantidade * n, { pedido_id: pedidoId, item_id: itemId, custo_unit: f.custo_medio });
  });
  ganchos.cancelamento.push((p, usuario) => {
    for (const m of q("SELECT * FROM estoque_movimentos WHERE pedido_id = ? AND tipo = 'venda'").all(p.id)) {
      movimentar(m.insumo_id, 'cancelamento', -m.quantidade, { pedido_id: p.id, item_id: m.item_id, custo_unit: m.custo_unit, motivo: 'Pedido cancelado', por: quemEquipe(usuario) });
    }
  });

  // ---------- Insumos ----------
  function validarInsumo(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) { const n = String(d.nome || '').trim(); if (n.length < 2 || n.length > 60) throw new Falha(400, 'Nome do insumo: de 2 a 60 caracteres.'); out.nome = n; }
    if (!parcial || d.unidade !== undefined) { if (!UNIDADES[d.unidade]) throw new Falha(400, 'Unidade: un, g ou ml.'); out.unidade = d.unidade; }
    if (d.estoque_minimo !== undefined) { const m = Number(d.estoque_minimo); if (!Number.isInteger(m) || m < 0) throw new Falha(400, 'Estoque mínimo inválido.'); out.estoque_minimo = m; }
    if (d.ativo !== undefined) out.ativo = d.ativo ? 1 : 0;
    return out;
  }
  function listarInsumos() {
    return q('SELECT * FROM insumos ORDER BY ativo DESC, nome').all().map((i) => ({
      ...i, ativo: !!i.ativo, custo_medio: Math.round(i.custo_medio * 100) / 100, valor_estoque: Math.round(Math.max(0, i.estoque) * i.custo_medio),
      abaixo: i.ativo && i.estoque <= i.estoque_minimo,
      produtos: q('SELECT p.id, p.nome, f.quantidade FROM ficha_tecnica f JOIN produtos p ON p.id = f.produto_id WHERE f.insumo_id = ? ORDER BY p.nome').all(i.id),
    }));
  }
  function criarInsumo(usuario, dados) {
    const d = validarInsumo(dados, false);
    const inicial = dados.estoque === undefined || dados.estoque === '' ? 0 : Number(dados.estoque);
    if (!Number.isInteger(inicial) || inicial < 0) throw new Falha(400, 'Estoque inicial inválido.');
    return tx(() => {
      if (q('SELECT 1 FROM insumos WHERE nome = ?').get(d.nome)) throw new Falha(409, `Já existe o insumo ${d.nome}.`);
      const r = q('INSERT INTO insumos (nome, unidade, estoque, estoque_minimo, criado_em) VALUES (?,?,0,?,?)').run(d.nome, d.unidade, d.estoque_minimo ?? 0, agora());
      const id = Number(r.lastInsertRowid);
      if (inicial) movimentar(id, 'inicial', inicial, { motivo: 'Saldo inicial', por: quemEquipe(usuario) });
      auditar(quemEquipe(usuario), 'insumo_criado', d.nome, { ...d, inicial });
      return { id };
    });
  }
  function editarInsumo(usuario, id, dados) {
    const d = validarInsumo(dados, true);
    return tx(() => {
      const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(id));
      if (!i) throw new Falha(404, 'Insumo não encontrado.');
      if (d.unidade && d.unidade !== i.unidade && q("SELECT 1 FROM estoque_movimentos WHERE insumo_id = ? AND tipo <> 'inicial'").get(i.id)) throw new Falha(409, 'A unidade não pode mudar depois de haver compras ou vendas.');
      if (d.nome && q('SELECT 1 FROM insumos WHERE nome = ? AND id <> ?').get(d.nome, i.id)) throw new Falha(409, `Já existe o insumo ${d.nome}.`);
      const campos = Object.keys(d);
      if (campos.length) q(`UPDATE insumos SET ${campos.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...campos.map((c) => d[c]), i.id);
      auditar(quemEquipe(usuario), 'insumo_alterado', i.nome, { antes: Object.fromEntries(campos.map((c) => [c, i[c]])), depois: d });
      return { ok: true };
    });
  }
  // Inventário: informa o que foi contado; o sistema registra a diferença como ajuste com motivo.
  function ajustarEstoque(usuario, id, { contado, motivo }) {
    return tx(() => {
      const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(id));
      if (!i) throw new Falha(404, 'Insumo não encontrado.');
      const c = Number(contado);
      if (!Number.isInteger(c) || c < 0) throw new Falha(400, 'Informe a quantidade contada.');
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Escreva o motivo do ajuste (ex.: inventário, quebra, validade).');
      const dif = c - i.estoque;
      if (dif === 0) return { ok: true, diferenca: 0 };
      movimentar(i.id, 'ajuste', dif, { motivo: m.slice(0, 140), por: quemEquipe(usuario) });
      auditar(quemEquipe(usuario), 'estoque_ajustado', i.nome, { antes: i.estoque, contado: c, motivo: m });
      return { ok: true, diferenca: dif };
    });
  }
  function movimentosInsumo(id) {
    const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(id));
    if (!i) throw new Falha(404, 'Insumo não encontrado.');
    return { insumo: i, movimentos: q(`SELECT m.*, c.nota, f.nome AS fornecedor FROM estoque_movimentos m LEFT JOIN compras c ON c.id = m.compra_id LEFT JOIN fornecedores f ON f.id = c.fornecedor_id
      WHERE m.insumo_id = ? ORDER BY m.id DESC LIMIT 150`).all(i.id).map((m) => ({ ...m, pedido: m.pedido_id ? num(m.pedido_id) : null, por: m.por.split(':').pop() })) };
  }

  // ---------- Ficha técnica ----------
  function salvarFicha(usuario, produtoId, { linhas }) {
    return tx(() => {
      const p = q('SELECT * FROM produtos WHERE id = ?').get(Number(produtoId));
      if (!p) throw new Falha(404, 'Produto não encontrado.');
      if (!Array.isArray(linhas) || linhas.length > 30) throw new Falha(400, 'Ficha inválida.');
      const vistas = new Set();
      for (const l of linhas) {
        const iid = Number(l.insumo_id), qtd = Number(l.quantidade);
        if (!q('SELECT 1 FROM insumos WHERE id = ?').get(iid)) throw new Falha(400, 'Insumo inexistente na ficha.');
        if (!Number.isInteger(qtd) || qtd < 1) throw new Falha(400, 'Quantidade da ficha deve ser um número inteiro maior que zero.');
        if (vistas.has(iid)) throw new Falha(400, 'Insumo repetido na ficha.');
        vistas.add(iid);
      }
      const antes = ficha(p.id).map((f) => `${f.quantidade} ${f.unidade} ${f.nome}`);
      q('DELETE FROM ficha_tecnica WHERE produto_id = ?').run(p.id);
      for (const l of linhas) q('INSERT INTO ficha_tecnica (produto_id, insumo_id, quantidade) VALUES (?,?,?)').run(p.id, Number(l.insumo_id), Number(l.quantidade));
      // Com ficha, o controle passa a ser pelos insumos.
      if (linhas.length) q('UPDATE produtos SET estoque = NULL WHERE id = ?').run(p.id);
      auditar(quemEquipe(usuario), 'ficha_alterada', p.nome, { antes, depois: ficha(p.id).map((f) => `${f.quantidade} ${f.unidade} ${f.nome}`) });
      return { ok: true, custo: custoProduto(p.id) };
    });
  }
  function fichaDoProduto(produtoId) {
    const p = q('SELECT id, nome, preco FROM produtos WHERE id = ?').get(Number(produtoId));
    if (!p) throw new Falha(404, 'Produto não encontrado.');
    const linhas = ficha(p.id).map((f) => ({ ...f, custo: Math.round(f.quantidade * f.custo_medio) }));
    const custo = custoProduto(p.id);
    return { produto: p, linhas, custo, margem: p.preco - custo, margem_pct: p.preco ? Math.round((1 - custo / p.preco) * 1000) / 10 : 0, disponivel: estoqueVirtual(p.id) };
  }

  // ---------- Fornecedores ----------
  function listarFornecedores() {
    return q('SELECT * FROM fornecedores ORDER BY ativo DESC, nome').all().map((f) => ({
      ...f, ativo: !!f.ativo,
      aberto: q("SELECT COALESCE(SUM(valor),0) AS s FROM contas WHERE fornecedor_id = ? AND tipo = 'pagar' AND status = 'aberta'").get(f.id).s,
    }));
  }
  function salvarFornecedor(usuario, id, dados) {
    const nome = String(dados.nome ?? '').trim();
    if (nome.length < 2 || nome.length > 80) throw new Falha(400, 'Nome do fornecedor: de 2 a 80 caracteres.');
    const documento = String(dados.documento || '').trim().slice(0, 30), contato = String(dados.contato || '').trim().slice(0, 120);
    return tx(() => {
      if (q('SELECT 1 FROM fornecedores WHERE nome = ? AND id <> ?').get(nome, Number(id) || 0)) throw new Falha(409, `Já existe o fornecedor ${nome}.`);
      if (id) {
        const f = q('SELECT * FROM fornecedores WHERE id = ?').get(Number(id));
        if (!f) throw new Falha(404, 'Fornecedor não encontrado.');
        q('UPDATE fornecedores SET nome = ?, documento = ?, contato = ?, ativo = ? WHERE id = ?').run(nome, documento, contato, dados.ativo === false ? 0 : 1, f.id);
        auditar(quemEquipe(usuario), 'fornecedor_alterado', nome);
        return { id: f.id };
      }
      const r = q('INSERT INTO fornecedores (nome, documento, contato, criado_em) VALUES (?,?,?,?)').run(nome, documento, contato, agora());
      auditar(quemEquipe(usuario), 'fornecedor_criado', nome);
      return { id: Number(r.lastInsertRowid) };
    });
  }

  // ---------- Compras ----------
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(new Date(s + 'T12:00').getTime());
  function registrarCompra(usuario, dados) {
    const { fornecedor_id, nota = '', data, vencimento, itens, pagoAgora, idem } = dados || {};
    if (!dataValida(data)) throw new Falha(400, 'Informe a data da compra.');
    if (!dataValida(vencimento)) throw new Falha(400, 'Informe o vencimento da conta.');
    if (!Array.isArray(itens) || !itens.length || itens.length > 60) throw new Falha(400, 'Inclua pelo menos um item na compra.');
    return tx(() => {
      if (idem) { const rep = q('SELECT id FROM compras WHERE idem = ?').get(String(idem)); if (rep) return { id: rep.id, repetida: true }; }
      const f = q('SELECT * FROM fornecedores WHERE id = ? AND ativo = 1').get(Number(fornecedor_id));
      if (!f) throw new Falha(400, 'Escolha o fornecedor.');
      let total = 0;
      const linhas = itens.map((it) => {
        const i = q('SELECT * FROM insumos WHERE id = ?').get(Number(it.insumo_id));
        const qtd = Number(it.quantidade), custo = Number(it.custo_total);
        if (!i) throw new Falha(400, 'Insumo inexistente na compra.');
        if (!Number.isInteger(qtd) || qtd < 1) throw new Falha(400, `Quantidade de ${i.nome} inválida.`);
        if (!Number.isInteger(custo) || custo < 0 || custo > 100000000) throw new Falha(400, `Valor de ${i.nome} inválido.`);
        total += custo;
        return { i, qtd, custo };
      });
      if (total < 1) throw new Falha(400, 'O total da compra precisa ser maior que zero.');
      const r = q('INSERT INTO compras (fornecedor_id, nota, data, total, idem, criado_em, criado_por) VALUES (?,?,?,?,?,?,?)').run(f.id, String(nota).slice(0, 40), data, total, idem ? String(idem) : null, agora(), usuario.id);
      const cid = Number(r.lastInsertRowid);
      for (const l of linhas) {
        q('INSERT INTO compra_itens (compra_id, insumo_id, quantidade, custo_total) VALUES (?,?,?,?)').run(cid, l.i.id, l.qtd, l.custo);
        movimentar(l.i.id, 'compra', l.qtd, { compra_id: cid, custo_total: l.custo, motivo: `Compra ${f.nome}${nota ? ' · NF ' + nota : ''}`, por: quemEquipe(usuario) });
      }
      const conta = api.criarContaInterna({ tipo: 'pagar', categoria: 'Compras', descricao: `Compra #${cid} · ${f.nome}${nota ? ' · NF ' + nota : ''}`, valor: total, vencimento, fornecedor_id: f.id, compra_id: cid }, quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'compra_registrada', `Compra #${cid}`, { fornecedor: f.nome, total, itens: linhas.map((l) => `${l.qtd} ${l.i.unidade} ${l.i.nome}`) });
      if (pagoAgora) api.baixarContaInterna(usuario, conta, { meio: pagoAgora.meio || 'transferencia', referencia: pagoAgora.referencia || '', valor: total });
      return { id: cid, contaId: conta, total };
    });
  }
  function cancelarCompra(usuario, id, { motivo }) {
    return tx(() => {
      const c = q('SELECT * FROM compras WHERE id = ?').get(Number(id));
      if (!c) throw new Falha(404, 'Compra não encontrada.');
      if (c.status === 'cancelada') return { ok: true, repetido: true };
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Escreva o motivo do cancelamento.');
      const conta = q("SELECT * FROM contas WHERE compra_id = ? AND tipo = 'pagar'").get(c.id);
      if (conta?.status === 'baixada') throw new Falha(409, 'A conta desta compra já foi paga. Registre uma devolução ao fornecedor em vez de cancelar.');
      for (const it of q('SELECT ci.*, i.nome, i.estoque FROM compra_itens ci JOIN insumos i ON i.id = ci.insumo_id WHERE compra_id = ?').all(c.id)) {
        if (it.estoque < it.quantidade) throw new Falha(409, `Parte de ${it.nome} desta compra já foi usada. Faça um ajuste de estoque com motivo.`);
      }
      for (const it of q('SELECT * FROM compra_itens WHERE compra_id = ?').all(c.id)) movimentar(it.insumo_id, 'ajuste', -it.quantidade, { compra_id: c.id, motivo: 'Compra cancelada: ' + m, por: quemEquipe(usuario) });
      q("UPDATE compras SET status = 'cancelada' WHERE id = ?").run(c.id);
      if (conta) q("UPDATE contas SET status = 'cancelada', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run('Compra cancelada: ' + m, agora(), usuario.id, conta.id);
      auditar(quemEquipe(usuario), 'compra_cancelada', `Compra #${c.id}`, { motivo: m });
      return { ok: true };
    });
  }
  function listarCompras() {
    return q(`SELECT c.*, f.nome AS fornecedor, e.nome AS por_nome, ct.id AS conta_id, ct.status AS conta_status, ct.vencimento
      FROM compras c JOIN fornecedores f ON f.id = c.fornecedor_id LEFT JOIN equipe e ON e.id = c.criado_por LEFT JOIN contas ct ON ct.compra_id = c.id AND ct.tipo = 'pagar'
      ORDER BY c.id DESC LIMIT 100`).all().map((c) => ({
      ...c, itens: q('SELECT ci.quantidade, ci.custo_total, i.nome, i.unidade FROM compra_itens ci JOIN insumos i ON i.id = ci.insumo_id WHERE compra_id = ?').all(c.id),
    }));
  }

  void UNIDADES;
  return { estoqueVirtual, custoProduto, conferirInsumos, listarInsumos, criarInsumo, editarInsumo, ajustarEstoque, movimentosInsumo, salvarFicha, fichaDoProduto,
    listarFornecedores, salvarFornecedor, registrarCompra, cancelarCompra, listarCompras };
};
