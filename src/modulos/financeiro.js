'use strict';
// Contas a pagar e a receber, taxas, líquido previsto e repasses.
// A venda é o recebimento; a conta a receber só acompanha quando o dinheiro do Pix/cartão chega. Baixar a conta não cria outra venda.

module.exports = function financeiro(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, num, ganchos, configNum, nomeMesa, nomeEquipe } = ctx;
  const { local, somaMin } = require('./reservas');
  const hoje = () => local().slice(0, 10);
  const somaDias = (dia, n) => somaMin(dia + 'T12:00', n * 1440).slice(0, 10);
  const dataValida = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !Number.isNaN(new Date(s + 'T12:00').getTime());
  const MEIOS_BAIXA = { transferencia: 'Transferência', pix: 'Pix', boleto: 'Boleto', dinheiro: 'Dinheiro', cartao: 'Cartão', repasse: 'Repasse da operadora' };
  const NOME_MEIO = { pix: 'Pix (teste)', cartao: 'Cartão (teste)', dinheiro: 'Dinheiro' };

  function criarContaInterna(d, por) {
    const taxa = d.taxa || 0;
    const r = q(`INSERT INTO contas (tipo, categoria, descricao, valor, taxa, liquido, vencimento, fornecedor_id, compra_id, recebimento_id, meio, criado_em, criado_por)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(d.tipo, d.categoria || '', d.descricao, d.valor, taxa, d.valor - taxa, d.vencimento, d.fornecedor_id ?? null, d.compra_id ?? null, d.recebimento_id ?? null, d.meio ?? null, agora(), por);
    return Number(r.lastInsertRowid);
  }

  // Cada Pix ou cartão recebido vira uma conta a receber da operadora, com taxa e prazo da política (valores fictícios até haver fornecedor).
  ganchos.recebimento.push((rec) => {
    if (rec.em_ajuste || !['pix', 'cartao'].includes(rec.meio)) return;
    const bp = configNum(rec.meio === 'pix' ? 'taxa_pix_bp' : 'taxa_cartao_bp', 0);
    const prazo = configNum(rec.meio === 'pix' ? 'prazo_pix_dias' : 'prazo_cartao_dias', 0);
    const p = q('SELECT * FROM pedidos WHERE id = ?').get(rec.pedido_id);
    const dia = local(new Date(rec.criado_em)).slice(0, 10);
    criarContaInterna({ tipo: 'receber', categoria: 'Vendas', descricao: `${NOME_MEIO[rec.meio]} · pedido ${num(p.id)} · ${p.canal === 'retirada' ? 'Retirada ' + p.codigo : nomeMesa(p.mesa_id)}`,
      valor: rec.valor, taxa: Math.round((rec.valor * bp) / 10000), vencimento: somaDias(dia, prazo), recebimento_id: rec.id, meio: rec.meio }, 'sistema');
  });

  function validarConta(d) {
    if (!['pagar', 'receber'].includes(d.tipo)) throw new Falha(400, 'Escolha pagar ou receber.');
    const descricao = String(d.descricao || '').trim();
    if (descricao.length < 3 || descricao.length > 120) throw new Falha(400, 'Descreva a conta (3 a 120 caracteres).');
    const valor = Number(d.valor);
    if (!Number.isInteger(valor) || valor < 1 || valor > 100000000) throw new Falha(400, 'Informe o valor.');
    if (!dataValida(d.vencimento)) throw new Falha(400, 'Informe o vencimento.');
    return { tipo: d.tipo, descricao, valor, vencimento: d.vencimento, categoria: String(d.categoria || '').trim().slice(0, 40), fornecedor_id: d.fornecedor_id ? Number(d.fornecedor_id) : null };
  }
  function criarConta(usuario, dados) {
    const d = validarConta(dados);
    return tx(() => {
      if (d.fornecedor_id && !q('SELECT 1 FROM fornecedores WHERE id = ?').get(d.fornecedor_id)) throw new Falha(400, 'Fornecedor inexistente.');
      const id = criarContaInterna(d, quemEquipe(usuario));
      auditar(quemEquipe(usuario), 'conta_criada', `Conta #${id}`, d);
      return { id };
    });
  }
  function baixarContaInterna(usuario, id, { valor, meio, referencia, data }) {
    const c = q('SELECT * FROM contas WHERE id = ?').get(Number(id));
    if (!c) throw new Falha(404, 'Conta não encontrada.');
    if (c.status !== 'aberta') throw new Falha(409, c.status === 'baixada' ? 'Esta conta já foi baixada.' : 'Esta conta foi cancelada.');
    const v = valor === undefined || valor === null || valor === '' ? (c.tipo === 'receber' ? c.liquido : c.valor) : Number(valor);
    if (!Number.isInteger(v) || v < 0) throw new Falha(400, 'Valor da baixa inválido.');
    if (!MEIOS_BAIXA[meio]) throw new Falha(400, 'Escolha como foi pago ou recebido.');
    if (data !== undefined && data !== '' && !dataValida(data)) throw new Falha(400, 'Data inválida.');
    const quando = data ? new Date(data + 'T12:00').toISOString() : agora();
    const r = q("UPDATE contas SET status = 'baixada', baixa_valor = ?, baixa_meio = ?, baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ? AND status = 'aberta'")
      .run(v, meio, String(referencia || '').slice(0, 80), quando, usuario.id, c.id);
    if (r.changes !== 1) throw new Falha(409, 'Esta conta já foi baixada.');
    auditar(quemEquipe(usuario), 'conta_baixada', `Conta #${c.id}`, { tipo: c.tipo, valor: v, meio, referencia });
    return { ok: true };
  }
  const baixarConta = (usuario, id, dados) => tx(() => baixarContaInterna(usuario, id, dados || {}));
  function cancelarConta(usuario, id, { motivo }) {
    return tx(() => {
      const c = q('SELECT * FROM contas WHERE id = ?').get(Number(id));
      if (!c) throw new Falha(404, 'Conta não encontrada.');
      if (c.status !== 'aberta') throw new Falha(409, 'Só contas em aberto podem ser canceladas.');
      if (c.compra_id) throw new Falha(409, 'Esta conta é de uma compra: cancele a compra em Compras.');
      if (c.recebimento_id) throw new Falha(409, 'Esta conta acompanha uma venda: ela é baixada pelo repasse.');
      const m = String(motivo || '').trim();
      if (m.length < 3) throw new Falha(400, 'Escreva o motivo.');
      q("UPDATE contas SET status = 'cancelada', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run('Cancelada: ' + m, agora(), usuario.id, c.id);
      auditar(quemEquipe(usuario), 'conta_cancelada', `Conta #${c.id}`, { motivo: m });
      return { ok: true };
    });
  }
  function descreverConta(c) {
    return { ...c, fornecedor: c.fornecedor_id ? q('SELECT nome FROM fornecedores WHERE id = ?').get(c.fornecedor_id)?.nome : null,
      baixado_por_nome: nomeEquipe(c.baixado_por), vencida: c.status === 'aberta' && c.vencimento < hoje(),
      pedido_id: c.recebimento_id ? q('SELECT pedido_id FROM recebimentos WHERE id = ?').get(c.recebimento_id)?.pedido_id : null };
  }
  function listarContas({ tipo, status } = {}) {
    const t = tipo === 'receber' ? 'receber' : 'pagar';
    const st = ['aberta', 'baixada', 'cancelada'].includes(status) ? status : 'aberta';
    const lista = q(`SELECT * FROM contas WHERE tipo = ? AND status = ? ORDER BY ${st === 'aberta' ? 'vencimento, id' : 'baixado_em DESC, id DESC'} LIMIT 300`).all(t, st).map(descreverConta);
    return { tipo: t, status: st, contas: lista, total: lista.reduce((a, c) => a + c.valor, 0), liquido: lista.reduce((a, c) => a + c.liquido, 0) };
  }
  function resumoFinanceiro() {
    const h = hoje(), sete = somaDias(h, 7);
    const s = (sql, ...a) => q(sql).get(...a).s;
    return {
      hoje: h,
      pagarAberto: s("SELECT COALESCE(SUM(valor),0) s FROM contas WHERE tipo='pagar' AND status='aberta'"),
      pagarVencido: s("SELECT COALESCE(SUM(valor),0) s FROM contas WHERE tipo='pagar' AND status='aberta' AND vencimento < ?", h),
      pagar7: s("SELECT COALESCE(SUM(valor),0) s FROM contas WHERE tipo='pagar' AND status='aberta' AND vencimento <= ?", sete),
      receberAberto: s("SELECT COALESCE(SUM(liquido),0) s FROM contas WHERE tipo='receber' AND status='aberta'"),
      receberTaxas: s("SELECT COALESCE(SUM(taxa),0) s FROM contas WHERE tipo='receber' AND status='aberta'"),
      receber7: s("SELECT COALESCE(SUM(liquido),0) s FROM contas WHERE tipo='receber' AND status='aberta' AND vencimento <= ?", sete),
      repasses: repassesPrevistos(),
      taxas: { pix: configNum('taxa_pix_bp'), cartao: configNum('taxa_cartao_bp'), prazoPix: configNum('prazo_pix_dias'), prazoCartao: configNum('prazo_cartao_dias') },
      ultimosRepasses: q('SELECT r.*, e.nome AS por_nome FROM repasses r LEFT JOIN equipe e ON e.id = r.criado_por ORDER BY r.id DESC LIMIT 20').all(),
    };
  }
  // Agrupa o que a operadora deve depositar, por meio e dia previsto.
  function repassesPrevistos() {
    return q(`SELECT meio, vencimento, COUNT(*) AS n, SUM(valor) AS bruto, SUM(taxa) AS taxas, SUM(liquido) AS liquido, GROUP_CONCAT(id) AS ids
      FROM contas WHERE tipo = 'receber' AND status = 'aberta' AND recebimento_id IS NOT NULL GROUP BY meio, vencimento ORDER BY vencimento, meio`).all()
      .map((r) => ({ ...r, ids: r.ids.split(',').map(Number), nomeMeio: NOME_MEIO[r.meio] }));
  }
  function registrarRepasse(usuario, { meio, ids, recebido, referencia, data }) {
    return tx(() => {
      if (!['pix', 'cartao'].includes(meio)) throw new Falha(400, 'Escolha o meio do repasse.');
      if (!Array.isArray(ids) || !ids.length) throw new Falha(400, 'Escolha as vendas deste repasse.');
      const contas = ids.map((id) => q('SELECT * FROM contas WHERE id = ?').get(Number(id)));
      if (contas.some((c) => !c || c.tipo !== 'receber' || c.status !== 'aberta' || c.meio !== meio)) throw new Falha(409, 'Alguma venda escolhida já foi conciliada ou é de outro meio. A tela foi atualizada.');
      const bruto = contas.reduce((a, c) => a + c.valor, 0), taxas = contas.reduce((a, c) => a + c.taxa, 0), liquido = bruto - taxas;
      const v = Number(recebido);
      if (!Number.isInteger(v) || v < 0) throw new Falha(400, 'Informe o valor que caiu na conta.');
      if (data !== undefined && data !== '' && !dataValida(data)) throw new Falha(400, 'Data inválida.');
      const r = q('INSERT INTO repasses (meio, data, bruto, taxas, liquido_previsto, recebido, diferenca, referencia, criado_em, criado_por) VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(meio, data || hoje(), bruto, taxas, liquido, v, v - liquido, String(referencia || '').slice(0, 80), agora(), usuario.id);
      const rid = Number(r.lastInsertRowid);
      for (const c of contas) q("UPDATE contas SET status = 'baixada', repasse_id = ?, baixa_valor = liquido, baixa_meio = 'repasse', baixa_referencia = ?, baixado_em = ?, baixado_por = ? WHERE id = ?").run(rid, `Repasse #${rid}`, agora(), usuario.id, c.id);
      auditar(quemEquipe(usuario), 'repasse_registrado', `Repasse #${rid}`, { meio, vendas: contas.length, bruto, taxas, liquido, recebido: v, diferenca: v - liquido });
      return { id: rid, bruto, taxas, liquido, recebido: v, diferenca: v - liquido };
    });
  }
  function salvarTaxas(usuario, d) {
    return tx(() => {
      const regras = { taxa_pix_bp: [0, 2000], taxa_cartao_bp: [0, 2000], prazo_pix_dias: [0, 60], prazo_cartao_dias: [0, 60] };
      for (const [k, [min, max]] of Object.entries(regras)) {
        if (d[k] === undefined) continue;
        const v = Number(d[k]);
        if (!Number.isInteger(v) || v < min || v > max) throw new Falha(400, 'Taxa ou prazo fora do intervalo.');
        q('INSERT INTO config (chave, valor) VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').run(k, String(v));
      }
      auditar(quemEquipe(usuario), 'taxas_alteradas', 'configuração', d);
      return { ok: true };
    });
  }

  return { criarContaInterna, baixarContaInterna, criarConta, baixarConta, cancelarConta, listarContas, resumoFinanceiro, registrarRepasse, salvarTaxas };
};
