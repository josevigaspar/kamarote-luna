'use strict';
// Gestão: estoque e insumos, compras e fornecedores, contas e repasses, relatórios e ficha técnica.
(() => {
  if (KLP.papel !== 'gestor') return;
  const { dinheiro, esc, api, aviso, hora, dataHora } = KL;
  const P = KLP;
  const dlg = document.querySelector('#dlg');
  const UN = { un: 'un', g: 'g', ml: 'ml' };
  const MEIO = { pix: 'Pix (teste)', cartao: 'Cartão (teste)', dinheiro: 'Dinheiro', transferencia: 'Transferência', boleto: 'Boleto', repasse: 'Repasse da operadora' };
  const diaLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dataBr = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '');
  const custoUnit = (c) => 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  // Carrega dados de uma aba sob demanda e guarda até a próxima ação.
  function carregarAba(chave, url) {
    if (P.estado[chave]) return P.estado[chave];
    if (!P.estado['_' + chave]) {
      P.estado['_' + chave] = true;
      api('GET', url).then((d) => { P.estado[chave] = d; P.estado['_' + chave] = false; P.desenhar(); }).catch((e) => { P.estado['_' + chave] = false; aviso(e.message, true); });
    }
    return null;
  }
  const limpar = (...chaves) => { for (const c of chaves) P.estado[c] = null; };
  P.carregarAba = carregarAba; P.limpar = limpar;

  // ---------- Estoque ----------
  P.vistas.estoque = () => {
    const d = carregarAba('estoque', '/api/gestor/estoque');
    if (!d) return '<p class="vazio">Carregando…</p>';
    const valor = d.insumos.reduce((a, i) => a + i.valor_estoque, 0);
    const alertas = d.insumos.filter((i) => i.abaixo);
    return `<div class="metricas"><div class="metrica"><span>Insumos ativos</span><b>${d.insumos.filter((i) => i.ativo).length}</b></div>
      <div class="metrica"><span>Valor em estoque (custo médio)</span><b>${dinheiro(valor)}</b></div>
      <div class="metrica"><span>Abaixo do mínimo</span><b class="${alertas.length ? 'neg' : ''}">${alertas.length}</b><span>${esc(alertas.map((i) => i.nome).join(', '))}</span></div></div>
      <div class="painel"><div class="linha" style="border:0;padding-top:0"><div><p class="dica">Compras dão entrada; cada venda baixa os insumos da ficha técnica do produto; cancelamento devolve. Ajuste de inventário exige motivo.</p></div>
      <button class="primario" data-acao="novo-insumo">Novo insumo</button></div>
      <div class="rolagem"><table class="tabela"><thead><tr><th>Insumo</th><th class="dir">Saldo</th><th class="dir">Mínimo</th><th class="dir">Custo médio</th><th class="dir">Valor</th><th>Usado em</th><th></th></tr></thead><tbody>
      ${d.insumos.map((i) => `<tr class="${i.ativo ? '' : 'inativa'}"><td><b>${esc(i.nome)}</b></td>
        <td class="num dir ${i.abaixo ? 'neg' : ''}"><b>${i.estoque}</b> ${UN[i.unidade]}${i.abaixo ? ' <span class="selo erro">repor</span>' : ''}</td><td class="num dir">${i.estoque_minimo} ${UN[i.unidade]}</td>
        <td class="num dir">${custoUnit(i.custo_medio)}/${UN[i.unidade]}</td><td class="num dir">${dinheiro(i.valor_estoque)}</td>
        <td class="sub">${i.produtos.map((p) => `${esc(p.nome)} (${p.quantidade} ${UN[i.unidade]})`).join(', ') || '—'}</td>
        <td class="acoes-tab"><button class="link" data-acao="movimentos" data-id="${i.id}">Movimentos</button><button class="link" data-acao="inventario" data-id="${i.id}">Inventário</button><button class="link" data-acao="editar-insumo" data-id="${i.id}">Editar</button></td></tr>`).join('')}
      </tbody></table></div></div>`;
  };
  const insumoDe = (id) => P.estado.estoque.insumos.find((i) => i.id === Number(id));
  function dialogoInsumo(i) {
    P.formulario({ titulo: i ? `Editar ${i.nome}` : 'Novo insumo', campos: [
      { id: 'nome', rotulo: 'Nome', valor: i?.nome, obrigatorio: true, max: 60, dica: 'Ex.: Refrigerante lata, Blend bovino, Pão de hambúrguer' },
      { id: 'unidade', rotulo: 'Unidade de controle', tipo: 'select', valor: i?.unidade || 'un', opcoes: [['un', 'Unidade'], ['g', 'Grama'], ['ml', 'Mililitro']] },
      ...(i ? [] : [{ id: 'estoque', rotulo: 'Saldo inicial', tipo: 'number', valor: 0 }]),
      { id: 'estoque_minimo', rotulo: 'Estoque mínimo (alerta de reposição)', tipo: 'number', valor: i?.estoque_minimo ?? 0 },
      ...(i ? [{ id: 'ativo', rotulo: 'Ativo', tipo: 'check', valor: i.ativo }] : []),
    ] }, async (v) => {
      const corpo = { ...v, estoque_minimo: Number(v.estoque_minimo || 0), ...(i ? {} : { estoque: Number(v.estoque || 0) }) };
      if (i) await api('PATCH', '/api/gestor/insumos/' + i.id, corpo); else await api('POST', '/api/gestor/insumos', corpo);
      limpar('estoque'); aviso('Insumo salvo.');
    });
  }
  async function dialogoMovimentos(id) {
    try {
      const { insumo: i, movimentos } = await api('GET', `/api/gestor/insumos/${id}/movimentos`);
      const nome = { compra: 'Compra', venda: 'Venda', cancelamento: 'Cancelamento', ajuste: 'Ajuste', inicial: 'Saldo inicial' };
      P.mostrar(`<p class="ey">Movimentos de estoque</p><h2>${esc(i.nome)}, saldo ${i.estoque} ${UN[i.unidade]}</h2>
        <div class="rolagem" style="max-height:60vh;margin-top:10px"><table class="tabela"><thead><tr><th>Quando</th><th>Tipo</th><th class="dir">Qtd.</th><th class="dir">Saldo</th><th>Origem</th><th>Por</th></tr></thead><tbody>
        ${movimentos.map((m) => `<tr><td class="num">${dataHora(m.quando)}</td><td>${nome[m.tipo]}</td><td class="num dir ${m.quantidade < 0 ? 'neg' : ''}">${m.quantidade > 0 ? '+' : ''}${m.quantidade}</td><td class="num dir">${m.saldo_apos}</td>
          <td class="sub">${m.compra_id ? `Compra #${m.compra_id}, ${esc(m.fornecedor || '')}${m.nota ? ', NF ' + esc(m.nota) : ''}` : m.pedido ? `Pedido ${esc(m.pedido)}` : ''}${m.motivo && !m.compra_id ? esc(m.motivo) : ''}</td><td>${esc(m.por)}</td></tr>`).join('')}
        </tbody></table></div>`);
    } catch (e) { aviso(e.message, true); }
  }

  // ---------- Compras ----------
  P.vistas.compras = () => {
    const d = carregarAba('estoque', '/api/gestor/estoque');
    if (!d) return '<p class="vazio">Carregando…</p>';
    return `<div class="painel"><div class="linha" style="border:0;padding-top:0"><div><p class="dica">Cada compra dá entrada nos insumos (com custo) e cria a conta a pagar ao fornecedor. Pagar a conta em Financeiro mantém a ligação.</p></div>
      <button class="primario" data-acao="nova-compra" ${d.fornecedores.some((f) => f.ativo) && d.insumos.length ? '' : 'disabled'}>Registrar compra</button></div>
      ${d.compras.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Compra</th><th>Fornecedor</th><th>Itens</th><th class="dir">Total</th><th>Conta</th><th></th></tr></thead><tbody>
      ${d.compras.map((c) => `<tr class="${c.status === 'cancelada' ? 'inativa' : ''}"><td><b>#${c.id}</b><div class="sub">${dataBr(c.data)}${c.nota ? ', NF ' + esc(c.nota) : ''}, ${esc(c.por_nome || '')}</div></td><td>${esc(c.fornecedor)}</td>
        <td class="sub">${c.itens.map((i) => `${i.quantidade} ${UN[i.unidade]} ${esc(i.nome)} (${dinheiro(i.custo_total)})`).join('<br>')}</td><td class="num dir">${dinheiro(c.total)}</td>
        <td>${c.status === 'cancelada' ? '<span class="selo neutro">Cancelada</span>' : c.conta_status === 'baixada' ? '<span class="selo ok">Paga</span>' : `<span class="selo alerta">Vence ${dataBr(c.vencimento)}</span>`}</td>
        <td class="acoes-tab">${c.status !== 'cancelada' && c.conta_status === 'aberta' ? `<button class="link perigo" data-acao="cancelar-compra" data-id="${c.id}">Cancelar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nenhuma compra registrada.</p>'}</div>
      <div class="painel"><div class="linha" style="border:0;padding-top:0"><h2>Fornecedores</h2><button data-acao="novo-fornecedor">Novo fornecedor</button></div>
      ${d.fornecedores.length ? d.fornecedores.map((f) => `<div class="linha"><span><b>${esc(f.nome)}</b>${f.ativo ? '' : ' <span class="selo neutro">inativo</span>'}<br><span class="sub">${esc(f.documento)}${f.contato ? ', ' + esc(f.contato) : ''}</span></span>
        <span class="acoes">${f.aberto ? `<span class="num">a pagar ${dinheiro(f.aberto)}</span>` : ''}<button class="link" data-acao="editar-fornecedor" data-id="${f.id}">Editar</button></span></div>`).join('') : '<p class="vazio">Cadastre o primeiro fornecedor.</p>'}</div>`;
  };
  function dialogoFornecedor(f) {
    P.formulario({ titulo: f ? `Editar ${f.nome}` : 'Novo fornecedor', campos: [
      { id: 'nome', rotulo: 'Nome', valor: f?.nome, obrigatorio: true, max: 80 },
      { id: 'documento', rotulo: 'CNPJ/CPF (opcional)', valor: f?.documento, max: 30 },
      { id: 'contato', rotulo: 'Contato (opcional)', valor: f?.contato, max: 120 },
      ...(f ? [{ id: 'ativo', rotulo: 'Ativo', tipo: 'check', valor: f.ativo }] : []),
    ] }, async (v) => { if (f) await api('PATCH', '/api/gestor/fornecedores/' + f.id, v); else await api('POST', '/api/gestor/fornecedores', v); limpar('estoque'); aviso('Fornecedor salvo.'); });
  }
  function dialogoCompra() {
    const d = P.estado.estoque;
    const opcoesIns = d.insumos.filter((i) => i.ativo).map((i) => `<option value="${i.id}">${esc(i.nome)} (${UN[i.unidade]})</option>`).join('');
    const linha = () => `<div class="linha-compra"><label>Insumo<select name="insumo">${opcoesIns}</select></label>
      <label>Quantidade<input name="qtd" type="number" min="1" inputmode="numeric"></label><label>Valor total (R$)<input name="custo" inputmode="decimal"></label><button type="button" class="link perigo" data-tirar>×</button></div>`;
    const hoje = diaLocal();
    dlg.innerHTML = `<form method="dialog" id="formCompra"><h2>Registrar compra</h2>
      <div class="duas-col"><label>Fornecedor<select id="cFornecedor">${d.fornecedores.filter((f) => f.ativo).map((f) => `<option value="${f.id}">${esc(f.nome)}</option>`).join('')}</select></label><label>Nota fiscal (opcional)<input id="cNota" maxlength="40"></label>
      <label>Data da compra<input id="cData" type="date" value="${hoje}"></label><label>Vencimento da conta<input id="cVenc" type="date" value="${hoje}"></label></div>
      <div id="linhas">${linha()}</div><button type="button" class="link" data-mais>+ outro item</button>
      <label class="check"><input type="checkbox" id="cPago"> Já foi paga (baixa a conta agora)</label>
      <p class="sub" id="cTotal"></p>
      <div class="acoes" style="margin-top:12px"><button class="primario" value="ok">Registrar compra</button><button value="cancelar" formnovalidate>Voltar</button></div></form>`;
    const idem = KL.id();
    const ler = () => [...dlg.querySelectorAll('.linha-compra')].map((l) => ({ insumo_id: Number(l.querySelector('[name=insumo]').value), quantidade: Number(l.querySelector('[name=qtd]').value), custo_total: KL.centavos(l.querySelector('[name=custo]').value) }));
    const total = () => { dlg.querySelector('#cTotal').textContent = 'Total: ' + dinheiro(ler().reduce((a, l) => a + (l.custo_total > 0 ? l.custo_total : 0), 0)); };
    dlg.oninput = total;
    dlg.onclick = (ev) => {
      if (ev.target.closest('[data-mais]')) { dlg.querySelector('#linhas').insertAdjacentHTML('beforeend', linha()); }
      const t = ev.target.closest('[data-tirar]');
      if (t && dlg.querySelectorAll('.linha-compra').length > 1) { t.closest('.linha-compra').remove(); total(); }
    };
    dlg.querySelector('form').onsubmit = async (ev) => {
      if (ev.submitter?.value !== 'ok') return;
      ev.preventDefault();
      const itens = ler();
      if (itens.some((i) => !(i.quantidade > 0) || !(i.custo_total >= 0))) return aviso('Preencha quantidade e valor de cada item.', true);
      ev.submitter.disabled = true;
      try {
        await api('POST', '/api/gestor/compras', { fornecedor_id: Number(dlg.querySelector('#cFornecedor').value), nota: dlg.querySelector('#cNota').value, data: dlg.querySelector('#cData').value,
          vencimento: dlg.querySelector('#cVenc').value, itens, idem, pagoAgora: dlg.querySelector('#cPago').checked ? { meio: 'transferencia' } : null });
        dlg.close(); limpar('estoque', 'financeiro'); aviso('Compra registrada: estoque atualizado e conta a pagar criada.'); P.carregar(true);
      } catch (e) { aviso(e.message, true); ev.submitter.disabled = false; }
    };
    dlg.addEventListener('close', () => { dlg.onclick = null; dlg.oninput = null; }, { once: true });
    total(); dlg.showModal();
  }

  // ---------- Financeiro ----------
  P.vistas.financeiro = () => {
    const tipo = P.estado.finTipo || 'pagar', status = P.estado.finStatus || 'aberta';
    const d = carregarAba('financeiro', `/api/gestor/financeiro?tipo=${tipo}&status=${status}`);
    if (!d) return '<p class="vazio">Carregando…</p>';
    const r = d.resumo;
    const filtro = (k, v, t, atual) => `<button data-acao="fin-filtro" data-k="${k}" data-v="${v}" aria-pressed="${atual === v}">${t}</button>`;
    return `<div class="metricas">
        <div class="metrica"><span>A pagar em aberto</span><b>${dinheiro(r.pagarAberto)}</b><span>${r.pagarVencido ? `<b class="neg">${dinheiro(r.pagarVencido)} vencido</b>` : 'nada vencido'}, ${dinheiro(r.pagar7)} em 7 dias</span></div>
        <div class="metrica"><span>A receber das operadoras (líquido)</span><b>${dinheiro(r.receberAberto)}</b><span>taxas previstas ${dinheiro(r.receberTaxas)}, ${dinheiro(r.receber7)} em 7 dias</span></div>
      </div>
      ${r.repasses.length ? `<div class="painel"><h3>Repasses previstos</h3><p class="dica">Quando o depósito da operadora cair, registre o valor recebido. As vendas continuam as mesmas; só a conta a receber é baixada.</p>
        ${r.repasses.map((x) => `<div class="linha"><span><b>${esc(x.nomeMeio)}</b>, previsto para ${dataBr(x.vencimento)}, ${x.n} venda(s)<br><span class="sub">bruto ${dinheiro(x.bruto)} − taxas ${dinheiro(x.taxas)}</span></span>
          <span class="acoes"><b class="num">${dinheiro(x.liquido)}</b><button data-acao="repasse" data-meio="${x.meio}" data-venc="${x.vencimento}">Registrar repasse</button></span></div>`).join('')}</div>` : ''}
      <div class="painel"><div class="linha" style="border:0;padding-top:0"><h2>Contas</h2><button class="primario" data-acao="nova-conta">Nova conta</button></div>
        <div class="acoes" style="margin:6px 0">${filtro('finTipo', 'pagar', 'A pagar', tipo)}${filtro('finTipo', 'receber', 'A receber', tipo)} <span style="width:12px"></span>${filtro('finStatus', 'aberta', 'Em aberto', status)}${filtro('finStatus', 'baixada', 'Baixadas', status)}${filtro('finStatus', 'cancelada', 'Canceladas', status)}</div>
        ${d.contas.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Vencimento</th><th>Descrição</th><th class="dir">Valor</th>${tipo === 'receber' ? '<th class="dir">Taxa</th><th class="dir">Líquido</th>' : ''}<th>Situação</th><th></th></tr></thead><tbody>
        ${d.contas.map((c) => `<tr><td class="num ${c.vencida ? 'neg' : ''}">${dataBr(c.vencimento)}</td><td><b>${esc(c.descricao)}</b><div class="sub">${esc(c.categoria)}${c.fornecedor ? ', ' + esc(c.fornecedor) : ''}</div></td>
          <td class="num dir">${dinheiro(c.valor)}</td>${tipo === 'receber' ? `<td class="num dir">${dinheiro(c.taxa)}</td><td class="num dir">${dinheiro(c.liquido)}</td>` : ''}
          <td>${c.status === 'aberta' ? (c.vencida ? '<span class="selo erro">Vencida</span>' : '<span class="selo alerta">Em aberto</span>') : c.status === 'baixada' ? `<span class="selo ok">${c.tipo === 'pagar' ? 'Paga' : 'Recebida'} ${c.baixado_em ? dataHora(c.baixado_em) : ''}</span><div class="sub">${esc(MEIO[c.baixa_meio] || '')} ${esc(c.baixa_referencia || '')}, ${esc(c.baixado_por_nome || '')}</div>` : `<span class="selo neutro">Cancelada</span><div class="sub">${esc(c.baixa_referencia || '')}</div>`}</td>
          <td class="acoes-tab">${c.status === 'aberta' && !c.recebimento_id ? `<button class="link" data-acao="baixar-conta" data-id="${c.id}">${c.tipo === 'pagar' ? 'Pagar' : 'Receber'}</button>` : ''}${c.status === 'aberta' && !c.compra_id && !c.recebimento_id ? `<button class="link perigo" data-acao="cancelar-conta" data-id="${c.id}">Cancelar</button>` : ''}${c.pedido_id ? `<button class="link" data-acao="conciliacao" data-id="${c.pedido_id}">Pedido</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div><p class="sub" style="margin-top:6px">Total: ${dinheiro(d.total)}${tipo === 'receber' ? `, líquido ${dinheiro(d.liquido)}` : ''}</p>` : '<p class="vazio">Nenhuma conta nesta lista.</p>'}</div>
      ${r.ultimosRepasses.length ? `<div class="painel"><h3>Repasses registrados</h3>${r.ultimosRepasses.map((x) => `<div class="linha"><span>#${x.id}, ${esc(MEIO[x.meio])}, ${dataBr(x.data)}, ${esc(x.por_nome || '')}${x.referencia ? ', ' + esc(x.referencia) : ''}</span><span class="num">${dinheiro(x.recebido)}${x.diferenca ? ` <b class="neg">(${x.diferenca > 0 ? '+' : '−'}${dinheiro(Math.abs(x.diferenca))})</b>` : ''}</span></div>`).join('')}</div>` : ''}
      <p class="dica">Taxas e prazos das operadoras ficam em <button class="link" data-aba="config" data-secao="pagamentos">Configurações</button></p>`;
  };
  // ---------- Relatórios ----------
  P.vistas.relatorios = () => {
    const f = P.estado.relFiltros || { de: diaLocal(), ate: diaLocal(), canal: '', meio: '', garcom: '', turno: '', busca: '' };
    const url = '/api/gestor/relatorio?' + new URLSearchParams(f).toString();
    const d = carregarAba('rel:' + url, url);
    const sel = (nome, opcoes, atual) => `<select name="${nome}">${opcoes.map(([v, t]) => `<option value="${v}" ${String(v) === String(atual) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const form = `<form class="filtro-dia painel" data-form="relatorio">
      <label>De<input type="date" name="de" value="${f.de}"></label><label>Até<input type="date" name="ate" value="${f.ate}"></label>
      <label>Canal${sel('canal', [['', 'Todos'], ['mesa', 'Mesa'], ['retirada', 'Retirada']], f.canal)}</label>
      <label>Meio${sel('meio', [['', 'Todos'], ['dinheiro', 'Dinheiro'], ['pix', 'Pix (teste)'], ['cartao', 'Cartão (teste)']], f.meio)}</label>
      <label>Recebido por${sel('garcom', [['', 'Todos'], ['cliente', 'Cliente (celular)'], ...(d?.garcons || P.dados.garcons).map((g) => [g.id, esc(g.nome)])], f.garcom)}</label>
      <label>Turno${sel('turno', [['', 'Todos'], ...(d?.turnos || []).map((t) => [t.id, `${t.id}, ${dataHora(t.aberto_em)}`])], f.turno)}</label>
      <label>Busca<input type="search" name="busca" value="${esc(f.busca || '')}" maxlength="60" placeholder="Pedido, mesa, produto"></label>
      <button class="primario" type="submit">Filtrar</button><button type="button" class="link" data-acao="rel-limpar">Hoje, tudo</button><a class="botao" href="${esc(url.replace('relatorio?', 'relatorio.csv?'))}" download>Baixar planilha (CSV)</a></form>`;
    if (!d) return form + '<p class="vazio">Carregando…</p>';
    const t = d.totais;
    const bloco = (titulo, lista, campo) => `<div class="painel"><h3>${titulo}</h3>${lista.length ? lista.map((g) => `<div class="linha"><button class="link" data-acao="rel-filtrar" data-campo="${campo}" data-valor="${esc(g.chave)}">${esc(g.rotulo)}</button><span class="num">${dinheiro(g.valor)} <span class="sub">· ${g.qtd} lanç., ${g.pedidos} ped.</span></span></div>`).join('') : '<p class="vazio">Sem dados.</p>'}</div>`;
    // Uma série só, um tom só: o comprimento da barra é o valor, escrito ao lado.
    const barras = (titulo, lista) => { const max = Math.max(1, ...lista.map((g) => g.valor)); return `<figure class="painel barras"><figcaption>${titulo}</figcaption>${lista.map((g) => `<div class="barra" tabindex="0" title="${esc(g.rotulo)}: ${dinheiro(g.valor)}${t.bruto ? `, ${Math.round((g.valor / t.bruto) * 100)}% do recebido` : ''}"><span>${esc(g.rotulo)}</span><i><b style="width:${(g.valor / max) * 100}%"></b></i><span class="num">${dinheiro(g.valor)}</span></div>`).join('')}</figure>`; };
    return form + `<div class="metricas">
        <div class="metrica"><span>Recebido</span><b>${dinheiro(t.bruto)}</b><span>${t.pedidos} ${t.pedidos === 1 ? 'pedido' : 'pedidos'}, ticket ${dinheiro(t.ticket)}</span></div>
        ${d.vendido === null ? '' : `<div class="metrica"><span>Vendido no período</span><b>${dinheiro(d.vendido)}</b><span>pedidos feitos, pagos ou não</span></div><div class="metrica"><span>A receber</span><b>${dinheiro(d.aReceber)}</b><span>pedidos ainda em aberto</span></div>`}
        <div class="metrica"><span>Estornos e taxas</span><b>${dinheiro(t.estornos + t.taxas)}</b><span>estornos ${dinheiro(t.estornos)}, taxas ${dinheiro(t.taxas)}, líquido ${dinheiro(t.liquido)}</span></div>
        <div class="metrica"><span>Custo dos insumos (CMV)</span><b>${dinheiro(t.cmv)}</b><span>pela ficha técnica</span></div>
        <div class="metrica"><span>Margem após estornos, taxas e insumos</span><b>${dinheiro(t.margem)}</b></div></div>
      ${d.porHora.length ? `<div class="grade-2">${barras('Recebido por hora', d.porHora)}${barras('Recebido por categoria', d.porCategoria)}</div>` : ''}
      <div class="grade">${bloco('Por canal', d.porCanal, 'canal')}${bloco('Por meio', d.porMeio, 'meio')}${bloco('Por quem recebeu', d.porGarcom, 'garcom')}${d.porDia.length > 1 ? bloco('Por dia', d.porDia, 'dia') : ''}</div>
      ${d.estornos.length ? `<div class="painel"><h3>Estornos no período</h3>${d.estornos.map((x) => `<div class="linha"><span>${dataHora(x.criado_em)}, ${esc(x.numero)}, ${esc(x.mesa)}, ${esc(MEIO[x.meio])}, ${esc(x.por_nome)}<br><span class="sub">${esc(x.motivo)}</span></span><span class="acoes"><b class="num neg">−${dinheiro(x.valor)}</b><button class="link" data-acao="conciliacao" data-id="${x.pedido_id}">Pedido</button></span></div>`).join('')}</div>` : ''}
      <div class="painel"><h3 style="margin-bottom:8px">Lançamentos (${t.lancamentos})</h3>${d.lancamentos.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Quando</th><th>Pedido</th><th>Local</th><th>Meio</th><th class="dir">Valor</th><th class="dir">Taxa</th><th>Recebido por</th><th></th></tr></thead><tbody>
      ${d.lancamentos.map((l) => `<tr><td class="num">${dataHora(l.criado_em)}</td><td>${esc(l.numero)}</td><td>${esc(l.mesa)}</td><td>${esc(MEIO[l.meio])}</td><td class="num dir">${dinheiro(l.valor)}</td><td class="num dir">${l.taxa ? dinheiro(l.taxa) : '—'}</td><td>${esc(l.garcom)}</td>
        <td class="acoes-tab"><button class="link" data-acao="lancamento" data-id="${l.id}">Lançamento</button><button class="link" data-acao="conciliacao" data-id="${l.pedido_id}">Pedido</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nenhum lançamento com estes filtros.</p>'}</div>`;
  };
  P.formularios.relatorio = (form) => {
    P.estado.relFiltros = Object.fromEntries(['de', 'ate', 'canal', 'meio', 'garcom', 'turno', 'busca'].map((k) => [k, form.elements[k].value]));
    P.desenhar();
  };

  const ACAO = { pedido_criado: 'Pedido feito', retirada_criada: 'Retirada pedida', pix_teste_gerado: 'Pix gerado', cartao_teste_gerado: 'Cartão iniciado', pix_teste_confirmado: 'Pix aprovado', cartao_teste_confirmado: 'Cartão aprovado', pix_teste_recusado: 'Pix recusado', cartao_teste_recusado: 'Cartão recusado', pix_teste_cancelado: 'Cobrança cancelada', cartao_teste_registrado: 'Cartão registrado na maquininha', dinheiro_recebido: 'Dinheiro recebido', pedido_quitado: 'Pedido pago, preparo liberado', pedido_cancelado: 'Pedido cancelado', pedido_estornado: 'Pedido estornado', tarefa_em_preparo: 'Preparo iniciado', tarefa_pronto: 'Item pronto', tarefa_entregue: 'Item entregue', retirada_previsao: 'Previsão ajustada', retirada_entregue: 'Retirado pelo cliente' };
  async function dialogoConciliacao(id) {
    try {
      const c = await api('GET', `/api/gestor/pedidos/${id}/conciliacao`);
      const p = c.pedido;
      const tipoMov = { venda: 'Saída por venda', cancelamento: 'Devolução (cancelado)' };
      P.mostrar(`<p class="ey">Conciliação do pedido</p><h2>${esc(p.numero)}, ${esc(p.local)}, ${dinheiro(p.total)}</h2>
        <p class="sub">${p.status === 'pago' ? 'Pago' : p.status === 'cancelado' ? 'Cancelado' : 'Falta ' + dinheiro(p.saldo)}, criado ${dataHora(p.criado_em)}, ${p.origem === 'cliente' ? 'pelo cliente' : 'por ' + esc(p.garcom || p.origem)}, turno ${p.turno_id}</p>
        <p class="ey" style="margin-top:12px">Itens</p>${c.itens.map((i) => `<div class="item-pedido"><span>${i.qtd}× ${esc(i.nome)} <span class="sub">${esc({ na_fila: 'na fila', em_preparo: 'em preparo', pronto: 'pronto', entregue: 'entregue' }[i.tarefa] || 'aguardando pagamento')}</span>${i.observacao ? `<span class="obs-item">${esc(i.observacao)}</span>` : ''}</span><span class="num">${dinheiro(i.qtd * i.preco)}</span></div>`).join('')}
        <p class="ey" style="margin-top:12px">Movimento físico (estoque)</p>${c.estoque.length ? c.estoque.map((m) => `<div class="item-pedido"><span>${tipoMov[m.tipo] || m.tipo}: ${Math.abs(m.quantidade)} ${UN[m.unidade]} ${esc(m.nome)} <span class="sub">saldo ${m.saldo_apos}</span></span><span class="num">custo ${dinheiro(m.custo)}</span></div>`).join('') : '<p class="sub">Sem insumos controlados.</p>'}
        <p class="ey" style="margin-top:12px">Movimento financeiro</p>${c.recebimentos.length ? c.recebimentos.map((r) => `<div class="item-pedido"><span>${esc(MEIO[r.meio])} ${hora(r.criado_em)}${r.garcom ? ', ' + esc(r.garcom) : ''}${r.em_ajuste ? ', em ajuste' : ''}<br><span class="sub">${esc(r.referencia)}${r.conta_id ? `, conta a receber #${r.conta_id}: ${r.conta_status === 'baixada' ? `conciliada no repasse #${r.repasse_id || ''}` : `líquido ${dinheiro(r.liquido)} previsto ${dataBr(r.vencimento)}`}` : r.meio === 'dinheiro' ? ', gaveta de quem recebeu' : ''}</span></span><span class="num">${dinheiro(r.valor)}</span></div>`).join('') : '<p class="sub">Sem recebimentos.</p>'}
        ${c.estornos.length ? `<p class="ey" style="margin-top:12px">Estornos</p>${c.estornos.map((x) => `<div class="item-pedido"><span>${esc(MEIO[x.meio])}, ${dataHora(x.criado_em)}, ${esc(x.por_nome)}<br><span class="sub">${esc(x.referencia)}, ${esc(x.motivo)}</span></span><span class="num neg">−${dinheiro(x.valor)}</span></div>`).join('')}` : ''}
        <details style="margin-top:12px"><summary>Linha do tempo (${c.historico.length})</summary><div class="historico">${c.historico.map((h) => `<div><b>${hora(h.quando)}</b> ${esc(ACAO[h.acao] || h.acao.replace(/_/g, ' '))} <span class="sub">${esc(h.quem === 'provedor-teste' ? 'banco de teste' : h.quem.split(':').pop())}</span></div>`).join('')}</div></details>
        ${c.recebimentos.some((r) => !r.em_ajuste) && p.status !== 'cancelado' ? `<div class="acoes" style="margin-top:14px"><button class="perigo" data-acao="estornar" data-id="${p.id}">Estornar pedido…</button></div>` : ''}
        ${c.ajustes.length ? `<p class="ey" style="margin-top:12px">Ajustes</p>${c.ajustes.map((a) => `<div class="item-pedido"><span>${esc(a.motivo.replace(/_/g, ' '))}, ${esc(a.status)}${a.tratamento ? ', ' + esc(a.tratamento) : ''}</span><span class="num">${dinheiro(a.valor)}</span></div>`).join('')}` : ''}`);
    } catch (e) { aviso(e.message, true); }
  }

  async function dialogoEstorno(id) {
    try {
      const pv = await api('GET', `/api/gestor/pedidos/${id}/estorno`);
      const idem = KL.id();
      P.formulario({ titulo: `Estornar ${pv.pedido.numero}: ${pv.pedido.local}`,
        subtitulo: `Devolve <b>${dinheiro(pv.total)}</b> ao cliente (pagamento de teste) e cancela o pedido. Fica registrado com seu nome.<br>${pv.recebimentos.map((r) => `• ${esc(MEIO[r.meio])} ${dinheiro(r.valor)}: ${esc(r.efeito)}`).join('<br>')}`,
        campos: [{ id: 'motivo', rotulo: 'Motivo', obrigatorio: true, max: 200, dica: 'Ex.: prato errado, cliente desistiu antes do preparo' },
          { id: 'devolverEstoque', rotulo: 'Devolver os insumos ao estoque (nada foi preparado)', tipo: 'check', valor: pv.sugerirDevolverEstoque }], botao: 'Estornar', perigo: true },
      async (v) => { const r = await api('POST', `/api/gestor/pedidos/${id}/estornar`, { ...v, idem }); for (const k of Object.keys(P.estado)) if (k.startsWith('rel:')) P.estado[k] = null; limpar('financeiro', 'estoque'); aviso(`Estorno de ${dinheiro(r.total)} registrado.`); P.carregar(true); });
    } catch (e) { aviso(e.message, true); }
  }

  // ---------- Ficha técnica ----------
  async function dialogoFicha(produtoId) {
    try {
      const [f, est] = await Promise.all([api('GET', `/api/gestor/produtos/${produtoId}/ficha`), P.estado.estoque || api('GET', '/api/gestor/estoque')]);
      P.estado.estoque = est;
      const ops = (sel) => est.insumos.filter((i) => i.ativo).map((i) => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.nome)} (${UN[i.unidade]})</option>`).join('');
      const linha = (l) => `<div class="linha-ficha" style="display:grid;grid-template-columns:2fr 1fr auto;gap:8px;align-items:end"><label>Insumo<select name="insumo">${ops(l?.insumo_id)}</select></label><label>Quantidade por porção<input name="qtd" type="number" min="1" value="${l?.quantidade ?? ''}"></label><button type="button" class="link perigo" data-tirar>×</button></div>`;
      dlg.innerHTML = `<form method="dialog"><p class="ey">Ficha técnica</p><h2>${esc(f.produto.nome)}, ${dinheiro(f.produto.preco)}</h2>
        <p class="sub" style="margin:6px 0">Custo atual <b>${dinheiro(f.custo)}</b>, margem <b>${dinheiro(f.margem)}</b> (${String(f.margem_pct).replace('.', ',')}%)${f.disponivel !== undefined && f.disponivel !== null ? `, dá para vender ${f.disponivel}` : ''}</p>
        <p class="dica">Com ficha, o estoque do produto passa a ser calculado pelos insumos. Deixe vazio para não controlar.</p>
        <div id="linhasFicha">${f.linhas.map(linha).join('') || ''}</div>${est.insumos.length ? '<button type="button" class="link" data-mais>+ insumo</button>' : '<p class="sub">Cadastre insumos na aba Estoque.</p>'}
        <div class="acoes" style="margin-top:12px"><button class="primario" value="ok">Salvar ficha</button><button value="cancelar" formnovalidate>Voltar</button></div></form>`;
      dlg.onclick = (ev) => {
        if (ev.target.closest('[data-mais]')) dlg.querySelector('#linhasFicha').insertAdjacentHTML('beforeend', linha());
        const t = ev.target.closest('[data-tirar]'); if (t) t.closest('.linha-ficha').remove();
      };
      dlg.querySelector('form').onsubmit = async (ev) => {
        if (ev.submitter?.value !== 'ok') return;
        ev.preventDefault();
        const linhas = [...dlg.querySelectorAll('.linha-ficha')].map((l) => ({ insumo_id: Number(l.querySelector('[name=insumo]').value), quantidade: Number(l.querySelector('[name=qtd]').value) }));
        try { const r = await api('PUT', `/api/gestor/produtos/${produtoId}/ficha`, { linhas }); dlg.close(); limpar('estoque'); aviso(`Ficha salva. Custo por porção: ${dinheiro(r.custo)}.`); P.carregar(true); } catch (e) { aviso(e.message, true); }
      };
      dlg.addEventListener('close', () => { dlg.onclick = null; }, { once: true });
      dlg.showModal();
    } catch (e) { aviso(e.message, true); }
  }

  Object.assign(P.acoes, {
    'novo-insumo': () => dialogoInsumo(null),
    'editar-insumo': (b) => dialogoInsumo(insumoDe(b.dataset.id)),
    'movimentos': (b) => dialogoMovimentos(b.dataset.id),
    'inventario': (b) => { const i = insumoDe(b.dataset.id); P.formulario({ titulo: `Inventário: ${i.nome}`, subtitulo: `Saldo no sistema: <b>${i.estoque} ${UN[i.unidade]}</b>. Informe o que foi contado; a diferença vira ajuste com seu nome.`,
      campos: [{ id: 'contado', rotulo: `Quantidade contada (${UN[i.unidade]})`, tipo: 'number', obrigatorio: true }, { id: 'motivo', rotulo: 'Motivo', obrigatorio: true, max: 140, dica: 'Ex.: inventário semanal, quebra, validade' }], botao: 'Registrar' },
      async (v) => { const r = await api('POST', `/api/gestor/insumos/${i.id}/ajuste`, { contado: Number(v.contado), motivo: v.motivo }); limpar('estoque'); aviso(r.diferenca ? `Ajuste de ${r.diferenca > 0 ? '+' : ''}${r.diferenca} ${UN[i.unidade]} registrado.` : 'Contagem bate com o sistema.'); }); },
    'novo-fornecedor': () => dialogoFornecedor(null),
    'editar-fornecedor': (b) => dialogoFornecedor(P.estado.estoque.fornecedores.find((f) => f.id === Number(b.dataset.id))),
    'nova-compra': () => dialogoCompra(),
    'cancelar-compra': (b) => P.formulario({ titulo: `Cancelar compra #${b.dataset.id}`, subtitulo: 'Os itens saem do estoque e a conta a pagar é cancelada. Fica no histórico.', campos: [{ id: 'motivo', rotulo: 'Motivo', obrigatorio: true, max: 140 }], botao: 'Cancelar compra', perigo: true },
      async (v) => { await api('POST', `/api/gestor/compras/${b.dataset.id}/cancelar`, v); limpar('estoque', 'financeiro'); aviso('Compra cancelada.'); }),
    'fin-filtro': (b) => { P.estado[b.dataset.k] = b.dataset.v; limpar('financeiro'); P.desenhar(); },
    'nova-conta': () => P.formulario({ titulo: 'Nova conta', campos: [
      { id: 'tipo', rotulo: 'Tipo', tipo: 'select', valor: P.estado.finTipo || 'pagar', opcoes: [['pagar', 'A pagar'], ['receber', 'A receber']] },
      { id: 'descricao', rotulo: 'Descrição', obrigatorio: true, max: 120 }, { id: 'categoria', rotulo: 'Categoria', max: 40, dica: 'Ex.: Despesas fixas, Folha, Eventos' },
      { id: 'valor', rotulo: 'Valor (R$)', dinheiro: true, obrigatorio: true }, { id: 'vencimento', rotulo: 'Vencimento', tipo: 'date', valor: diaLocal(), obrigatorio: true },
      { id: 'fornecedor_id', rotulo: 'Fornecedor (opcional)', tipo: 'select', valor: '', opcoes: [['', '—'], ...(P.estado.financeiro?.fornecedores || []).map((f) => [f.id, f.nome])] }] },
      async (v) => { await api('POST', '/api/gestor/contas', { ...v, fornecedor_id: v.fornecedor_id || null }); limpar('financeiro'); aviso('Conta lançada.'); }),
    'baixar-conta': (b) => { const c = P.estado.financeiro.contas.find((x) => x.id === Number(b.dataset.id));
      P.formulario({ titulo: c.tipo === 'pagar' ? 'Registrar pagamento' : 'Registrar recebimento', subtitulo: `${esc(c.descricao)}: ${dinheiro(c.valor)}`, campos: [
        { id: 'valor', rotulo: 'Valor (R$)', dinheiro: true, valor: c.valor, obrigatorio: true }, { id: 'data', rotulo: 'Data', tipo: 'date', valor: diaLocal() },
        { id: 'meio', rotulo: 'Como', tipo: 'select', valor: 'transferencia', opcoes: [['transferencia', 'Transferência'], ['pix', 'Pix'], ['boleto', 'Boleto'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão']] },
        { id: 'referencia', rotulo: 'Referência / comprovante (opcional)', max: 80 }], botao: 'Confirmar baixa' },
      async (v) => { await api('POST', `/api/gestor/contas/${c.id}/baixar`, v); limpar('financeiro', 'estoque'); aviso('Conta baixada.'); }); },
    'cancelar-conta': (b) => P.formulario({ titulo: 'Cancelar conta', campos: [{ id: 'motivo', rotulo: 'Motivo', obrigatorio: true, max: 140 }], botao: 'Cancelar conta', perigo: true },
      async (v) => { await api('POST', `/api/gestor/contas/${b.dataset.id}/cancelar`, v); limpar('financeiro'); aviso('Conta cancelada.'); }),
    'repasse': (b) => { const x = P.estado.financeiro.resumo.repasses.find((r) => r.meio === b.dataset.meio && r.vencimento === b.dataset.venc);
      P.formulario({ titulo: `Repasse ${x.nomeMeio}`, subtitulo: `${x.n} venda(s) previstas para ${dataBr(x.vencimento)}: bruto ${dinheiro(x.bruto)}, taxas ${dinheiro(x.taxas)}, líquido previsto <b>${dinheiro(x.liquido)}</b>`, campos: [
        { id: 'recebido', rotulo: 'Valor que caiu na conta (R$)', dinheiro: true, valor: x.liquido, obrigatorio: true }, { id: 'data', rotulo: 'Data do depósito', tipo: 'date', valor: diaLocal() },
        { id: 'referencia', rotulo: 'Referência do extrato (opcional)', max: 80 }], botao: 'Conciliar' },
      async (v) => { const r = await api('POST', '/api/gestor/repasses', { meio: x.meio, ids: x.ids, ...v }); limpar('financeiro'); aviso(r.diferenca ? `Repasse registrado com diferença de ${dinheiro(Math.abs(r.diferenca))} ${r.diferenca < 0 ? 'a menos' : 'a mais'}.` : 'Repasse conciliado sem diferença.'); }); },
    'rel-filtrar': (b) => { const f = { ...(P.estado.relFiltros || { de: diaLocal(), ate: diaLocal(), canal: '', meio: '', garcom: '' }) }; if (b.dataset.campo === 'dia') { f.de = b.dataset.valor; f.ate = b.dataset.valor; } else f[b.dataset.campo] = b.dataset.valor; P.estado.relFiltros = f; P.desenhar(); },
    'rel-limpar': () => { P.estado.relFiltros = null; P.desenhar(); },
    'conciliacao': (b) => dialogoConciliacao(b.dataset.id),
    'ficha': (b) => dialogoFicha(b.dataset.id),
    'estornar': (b) => { dlg.close(); dialogoEstorno(b.dataset.id); },
  });
})();
