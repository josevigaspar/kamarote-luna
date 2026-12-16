'use strict';
// Gestão: turno e caixas, ajustes, cardápio, mesas, equipe e histórico.
(() => {
  if (KLP.papel !== 'gestor') return;
  const { dinheiro, esc, api, aviso, hora, dataHora, paraCampo } = KL;
  const P = KLP;
  P.abas.gestor = [['|Operação'], ['visao', 'Painel do dia'], ['pedidos', 'Pedidos'], ['turno', 'Turno e caixa'], ['ajustes', 'Ajustes'], ['reservas', 'Reservas'], ['retirada', 'Retirada'], ['eventos', 'Eventos'],
    ['|Estoque e finanças'], ['estoque', 'Estoque'], ['compras', 'Compras'], ['financeiro', 'Financeiro'], ['relatorios', 'Relatórios'],
    ['|Cadastros'], ['cardapio', 'Produtos'], ['mesas', 'Mesas'], ['clientes', 'Clientes'], ['equipe', 'Usuários'],
    ['|Sistema'], ['config', 'Configurações'], ['historico', 'Histórico']];
  P.alertas = (d) => {
    const o = d.operacao, l = [], sem = o.chamados.filter((c) => !c.com).length, conferir = (d.turno?.caixas || []).filter((c) => c.situacao === 'a_conferir').length;
    if (sem) l.push({ aba: 'visao', grave: true, texto: sem === 1 ? '1 mesa chama sem garçom' : `${sem} mesas chamam sem garçom` });
    if (d.ajustes.length) l.push({ aba: 'ajustes', grave: true, texto: d.ajustes.length === 1 ? '1 crédito para tratar' : `${d.ajustes.length} créditos para tratar` });
    if (o.contasPagar.vencidas.n) l.push({ aba: 'financeiro', grave: true, texto: `Contas vencidas: ${dinheiro(o.contasPagar.vencidas.valor)}` });
    if (o.contasPagar.hoje.n) l.push({ aba: 'financeiro', texto: `Contas que vencem hoje: ${dinheiro(o.contasPagar.hoje.valor)}` });
    if (o.estoqueBaixo.length) l.push({ aba: 'estoque', texto: `Estoque no mínimo: ${o.estoqueBaixo.map((i) => i.nome).join(', ')}` });
    if (sessionStorage.getItem('kl-senha-curta')) l.push({ link: '/conta', texto: 'Seu acesso usa um PIN curto. Crie uma senha' });
    if (conferir) l.push({ aba: 'turno', texto: conferir === 1 ? '1 gaveta para conferir' : `${conferir} gavetas para conferir` });
    return l;
  };
  P.buscar = (termo, original) => {
    const tem = (t) => P.semAcento(t).includes(termo), d = P.dados, l = [];
    const n = original.match(/^#?0*(\d+)$/)?.[1];
    if (n) l.push({ icone: 'pedidos', texto: 'Procurar pedido ' + n, tipo: 'Pedidos', aba: 'pedidos', estado: { pedFiltros: { de: '2020-01-01', ate: hojeLocal(), situacao: '', canal: '', busca: n } } });
    for (const p of d.operacao.pedidos) if (tem(p.local + ' ' + p.numero)) l.push({ icone: 'pedidos', texto: `${p.local}, pedido ${p.numero}`, tipo: 'Em andamento', abrir: () => P.acoes.conciliacao({ dataset: { id: p.id } }) });
    for (const [k, t] of P.abas.gestor) if (!k.startsWith('|') && tem(t)) l.push({ icone: k, texto: t, tipo: 'Tela', aba: k });
    for (const p of d.produtos) if (tem(p.nome)) l.push({ icone: 'cardapio', texto: p.nome, tipo: dinheiro(p.preco), abrir: () => { P.irPara('cardapio'); dialogoProduto(p); } });
    for (const m of d.mesas) if (tem(m.nome)) l.push({ icone: 'mesas', texto: m.nome, tipo: m.ocupada ? 'Ocupada' : 'Livre', abrir: () => { P.irPara('mesas'); dialogoMesa(m); } });
    for (const e of d.equipe) if (tem(e.nome + ' ' + e.login)) l.push({ icone: 'equipe', texto: e.nome, tipo: 'Usuário', abrir: () => { P.irPara('equipe'); dialogoPessoa(e); } });
    return l;
  };
  P.contas.reservas = (d) => d.reservasHoje.filter((r) => r.status === 'confirmada').length;
  P.contas.ajustes = (d) => d.ajustes.length;
  const meioNome = (m) => ({ pix: 'Pix (teste)', dinheiro: 'Dinheiro', cartao: 'Cartão (teste)' }[m] || m);
  const sinal = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + dinheiro(Math.abs(v));

  // ---------- Painel do dia ----------
  const min = (x) => Math.max(0, Math.floor((Date.now() - new Date(x)) / 60000));
  const pct = (v, t) => (t ? Math.round((v / t) * 100) + '%' : '0%');
  const kpi = (nome, valor, nota = '') => `<div class="metrica"><span>${nome}</span><b>${valor}</b><span>${nota}</span></div>`;
  const tabela = (cab, linhas, vazio) => linhas.length ? `<div class="rolagem"><table class="tabela"><thead><tr>${cab.map((c) => `<th class="${c.startsWith('>') ? 'dir' : ''}">${c.replace('>', '')}</th>`).join('')}</tr></thead><tbody>${linhas.join('')}</tbody></table></div>` : `<p class="vazio">${vazio}</p>`;
  const bloco = (titulo, miolo, acao = '') => `<section class="painel"><div class="linha-topo"><h2>${titulo}</h2>${acao}</div>${miolo}</section>`;
  P.vistas.visao = () => {
    const d = P.dados, o = d.operacao, t = d.turno;
    const avisos = P.alertas(d).filter((a) => a.aba && a.aba !== 'visao');
    const lateral = `${avisos.length ? `<section class="painel borda-atencao"><h2>Precisa de atenção</h2>${avisos.map((a) => `<div class="linha"><span class="selo ${a.grave ? 'erro' : 'alerta'}" style="white-space:normal">${esc(a.texto)}</span><button class="link" data-aba="${a.aba}">Abrir</button></div>`).join('')}</section>` : ''}
      ${bloco('Chamados', o.chamados.length ? o.chamados.map((c) => `<div class="linha"><span><b>${esc(c.mesa)}</b><br><span class="sub">${c.tipo === 'pagamento' ? 'Pagamento em dinheiro' : 'Ajuda'}, ${hora(c.criado_em)}</span></span><span class="selo ${c.com ? 'neutro' : 'erro'}">${c.com ? 'Com ' + esc(c.com) : 'Ninguém assumiu'}</span></div>`).join('') : '<p class="vazio">Nenhuma mesa chamando.</p>')}
      ${bloco('Reservas de hoje', tabela(['Hora', 'Nome', '>Pessoas', 'Situação'], d.reservasHoje.slice(0, 8).map((r) => `<tr><td class="num">${r.inicio.slice(11, 16)}</td><td>${esc(r.nome)}<div class="sub">${r.mesas.map((m) => esc(m.nome)).join(' + ')}</div></td><td class="num dir">${r.pessoas}</td><td>${r.atrasada ? '<span class="selo erro">Atrasada</span>' : r.status === 'chegou' ? '<span class="selo ok">Na mesa</span>' : '<span class="selo pendente">Por chegar</span>'}</td></tr>`), 'Nenhuma reserva para hoje.'), '<button class="link" data-aba="reservas">Ver agenda</button>')}
      ${t ? bloco('Gavetas', tabela(['Pessoa', '>Esperado', 'Situação'], t.caixas.map((c) => `<tr><td>${esc(c.nome)}</td><td class="num dir">${dinheiro(c.esperado)}</td><td>${situacaoCaixa(c)}</td></tr>`), 'Nenhuma gaveta aberta.'), '<button class="link" data-aba="turno">Ver turno</button>') : ''}`;
    if (!t) return `<section class="painel borda-atencao"><div class="linha-topo"><div><h2>Turno fechado</h2><p class="sub">Abra o turno para a casa começar a receber pedidos.</p></div><button class="primario" data-aba="turno">Abrir turno</button></div></section>
      <div class="metricas">${kpi('Último turno', o.turnoAnterior ? dinheiro(o.turnoAnterior.bruto) : 'Nenhum', o.turnoAnterior ? `turno ${o.turnoAnterior.id}` : 'ainda não houve turno')}${kpi('Contas vencidas', dinheiro(o.contasPagar.vencidas.valor), `${o.contasPagar.vencidas.n} em aberto`)}${kpi('Vencem hoje', dinheiro(o.contasPagar.hoje.valor), `${o.contasPagar.hoje.n} em aberto`)}${kpi('Reservas de hoje', d.reservasHoje.length, `${d.reservasHoje.reduce((a, r) => a + r.pessoas, 0)} pessoas`)}${kpi('Insumos para repor', o.estoqueBaixo.length)}</div><div class="grade-2">${lateral}</div>`;
    const aReceber = o.pedidos.reduce((a, p) => a + p.saldo, 0), lanc = t.lancamentos.filter((l) => !l.em_ajuste), n = o.pedidosNoTurno;
    const dif = o.turnoAnterior ? t.bruto - o.turnoAnterior.bruto : null;
    const porHora = new Map();
    for (const l of lanc) { const h = new Date(l.criado_em).getHours(); porHora.set(h, (porHora.get(h) || 0) + l.valor); }
    const h0 = lanc.length ? Math.min(...lanc.map((l) => +new Date(l.criado_em))) : 0, horas = [];
    if (h0) for (let x = new Date(h0).setMinutes(0, 0, 0); x <= Date.now() && horas.length < 12; x += 3600e3) horas.push(new Date(x).getHours());
    const topo = Math.max(1, ...porHora.values()), curto = (v) => (v / 100).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
    const ETAPA = { pagamento: 'alerta', fila: 'neutro', preparo: 'pendente', entrega: 'ok' };
    const ordem = [...o.pedidos].sort((a, b) => new Date(a.desde) - new Date(b.desde));
    return `<div class="metricas">
        ${kpi('Recebido no turno', dinheiro(t.bruto), dif === null ? 'primeiro turno' : `${sinal(dif)} que o turno ${o.turnoAnterior.id}`)}
        ${kpi('Vendido no turno', dinheiro(n.valor), `${n.n} ${n.n === 1 ? 'pedido' : 'pedidos'}, ${n.retirada || 0} para retirar`)}
        ${kpi('Ticket médio', dinheiro(t.vendas ? Math.round(t.bruto / t.vendas) : 0), `${t.vendas} ${t.vendas === 1 ? 'pedido pago' : 'pedidos pagos'}`)}
        ${kpi('A receber', dinheiro(aReceber), `${o.pedidos.filter((p) => p.saldo).length} em aberto`)}
        ${kpi('Mesas ocupadas', `${o.mesas.ocupadas} de ${o.mesas.total}`, `${d.reservasHoje.filter((r) => r.status === 'confirmada').length} reservas por chegar`)}
        ${kpi('Cancelados', o.canceladosNoTurno, 'pedidos neste turno')}</div>
      <div class="quadro"><div>
        ${bloco('Pedidos em andamento', tabela(['Pedido', 'Local', 'Itens', 'Etapa', 'Com', '>Tempo', '>Falta pagar'], ordem.map((p) => `<tr data-acao="conciliacao" data-id="${p.id}"><td><button class="link num" data-acao="conciliacao" data-id="${p.id}">${esc(p.numero)}</button></td><td><b>${esc(p.local)}</b></td><td>${p.itens.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ')}</td><td><span class="selo ${ETAPA[p.etapa]}">${p.texto}</span></td><td>${esc(p.com)}</td><td class="num dir ${min(p.desde) >= 20 ? 'neg' : ''}">${min(p.desde)} min</td><td class="num dir">${p.saldo ? dinheiro(p.saldo) : ''}</td></tr>`), 'Nenhum pedido em andamento.'), '<button class="link" data-aba="pedidos">Todos os pedidos</button>')}
        <div class="grade-2">
          ${bloco('Recebido por hora (R$)', horas.length ? `<div class="colunas" role="img" aria-label="${horas.map((h) => `${h}h: ${dinheiro(porHora.get(h) || 0)}`).join('; ')}">${horas.map((h) => `<div tabindex="0" title="${h}h: ${dinheiro(porHora.get(h) || 0)}" style="height:${((porHora.get(h) || 0) / topo) * 100}%"><span>${porHora.get(h) ? curto(porHora.get(h)) : ''}</span></div>`).join('')}</div><div class="eixo" aria-hidden="true">${horas.map((h) => `<span>${h}h</span>`).join('')}</div>` : '<p class="vazio">Nenhum recebimento ainda.</p>')}
          ${bloco('Formas de pagamento', tabela(['Forma', '>Valor', '>Parte'], [['Dinheiro', t.dinheiro], ['Pix (teste)', t.pix], ['Cartão (teste)', t.cartao || 0]].map(([k, v]) => `<tr><td>${k}</td><td class="num dir">${dinheiro(v)}</td><td class="num dir">${pct(v, t.bruto)}</td></tr>`), ''))}
          ${bloco('Mais vendidos', tabela(['Produto', '>Qtd.', '>Valor'], o.maisVendidos.map((x) => `<tr><td>${esc(x.nome)}</td><td class="num dir">${x.qtd}</td><td class="num dir">${dinheiro(x.valor)}</td></tr>`), 'Nenhum item vendido ainda.'))}
          ${bloco('Últimos recebimentos', tabela(['Hora', 'Local', 'Forma', '>Valor'], [...lanc].sort((a, b) => b.id - a.id).slice(0, 6).map((l) => `<tr data-acao="lancamento" data-id="${l.id}"><td class="num">${hora(l.criado_em)}</td><td><button class="link" data-acao="lancamento" data-id="${l.id}">${esc(l.mesa)}</button></td><td>${meioNome(l.meio)}</td><td class="num dir">${dinheiro(l.valor)}</td></tr>`), 'Nenhum recebimento ainda.'))}
        </div></div><div>${lateral}</div></div>`;
  };

  // ---------- Pedidos ----------
  P.vistas.pedidos = () => {
    const f = P.estado.pedFiltros || { de: hojeLocal(), ate: hojeLocal(), situacao: '', canal: '', busca: '' };
    const url = '/api/gestor/pedidos?' + new URLSearchParams(f), d = P.carregarAba('ped:' + url, url);
    const sel = (nome, op) => `<select name="${nome}">${op.map(([v, r]) => `<option value="${v}" ${v === f[nome] ? 'selected' : ''}>${r}</option>`).join('')}</select>`;
    const cor = (p) => p.status === 'cancelado' ? 'neutro' : p.saldo ? 'alerta' : p.etapa === 'Concluído' ? 'ok' : 'pendente';
    return `<form class="filtro-dia painel" data-form="pedidos"><label>De<input type="date" name="de" value="${f.de}"></label><label>Até<input type="date" name="ate" value="${f.ate}"></label>
      <label>Situação${sel('situacao', [['', 'Todas'], ['aberto', 'Falta pagar'], ['pago', 'Pago'], ['cancelado', 'Cancelado']])}</label><label>Canal${sel('canal', [['', 'Todos'], ['mesa', 'Mesa'], ['retirada', 'Retirada']])}</label>
      <label>Busca<input type="search" name="busca" value="${esc(f.busca)}" maxlength="60" placeholder="Número, mesa, produto"></label><button class="primario" type="submit">Filtrar</button><button type="button" class="link" data-acao="pedidos-hoje">Limpar</button></form>
      ${!d ? '<p class="vazio">Carregando…</p>' : `<section class="painel">${d.pedidos.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Pedido</th><th>Data</th><th>Local</th><th>Itens</th><th>Lançado por</th><th>Pagamento</th><th>Etapa</th><th class="dir">Total</th><th class="dir">Falta</th></tr></thead><tbody>
      ${d.pedidos.map((p) => `<tr data-acao="conciliacao" data-id="${p.id}" class="${p.status === 'cancelado' ? 'inativa' : ''}"><td><button class="link num" data-acao="conciliacao" data-id="${p.id}">${esc(p.numero)}</button></td><td class="num">${dataHora(p.criado_em)}</td><td><b>${esc(p.local)}</b>${p.cliente ? `<div class="sub">${esc(p.cliente)}</div>` : ''}</td><td>${p.itens.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ')}</td><td>${esc(p.origem)}</td>
        <td>${p.status === 'pago' ? 'Pago' : p.status === 'cancelado' ? 'Cancelado' : 'Em aberto'}</td><td><span class="selo ${cor(p)}">${esc(p.etapa)}</span></td><td class="num dir">${dinheiro(p.total)}</td><td class="num dir">${p.saldo ? dinheiro(p.saldo) : ''}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td colspan="7">${d.quantidade} ${d.quantidade === 1 ? 'pedido' : 'pedidos'}${d.quantidade > d.pedidos.length ? `, mostrando os ${d.pedidos.length} mais recentes` : ''}. Total sem os cancelados:</td><td class="num dir">${dinheiro(d.total)}</td><td></td></tr></tfoot></table></div>` : '<p class="vazio">Nenhum pedido com estes filtros.</p>'}</section>`}`;
  };
  P.formularios.pedidos = (form) => { P.estado = { pedFiltros: Object.fromEntries(['de', 'ate', 'situacao', 'canal', 'busca'].map((k) => [k, form.elements[k].value])) }; P.desenhar(); };

  // ---------- Turno ----------
  function tabelaLancamentos(rel) {
    if (!rel.lancamentos.length) return '<p class="vazio">Nenhum recebimento neste turno.</p>';
    return `<div class="rolagem"><table class="tabela"><thead><tr><th>Hora</th><th>Pedido</th><th>Mesa</th><th>Meio</th><th class="dir">Valor</th><th>Garçom</th><th></th></tr></thead><tbody>
      ${rel.lancamentos.map((l) => `<tr class="${l.em_ajuste ? 'linha-ajuste' : ''}"><td>${hora(l.criado_em)}</td><td>${esc(l.numero)}</td><td>${esc(l.mesa)}</td><td>${meioNome(l.meio)}${l.em_ajuste ? ' <span class="selo erro">em ajuste</span>' : ''}</td>
        <td class="num dir">${dinheiro(l.valor)}${l.troco ? `<div class="sub">entregue ${dinheiro(l.entregue)}, troco ${dinheiro(l.troco)}</div>` : ''}</td><td>${esc(l.garcom || 'Cliente (celular)')}</td>
        <td><button class="link" data-acao="lancamento" data-id="${l.id}">Abrir</button></td></tr>`).join('')}</tbody></table></div>`;
  }
  function situacaoCaixa(c) {
    if (c.situacao === 'a_contar') return '<span class="selo alerta">A contar</span>';
    if (c.situacao === 'a_conferir') return '<span class="selo pendente">A conferir</span>';
    return `<span class="selo ok">Conferido, ${esc(c.conferido_por)}</span>`;
  }
  function tabelaCaixas(rel, aberto) {
    if (!rel.caixas.length) return '<p class="vazio">Sem caixas neste turno.</p>';
    return `<div class="rolagem"><table class="tabela"><thead><tr><th>Pessoa</th><th class="dir">Fundo</th><th class="dir">Dinheiro</th><th class="dir">Reforço/retirada</th><th class="dir">Esperado</th><th class="dir">Contado</th><th class="dir">Diferença</th><th>Situação</th>${aberto ? '<th></th>' : ''}</tr></thead><tbody>
    ${rel.caixas.map((c) => `<tr><td><b>${esc(c.nome)}</b>${c.justificativa ? `<div class="dica">${esc(c.justificativa)}</div>` : ''}</td>
      <td class="num dir">${dinheiro(c.fundo)}</td><td class="num dir">${dinheiro(c.dinheiro)}</td><td class="num dir">${sinal(c.suprimentos - c.sangrias)}</td>
      <td class="num dir"><b>${dinheiro(c.esperado)}</b></td><td class="num dir">${c.contado == null ? '—' : dinheiro(c.contado)}</td>
      <td class="num dir ${c.diferenca < 0 ? 'neg' : ''}">${c.diferenca == null ? '—' : c.diferenca === 0 ? 'ok' : `${dinheiro(Math.abs(c.diferenca))} ${c.diferenca < 0 ? 'a menos' : 'a mais'}`}</td>
      <td>${situacaoCaixa(c)}</td>
      ${aberto ? `<td class="acoes-tab"><button class="link" data-acao="fundo" data-id="${c.garcom_id}">Fundo</button><button class="link" data-acao="movimento" data-id="${c.garcom_id}">Reforço/retirada</button><button class="link" data-acao="contar" data-id="${c.garcom_id}">Contar</button>${c.situacao === 'a_conferir' ? `<button class="link" data-acao="conferir" data-id="${c.garcom_id}"><b>Conferir</b></button>` : ''}</td>` : ''}</tr>`).join('')}
    </tbody></table></div>`;
  }
  function listaAjustes(ajustes, titulo) {
    if (!ajustes?.length) return '';
    return `<div class="painel borda-atencao"><h3 style="margin-bottom:6px">${titulo}</h3>${ajustes.map((a) => `<div class="linha"><span><b>${esc(a.texto)}</b><br><span class="sub">${esc(a.mesa)}, pedido ${esc(a.numero)} (${a.pedido_status}), ${dataHora(a.criado_em)}${a.status === 'resolvido' ? `, ${a.tratamento === 'estornar' ? 'devolvido' : 'mantido'} por ${esc(a.resolvido_por)}: ${esc(a.justificativa)}` : ''}</span></span>
      <span class="acoes"><b class="num">${dinheiro(a.valor)}</b>${a.status === 'pendente' ? `<button data-acao="tratar-ajuste" data-id="${a.id}">Tratar</button>` : '<span class="selo ok">Resolvido</span>'}</span></div>`).join('')}</div>`;
  }
  function blocoRelatorio(rel, aberto) {
    return `<div class="metricas">
        <div class="metrica"><span>Vendas recebidas</span><b>${dinheiro(rel.bruto)}</b><span>${rel.vendas} pedido(s) pago(s)</span></div>
        <div class="metrica"><span>Pix (teste)</span><b>${dinheiro(rel.pix)}</b></div>
        <div class="metrica"><span>Dinheiro, além do fundo</span><b>${dinheiro(rel.dinheiro)}</b></div>
        <div class="metrica"><span>Cartão (teste)</span><b>${dinheiro(rel.cartao || 0)}</b></div>
        <div class="metrica"><span>Fundos de troco</span><b>${dinheiro(rel.fundos)}</b></div>
        ${rel.emAjuste ? `<div class="metrica"><span>Créditos em ajuste</span><b>${dinheiro(rel.emAjuste)}</b><span>fora das vendas</span></div>` : ''}
      </div>
      ${listaAjustes(rel.ajustes, 'Ajustes ligados a este turno')}
      ${listaAjustes(rel.ajustesPosteriores, 'Ajustes posteriores ao fechamento (a fotografia acima não muda)')}
      ${rel.aguardando.length ? `<div class="painel"><h3>Pedidos aguardando pagamento</h3>${rel.aguardando.map((a) => `<div class="linha"><span>${esc(a.mesa)}, ${esc(a.numero)}</span><span class="num">falta ${dinheiro(a.saldo)}</span></div>`).join('')}</div>` : ''}
      <div class="painel"><h3 style="margin-bottom:8px">Gaveta de cada pessoa</h3>${tabelaCaixas(rel, aberto)}
        ${aberto ? '<p class="dica" style="margin-top:8px">Para fechar o turno, cada caixa usado precisa ser contado e conferido. Diferença exige justificativa.</p>' : ''}</div>
      <div class="painel"><h3 style="margin-bottom:8px">Lançamentos</h3>${tabelaLancamentos(rel)}</div>`;
  }
  P.vistas.turno = () => {
    const d = P.dados;
    if (P.estado.relatorio) {
      const r = P.estado.relatorio;
      return `<button class="link" data-acao="voltar-turno">Voltar ao turno atual</button>
        <h2 style="margin:8px 0">Turno ${r.turno.id}, ${dataHora(r.turno.aberto_em)}${r.turno.fechado_em ? ' até ' + dataHora(r.turno.fechado_em) : ''}</h2>
        ${r.fotografia ? `<p class="dica">Fotografia gravada no fechamento por ${esc(r.turno.fechado_por)}.</p>` : ''}${blocoRelatorio(r, false)}`;
    }
    const anteriores = d.turnos.filter((t) => t.fechado_em);
    const lista = anteriores.length ? `<div class="painel"><h3>Turnos fechados</h3>${anteriores.map((t) => `<div class="linha"><span>Turno ${t.id}, ${dataHora(t.aberto_em)} – ${dataHora(t.fechado_em)}</span><button class="link" data-acao="ver-turno" data-id="${t.id}">Ver relatório</button></div>`).join('')}</div>` : '';
    if (!d.turno) {
      return `<div class="painel"><h2>Abrir turno</h2><p class="sub" style="margin:6px 0 10px">Informe o fundo de troco entregue a cada pessoa que recebe pagamento.</p>
        <form data-form="abrir-turno">${d.garcons.map((g) => `<label>Fundo de ${esc(g.nome)} (R$)<input data-garcom="${g.id}" inputmode="decimal" value="100,00"></label>`).join('') || '<p class="sub">Cadastre garçons ou caixas em Usuários.</p>'}
        <button class="primario" type="submit">Abrir turno</button></form></div>` + lista;
    }
    const t = d.turno;
    return `<div class="linha" style="border:0;padding-top:0"><div><p class="ey">Turno ${t.turno.id} aberto por ${esc(t.turno.aberto_por)} às ${hora(t.turno.aberto_em)}</p><h2>Turno em andamento</h2></div>
      <button class="perigo" data-acao="fechar-turno">Fechar turno</button></div>${blocoRelatorio(t, true)}${lista}`;
  };
  P.formularios['abrir-turno'] = (form) => {
    const fundos = {};
    for (const inp of form.querySelectorAll('[data-garcom]')) fundos[inp.dataset.garcom] = KL.centavos(inp.value || '0');
    if (Object.values(fundos).some((v) => !(v >= 0))) return aviso('Fundo inválido.', true);
    P.executar(() => api('POST', '/api/gestor/turno/abrir', { fundos }), 'Turno aberto.');
  };
  const caixaDe = (id) => P.dados.turno.caixas.find((c) => c.garcom_id === Number(id)) || { nome: P.dados.garcons.find((g) => g.id === Number(id))?.nome, fundo: 0 };

  // ---------- Ajustes ----------
  P.vistas.ajustes = () => {
    const a = P.dados.ajustes;
    if (!a.length) return '<div class="painel"><p class="vazio">Nenhum crédito pendente. Pix que chega depois de um cancelamento, depois do fechamento do turno ou além do total do pedido aparece aqui para tratamento.</p></div>';
    return `<p class="dica" style="margin-bottom:10px">Cada ajuste está ligado ao pedido de origem. O histórico original não é alterado; o tratamento fica registrado com autoria.</p>` + listaAjustes(a, 'Créditos a tratar');
  };

  // ---------- Cardápio ----------
  P.vistas.cardapio = () => `<div class="painel"><div class="linha" style="border:0;padding-top:0"><h2>Cardápio</h2><button class="primario" data-acao="novo-produto">Novo produto</button></div>
      <p class="dica">Mudanças aparecem em segundos nos celulares das mesas e nos tablets. Vendas já feitas guardam o preço da hora.</p>
      <div class="rolagem"><table class="tabela"><thead><tr><th>Produto</th><th class="dir">Preço</th><th>Estoque</th><th>Preparo</th><th>Situação</th><th></th></tr></thead><tbody>
      ${P.dados.produtos.map((p) => `<tr><td><b>${esc(p.nome)}</b><div class="sub">${esc(p.categoria)}</div></td><td class="num dir">${dinheiro(p.preco)}</td>
        <td>${p.estoque === null ? '<span class="sub">sem controle</span>' : p.estoque}${p.porInsumos ? '<div class="dica">pelos insumos</div>' : ''}</td><td>${p.destino === 'salao' ? 'Salão (geladeira)' : `Cozinha, ${p.tempo_preparo} min`}</td>
        <td>${!p.disponivel ? '<span class="selo neutro">Fora do cardápio</span>' : p.esgotado ? '<span class="selo erro">Esgotado</span>' : '<span class="selo ok">À venda</span>'}</td>
        <td class="acoes-tab"><button class="link" data-acao="editar-produto" data-id="${p.id}">Editar</button><button class="link" data-acao="ficha" data-id="${p.id}">Ficha técnica</button>
        <button class="link" data-acao="alternar-produto" data-id="${p.id}">${p.disponivel ? 'Tirar do cardápio' : 'Voltar ao cardápio'}</button></td></tr>`).join('')}
      </tbody></table></div></div>`;
  function dialogoProduto(p) {
    P.formulario({ titulo: p ? 'Editar produto' : 'Novo produto', campos: [
      { id: 'nome', rotulo: 'Nome', valor: p?.nome, obrigatorio: true, max: 60 },
      { id: 'categoria', rotulo: 'Categoria', valor: p?.categoria, obrigatorio: true, max: 30, dica: 'Ex.: Pratos, Bebidas, Sobremesas' },
      { id: 'descricao', rotulo: 'Descrição curta', valor: p?.descricao, max: 140 },
      { id: 'preco', rotulo: 'Preço (R$)', dinheiro: true, valor: p?.preco, obrigatorio: true },
      ...(p?.porInsumos ? [] : [{ id: 'estoque', rotulo: 'Estoque simples (vazio = sem controle; para controlar por insumos use Ficha técnica)', valor: p?.estoque ?? '' }]),
      { id: 'tempo_preparo', rotulo: 'Tempo de preparo (min)', tipo: 'number', valor: p?.tempo_preparo ?? 15, dica: 'Usado na previsão da retirada. Bebida da geladeira: 0.' },
      { id: 'destino', rotulo: 'Onde fica pronto', tipo: 'select', valor: p?.destino || 'cozinha', opcoes: [['cozinha', 'Cozinha (prato, porção, sobremesa)'], ['salao', 'Salão (bebida pronta da geladeira)']] },
      { id: 'disponivel', rotulo: 'Disponível no cardápio', tipo: 'check', valor: !p || p.disponivel },
    ] }, async (v) => {
      const corpo = { ...v, ...(p?.porInsumos ? {} : { estoque: String(v.estoque ?? '').trim() === '' ? null : Number(v.estoque) }), tempo_preparo: Number(v.tempo_preparo || 0) };
      if (p) await api('PATCH', '/api/gestor/produtos/' + p.id, corpo); else await api('POST', '/api/gestor/produtos', corpo);
      aviso('Cardápio atualizado.');
    });
  }

  // ---------- Mesas ----------
  P.vistas.mesas = () => `<div class="painel"><div class="linha" style="border:0;padding-top:0"><div><p class="dica">O link de cada mesa é o conteúdo do QR impresso. Mesas desativadas somem do salão e o link para de funcionar.</p></div><span class="acoes"><a class="botao" href="/gestor/qr" target="_blank">Imprimir QR das mesas</a><button class="primario" data-acao="nova-mesa">Nova mesa</button></span></div>
    <div class="rolagem"><table class="tabela"><thead><tr><th>Mesa</th><th>Ambiente</th><th>Lugares</th><th>Pode unir</th><th>Situação</th><th>Link do QR</th><th></th></tr></thead><tbody>
    ${P.dados.mesas.map((m) => `<tr class="${m.ativa ? '' : 'inativa'}"><td><b>${esc(m.nome)}</b>${m.evento_id ? `<div class="dica">mesa de evento: ${esc(P.dados.eventos.find((e) => e.id === m.evento_id)?.nome || '')}</div>` : ''}</td><td>${esc(m.ambiente)}</td><td>${m.lugares}</td><td>${m.pode_unir ? 'Sim' : 'Não'}</td>
      <td>${!m.ativa ? '<span class="selo neutro">Desativada</span>' : m.ocupada ? '<span class="selo pendente">Ocupada</span>' : '<span class="selo ok">Livre</span>'}</td>
      <td>${m.ativa ? `<a href="${esc(m.caminho)}" target="_blank" rel="noreferrer">abrir</a>, <button class="link" data-acao="copiar" data-texto="${esc(m.link)}">copiar</button>` : '—'}</td>
      <td class="acoes-tab"><button class="link" data-acao="editar-mesa" data-id="${m.id}">Editar</button><button class="link" data-acao="link-mesa" data-id="${m.id}">Gerar novo link</button></td></tr>`).join('')}
    </tbody></table></div></div>`;
  function dialogoMesa(m) {
    P.formulario({ titulo: m ? `Editar ${m.nome}` : 'Nova mesa', campos: [
      { id: 'identificador', rotulo: 'Identificador', valor: m?.identificador, obrigatorio: true, max: 20, dica: 'Número ou nome curto, como 09 ou Varanda 2' },
      { id: 'ambiente', rotulo: 'Ambiente', valor: m?.ambiente ?? 'Salão', obrigatorio: true, max: 30, dica: 'As mesas aparecem agrupadas no salão. Ex.: Salão, Varanda' },
      { id: 'lugares', rotulo: 'Capacidade (lugares)', tipo: 'number', valor: m?.lugares ?? 4, obrigatorio: true },
      { id: 'pode_unir', rotulo: 'Pode ser unida a outras mesas em reservas', tipo: 'check', valor: m ? m.pode_unir : true },
      ...(m ? [{ id: 'ativa', rotulo: 'Ativa (aparece no salão e aceita pedidos)', tipo: 'check', valor: m.ativa }] : []),
    ] }, async (v) => {
      const corpo = { ...v, lugares: Number(v.lugares) };
      if (m) await api('PATCH', '/api/gestor/mesas/' + m.id, corpo); else await api('POST', '/api/gestor/mesas', corpo);
      aviso(m ? 'Mesa atualizada.' : 'Mesa criada. Ela já aparece para os garçons.');
    });
  }

  // ---------- Reservas ----------
  const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  P.vistas.reservas = () => {
    const dia = P.estado.dia || hojeLocal();
    if (!P.estado.reservas || P.estado.reservas.dia !== dia) {
      api('GET', '/api/gestor/reservas?dia=' + dia).then((r) => { P.estado.reservas = r; P.desenhar(); }).catch((e) => aviso(e.message, true));
      return '<p class="vazio">Carregando…</p>';
    }
    const lista = P.estado.reservas.reservas;
    const ativas = lista.filter((r) => ['confirmada', 'chegou'].includes(r.status));
    const pessoas = ativas.reduce((a, r) => a + r.pessoas, 0);
    return `<div class="painel"><div class="linha" style="border:0;padding-top:0"><div><p class="dica">Clientes reservam pelo link <a href="/reservar" target="_blank">/reservar</a>. O sistema escolhe a menor mesa que cabe; se não houver, une mesas marcadas como "pode unir".</p></div>
      <button class="primario" data-acao="nova-reserva">Nova reserva</button></div>
      <form class="filtro-dia" data-form="dia-reservas"><label>Dia<input type="date" name="dia" value="${dia}"></label><button type="submit">Ver dia</button><button type="button" class="link" data-acao="dia-hoje">Hoje</button></form>
      <p class="sub" style="margin:10px 0">${ativas.length} ${ativas.length === 1 ? 'reserva ativa' : 'reservas ativas'}, ${pessoas} pessoas</p>
      ${agenda(P.estado.reservas)}<h3 style="margin:18px 0 4px">Lista do dia</h3>
      ${lista.length ? lista.map((r) => P.cartaoReserva(r, r.status === 'confirmada' ? `<button class="link" data-acao="editar-reserva" data-id="${r.id}">Alterar</button><button class="link perigo" data-acao="reserva-status" data-id="${r.id}" data-status="cancelada">Cancelar</button>` : '')).join('') : '<p class="vazio">Nenhuma reserva neste dia.</p>'}</div>`;
  };
  // Agenda: mesas nas linhas, horários nas colunas. Reserva de mesas unidas aparece em cada mesa, com o mesmo código.
  function agenda(r) {
    const min = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
    const base = new Date(r.dia + 'T00:00');
    const dia = (s) => Math.round((new Date(s) - base) / 60000);
    const ativas = r.reservas.filter((x) => ['confirmada', 'chegou', 'concluida'].includes(x.status));
    let ini = min(r.abertura), fim = min(r.ultimo); if (fim < ini) fim += 1440; fim += r.duracao;
    for (const x of ativas) { ini = Math.min(ini, dia(x.inicio)); fim = Math.max(fim, dia(x.fim)); }
    ini = Math.floor(ini / 30) * 30; const n = Math.ceil((fim - ini) / 30);
    const col = (m) => Math.max(0, Math.min(n, Math.round((m - ini) / 30))) + 2;
    const horas = Array.from({ length: n }, (_, i) => ini + i * 30);
    const hh = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const lugares = r.mesas.reduce((a, m) => a + m.lugares, 0);
    const pessoas = (m) => ativas.filter((x) => dia(x.inicio) <= m && dia(x.fim) > m).reduce((a, x) => a + x.pessoas, 0);
    if (!r.mesas.length) return '<p class="vazio">Cadastre mesas para ver a agenda.</p>';
    return `<div class="rolagem"><div class="agenda" style="--col:${n}" role="table" aria-label="Agenda das mesas">
      <div class="agenda-linha cab" role="row"><span role="columnheader">Mesa</span>${horas.map((m) => `<span role="columnheader">${m % 60 ? '' : hh(m)}</span>`).join('')}</div>
      ${r.mesas.map((m) => `<div class="agenda-linha" role="row"><span role="rowheader"><b>${esc(m.nome)}</b><small>${m.lugares} lugares</small></span>${ativas.filter((x) => x.mesas.some((y) => y.id === m.id)).map((x) => `<button role="cell" class="reserva-bloco ${x.status} ${x.atrasada ? 'atrasada' : ''}" style="grid-column:${col(dia(x.inicio))}/${col(dia(x.fim))}" data-acao="ver-reserva" data-id="${x.id}" title="${esc(`${x.inicio.slice(11, 16)} ${x.nome}, ${x.pessoas} pessoas`)}"><b>${esc(x.nome)}</b><small>${x.inicio.slice(11, 16)}, ${x.pessoas}p${x.unidas ? `, unida ${esc(x.codigo)}` : ''}</small></button>`).join('')}</div>`).join('')}
      <div class="agenda-linha rodape" role="row"><span role="rowheader">Pessoas<small>de ${lugares} lugares</small></span>${horas.map((m) => `<span role="cell" class="num">${pessoas(m) || ''}</span>`).join('')}</div></div></div>`;
  }
  P.formularios['dia-reservas'] = (form) => { P.estado.dia = form.dia.value; P.estado.reservas = null; P.desenhar(); };
  function dialogoReserva(r) {
    const dia = P.estado.dia || hojeLocal();
    P.formulario({ titulo: r ? `Alterar reserva ${r.codigo}` : 'Nova reserva', subtitulo: 'A gestão pode reservar fora do horário de reservas do site. As mesas são escolhidas de novo ao alterar.', campos: [
      { id: 'nome', rotulo: 'Nome', valor: r?.nome, obrigatorio: true, max: 60 },
      { id: 'telefone', rotulo: 'Telefone (opcional)', valor: r?.telefone },
      { id: 'pessoas', rotulo: 'Pessoas', tipo: 'number', valor: r?.pessoas ?? 2, obrigatorio: true },
      { id: 'inicio', rotulo: 'Dia e horário', tipo: 'datetime-local', valor: r?.inicio || dia + 'T20:00', obrigatorio: true },
      { id: 'observacao', rotulo: 'Observação', valor: r?.observacao, max: 200 },
    ], botao: r ? 'Salvar alteração' : 'Reservar' }, async (v) => {
      const corpo = { ...v, pessoas: Number(v.pessoas) };
      if (r) await api('PATCH', '/api/gestor/reservas/' + r.id, corpo);
      else { const n = await api('POST', '/api/gestor/reservas', { ...corpo, idem: KL.id() }); aviso(`Reserva ${n.codigo}: ${n.mesas.map((m) => m.nome).join(' + ')}.`); }
      P.estado.dia = v.inicio.slice(0, 10); P.estado.reservas = null;
    });
  }

  // ---------- Eventos ----------
  P.vistas.eventos = () => `<div class="painel"><div class="linha" style="border:0;padding-top:0"><div><p class="dica">Mesas de evento são temporárias: só aparecem no salão e só podem ser reservadas dentro do horário do evento. Encerrar o evento desativa essas mesas; o histórico fica guardado.</p></div>
    <button class="primario" data-acao="novo-evento">Novo evento</button></div>
    ${P.dados.eventos.length ? P.dados.eventos.map((e) => `<div class="cartao" style="margin:10px 0"><div class="linha" style="border:0;padding-top:0"><h3>${esc(e.nome)}</h3>${!e.ativo ? '<span class="selo neutro">Encerrado</span>' : e.emAndamento ? '<span class="selo ok">Acontecendo agora</span>' : '<span class="selo pendente">Agendado</span>'}</div>
      <p class="sub">${dataHora(e.inicio)} até ${dataHora(e.fim)}</p>
      <p style="margin:6px 0">${e.mesas.length ? e.mesas.map((m) => `${esc(m.nome)} (${m.lugares} lug.)`).join(', ') : '<span class="sub">Nenhuma mesa temporária ainda.</span>'}</p>
      ${e.ativo ? `<div class="acoes"><button data-acao="mesa-evento" data-id="${e.id}">Adicionar mesa temporária</button><button class="link" data-acao="editar-evento" data-id="${e.id}">Alterar horário</button><button class="link perigo" data-acao="encerrar-evento" data-id="${e.id}">Encerrar evento</button></div>` : ''}</div>`).join('') : '<p class="vazio">Nenhum evento cadastrado.</p>'}</div>`;
  function dialogoEvento(e) {
    P.formulario({ titulo: e ? 'Alterar evento' : 'Novo evento', campos: [
      { id: 'nome', rotulo: 'Nome do evento', valor: e?.nome, obrigatorio: true, max: 60 },
      { id: 'inicio', rotulo: 'Início', tipo: 'datetime-local', valor: e?.inicio || hojeLocal() + 'T19:00', obrigatorio: true },
      { id: 'fim', rotulo: 'Fim', tipo: 'datetime-local', valor: e?.fim || hojeLocal() + 'T23:59', obrigatorio: true },
    ] }, async (v) => { if (e) await api('PATCH', '/api/gestor/eventos/' + e.id, v); else await api('POST', '/api/gestor/eventos', v); aviso('Evento salvo.'); });
  }

  // ---------- Equipe ----------
  const PERFIS = [['garcom', 'Garçom'], ['caixa', 'Caixa'], ['cozinha', 'Cozinha'], ['gestor', 'Gestão']];
  const nomePerfil = (p) => PERFIS.find(([k]) => k === p)[1];
  P.vistas.equipe = () => `<div class="painel"><div class="linha" style="border:0;padding-top:0"><div><p class="dica">Todos entram pela mesma tela, em /entrar, com usuário e senha. Cada pessoa vê só as áreas dos perfis dela; a gestão vê todas.</p></div><button class="primario" data-acao="nova-pessoa">Nova pessoa</button></div>
    <div class="rolagem"><table class="tabela"><thead><tr><th>Nome</th><th>Usuário</th><th>Perfis</th><th>Situação</th><th>Aparelhos</th><th></th></tr></thead><tbody>
    ${P.dados.equipe.map((e) => `<tr class="${e.ativo ? '' : 'inativa'}"><td><b>${esc(e.nome)}</b>${e.nome === P.dados.usuario.nome ? ' <span class="dica">(você)</span>' : ''}</td><td>${esc(e.login)}${e.trocar_senha ? '<div class="dica">vai criar senha ao entrar</div>' : ''}</td><td>${e.perfis.map(nomePerfil).join(', ')}</td>
      <td>${e.ativo ? '<span class="selo ok">Ativa</span>' : '<span class="selo neutro">Desativada</span>'}</td><td>${e.sessoes}</td>
      <td class="acoes-tab"><button class="link" data-acao="editar-pessoa" data-id="${e.id}">Editar</button>${e.sessoes ? `<button class="link" data-acao="revogar" data-id="${e.id}">Desconectar</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div></div>`;
  P.vistas.clientes = () => {
    if (!P.estado.clientes) { api('GET', '/api/gestor/clientes').then((c) => { P.estado.clientes = c; P.desenhar(); }).catch((e) => aviso(e.message, true)); return '<p class="vazio">Carregando…</p>'; }
    const c = P.estado.clientes;
    return `<div class="painel"><p class="dica">Quem pede pelo QR sem conta não aparece aqui. Se alguém esquecer a senha, crie uma provisória e entregue pessoalmente; a pessoa troca ao entrar.</p>
      ${c.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Nome</th><th>Telefone</th><th>Desde</th><th class="dir">Pedidos</th><th class="dir">Reservas</th><th></th></tr></thead><tbody>${c.map((x) => `<tr><td><b>${esc(x.nome)}</b></td><td class="num">${esc(x.telefone)}</td><td>${dataHora(x.criado_em)}</td><td class="num dir">${x.pedidos}</td><td class="num dir">${x.reservas}</td><td><button class="link" data-acao="senha-cliente" data-id="${x.id}">Criar senha provisória</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nenhum cliente criou conta ainda. O cadastro fica em /entrar.</p>'}</div>`;
  };
  function dialogoPessoa(e) {
    P.formulario({ titulo: e ? `Editar ${e.nome}` : 'Nova pessoa', campos: [
      { id: 'nome', rotulo: 'Nome', valor: e?.nome, obrigatorio: true, max: 40 },
      { id: 'login', rotulo: e ? 'Usuário para entrar' : 'Usuário para entrar (vazio: criado a partir do nome)', valor: e?.login, max: 30 },
      { id: 'perfis', rotulo: 'O que esta pessoa faz', tipo: 'multi', valor: e?.perfis || ['garcom'], opcoes: PERFIS },
      { id: 'senha', rotulo: e ? 'Nova senha (vazio mantém a atual)' : 'Senha', tipo: 'password', obrigatorio: !e, max: 72, dica: 'PIN de 4 a 8 números, ou 8 caracteres ou mais. Gestão precisa de 8 caracteres.' },
      ...(e?.nome === P.dados.usuario.nome ? [] : [{ id: 'trocar_senha', rotulo: 'Pedir que crie a própria senha ao entrar', tipo: 'check', valor: e ? e.trocar_senha : true }]),
      ...(e ? [{ id: 'ativo', rotulo: 'Pode entrar no sistema', tipo: 'check', valor: e.ativo }] : []),
    ] }, async (v) => {
      // Mantém a tela inicial da pessoa quando o perfil principal continua marcado.
      const corpo = { ...v, papel: v.perfis.includes(e?.papel) ? e.papel : v.perfis[0] };
      if (e) { const r = await api('PATCH', '/api/gestor/equipe/' + e.id, corpo); aviso(r.sessoesRevogadas ? `Atualizado. ${r.sessoesRevogadas} ${r.sessoesRevogadas === 1 ? 'aparelho desconectado' : 'aparelhos desconectados'}.` : 'Atualizado.'); }
      else { const r = await api('POST', '/api/gestor/equipe', corpo); aviso(`Pessoa cadastrada. Usuário: ${r.login}.`); }
    });
  }

  // ---------- Segurança ----------
  P.vistas.seguranca = () => {
    if (!P.estado.copias) { api('GET', '/api/gestor/copias').then((c) => { P.estado.copias = c; P.desenhar(); }).catch((e) => aviso(e.message, true)); return '<p class="vazio">Carregando…</p>'; }
    const c = P.estado.copias;
    return `<div class="painel"><div class="linha" style="border:0;padding-top:0"><div><h2>Cópias de segurança</h2><p class="dica">O banco é copiado automaticamente a cada fechamento de turno e antes de cada atualização do sistema. Você também pode gravar uma cópia quando quiser. As cópias ficam em <b>${esc(c.pasta)}</b>; leve uma cópia para um pendrive ou nuvem com regularidade.</p></div>
      <button class="primario" data-acao="nova-copia">Gravar cópia agora</button></div>
      ${c.copias.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Arquivo</th><th>Gravada em</th><th class="dir">Tamanho</th></tr></thead><tbody>${c.copias.map((x) => `<tr><td class="num">${esc(x.nome)}</td><td>${dataHora(x.data)}</td><td class="num dir">${(x.tamanho / 1024).toFixed(0)} KB</td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nenhuma cópia ainda.</p>'}</div>
      <div class="painel"><h3>Como restaurar uma cópia</h3><ol class="sub" style="margin:8px 0 0 18px;line-height:1.7">
        <li>Feche o sistema (Ctrl+C na janela do servidor).</li>
        <li>No terminal, dentro da pasta <b>sistema</b>: <code>npm run restaurar -- ${esc(c.copias[0]?.nome || 'nome-da-copia.db')}</code></li>
        <li>O comando confere a cópia, guarda o banco atual em <b>copias</b> (nada é apagado) e coloca a cópia no lugar.</li>
        <li>Abra o sistema de novo com <code>npm start</code>.</li></ol></div>
      <div class="painel"><h3>Acessos</h3><p class="sub">Tablet perdido ou pessoa desligada: em Usuários, use Desconectar ou desmarque "Pode entrar no sistema". Para invalidar um QR fotografado, em Mesas, use Gerar novo link. Depois de 5 senhas erradas, o aparelho espera 10 minutos.</p>
      <p class="sub" style="margin-top:6px">Queda de internet ou do servidor: as telas mostram uma faixa vermelha e se reconectam sozinhas. Um toque repetido depois da volta não duplica pedido nem pagamento.</p></div>`;
  };

  // ---------- Histórico ----------
  P.vistas.historico = () => {
    if (!P.estado.auditoria) { api('GET', '/api/gestor/auditoria').then((a) => { P.estado.auditoria = a; P.desenhar(); }).catch((e) => aviso(e.message, true)); return '<p class="vazio">Carregando…</p>'; }
    return `<div class="painel"><div class="linha" style="border:0;padding-top:0"><p class="dica">Últimas 80 ações registradas: quem, o quê e quando. PINs e dados de pagamento não aparecem.</p><button class="link" data-acao="recarregar-historico">Atualizar</button></div>
      <div class="rolagem"><table class="tabela"><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Objeto</th><th>Detalhe</th></tr></thead><tbody>
      ${P.estado.auditoria.map((a) => `<tr><td class="num">${dataHora(a.quando)}</td><td>${esc(a.quem.split(':').pop())}</td><td>${esc(a.acao.replace(/_/g, ' '))}</td><td>${esc(a.objeto)}</td><td class="sub detalhe">${esc(a.detalhe)}</td></tr>`).join('')}
      </tbody></table></div></div>`;
  };

  async function dialogoLancamento(id) {
    try {
      const { lancamento: l, pedido: p, ajuste } = await api('GET', '/api/gestor/lancamentos/' + id);
      P.mostrar(`<p class="ey">Lançamento ${esc(l.referencia)}</p><h2>${meioNome(l.meio)}, ${dinheiro(l.valor)}</h2>
        ${ajuste ? `<p class="painel borda-atencao" style="margin:8px 0">${esc(ajuste.texto)}, ${ajuste.status === 'pendente' ? 'pendente de tratamento' : `${ajuste.tratamento === 'estornar' ? 'devolvido' : 'mantido'} por ${esc(ajuste.resolvido_por)}`}</p>` : ''}
        <div style="margin:10px 0">
        <div class="linha"><span>Pedido</span><b>${esc(p.numero)}, ${esc(p.mesa)}${p.ocupacao_id ? ` (ocupação #${p.ocupacao_id})` : ''}</b></div>
        <div class="linha"><span>Origem</span><b>${p.origem === 'garcom' ? 'Lançado por ' + esc(p.garcom) : 'Celular do cliente'}</b></div>
        <div class="linha"><span>Recebido por</span><b>${esc(l.garcom || 'Pago pelo cliente no celular')}</b></div>
        <div class="linha"><span>Horário</span><b>${dataHora(l.criado_em)}</b></div>
        ${l.entregue ? `<div class="linha"><span>Entregue / troco</span><b>${dinheiro(l.entregue)} / ${dinheiro(l.troco)}</b></div>` : ''}
        <div class="linha"><span>Total do pedido</span><b>${dinheiro(p.total)}, ${p.status === 'pago' ? 'pago' : p.status === 'cancelado' ? 'cancelado' : 'falta ' + dinheiro(p.saldo)}</b></div></div>
        <div class="acoes" style="margin:6px 0"><button data-acao="conciliacao" data-id="${p.id}">Conciliação do pedido (estoque e financeiro)</button></div>
        <p class="ey">Itens</p>${p.itens.map((i) => `<div class="item-pedido"><span>${i.qtd}× ${esc(i.nome)}</span><span class="num">${dinheiro(i.preco * i.qtd)}</span></div>`).join('')}
        <p class="ey" style="margin-top:10px">Todos os pagamentos do pedido</p>${p.recebimentos.map((r) => `<div class="item-pedido"><span>${meioNome(r.meio)}${r.garcom ? ', ' + esc(r.garcom) : ''}, ${hora(r.criado_em)}${r.em_ajuste ? ', em ajuste' : ''}</span><span class="num">${dinheiro(r.valor)}</span></div>`).join('')}`);
    } catch (e) { aviso(e.message, true); }
  }

  Object.assign(P.acoes, {
    'fechar-turno': () => { if (P.confirmar('Fechar o turno? O relatório fica guardado como está agora.')) P.executar(async () => { const r = await api('POST', '/api/gestor/turno/fechar'); P.estado.copias = null; aviso(r.copia ? 'Turno fechado. Cópia de segurança gravada.' : 'Turno fechado, mas a cópia de segurança falhou. Grave uma em Configurações, Cópias de segurança.', !r.copia); return r; }); },
    'pedidos-hoje': () => { P.estado = {}; P.desenhar(); },
    'ver-turno': async (b) => { try { P.estado.relatorio = await api('GET', '/api/gestor/turnos/' + b.dataset.id); P.desenhar(); window.scrollTo(0, 0); } catch (e) { aviso(e.message, true); } },
    'voltar-turno': () => { P.estado.relatorio = null; P.desenhar(); },
    'lancamento': (b) => dialogoLancamento(b.dataset.id),
    'fundo': (b) => { const c = caixaDe(b.dataset.id); P.formulario({ titulo: `Fundo de troco: ${c.nome}`, campos: [{ id: 'fundo', rotulo: 'Fundo (R$)', dinheiro: true, valor: c.fundo, obrigatorio: true }] }, (v) => api('POST', '/api/gestor/turno/fundo', { garcomId: Number(b.dataset.id), fundo: v.fundo })); },
    'movimento': (b) => { const c = caixaDe(b.dataset.id); P.formulario({ titulo: `Reforço ou retirada: ${c.nome}`, subtitulo: `Esperado agora na gaveta: ${dinheiro(c.esperado || 0)}`, campos: [
      { id: 'tipo', rotulo: 'Movimento', tipo: 'select', valor: 'sangria', opcoes: [['sangria', 'Retirada (dinheiro sai da gaveta)'], ['suprimento', 'Reforço de troco (dinheiro entra)']] },
      { id: 'valor', rotulo: 'Valor (R$)', dinheiro: true, obrigatorio: true }, { id: 'motivo', rotulo: 'Motivo', obrigatorio: true, max: 140 }] },
      (v) => api('POST', '/api/gestor/caixa/movimento', { garcomId: Number(b.dataset.id), ...v })); },
    'contar': (b) => { const c = caixaDe(b.dataset.id); P.formulario({ titulo: `Contagem: ${c.nome}`, subtitulo: 'Informe o total de notas e moedas contado na gaveta.', campos: [{ id: 'contado', rotulo: 'Total contado (R$)', dinheiro: true, obrigatorio: true }] },
      async (v) => { const r = await api('POST', '/api/gestor/caixa/contar', { garcomId: Number(b.dataset.id), contado: v.contado }); aviso(r.diferenca === 0 ? 'Contagem bate com o esperado.' : `Diferença: ${dinheiro(Math.abs(r.diferenca))} ${r.diferenca < 0 ? 'a menos' : 'a mais'}.`); }); },
    'conferir': (b) => { const c = caixaDe(b.dataset.id); P.formulario({ titulo: `Conferir caixa: ${c.nome}`,
      subtitulo: `Esperado <b>${dinheiro(c.esperado)}</b>: contado <b>${dinheiro(c.contado)}</b>, ${c.diferenca === 0 ? 'sem diferença' : `<b class="neg">${dinheiro(Math.abs(c.diferenca))} ${c.diferenca < 0 ? 'a menos' : 'a mais'}</b>`}`,
      campos: [{ id: 'justificativa', rotulo: c.diferenca === 0 ? 'Observação (opcional)' : 'Justificativa da diferença (obrigatória)', tipo: 'textarea' }], botao: 'Confirmar conferência' },
      (v) => api('POST', '/api/gestor/caixa/conferir', { garcomId: Number(b.dataset.id), justificativa: v.justificativa })); },
    'tratar-ajuste': (b) => { const a = [...P.dados.ajustes, ...(P.dados.turno?.ajustes || []), ...(P.estado.relatorio?.ajustesPosteriores || [])].find((x) => x.id === Number(b.dataset.id));
      P.formulario({ titulo: 'Tratar crédito', subtitulo: `${esc(a.texto)}<br>${esc(a.mesa)}: pedido ${esc(a.numero)}, <b>${dinheiro(a.valor)}</b>, ref. ${esc(a.referencia || '')}`, campos: [
        { id: 'tratamento', rotulo: 'Tratamento', tipo: 'select', valor: 'estornar', opcoes: [['estornar', 'Devolver ao cliente (estorno de teste)'], ['manter', 'Manter o valor (ex.: item foi entregue)']] },
        { id: 'justificativa', rotulo: 'Justificativa (fica no histórico)', tipo: 'textarea' }], botao: 'Registrar tratamento' },
      async (v) => { await api('POST', '/api/gestor/ajustes/' + a.id, v); aviso('Tratamento registrado.'); if (P.estado.relatorio) P.estado.relatorio = await api('GET', '/api/gestor/turnos/' + P.estado.relatorio.turno.id); }); },
    'novo-produto': () => dialogoProduto(null),
    'editar-produto': (b) => dialogoProduto(P.dados.produtos.find((p) => p.id === Number(b.dataset.id))),
    'alternar-produto': (b) => { const p = P.dados.produtos.find((x) => x.id === Number(b.dataset.id)); P.executar(() => api('PATCH', '/api/gestor/produtos/' + p.id, { disponivel: !p.disponivel }), 'Cardápio atualizado.'); },
    'nova-mesa': () => dialogoMesa(null),
    'editar-mesa': (b) => dialogoMesa(P.dados.mesas.find((m) => m.id === Number(b.dataset.id))),
    'link-mesa': (b) => { if (P.confirmar('Gerar um novo link? O QR antigo desta mesa deixa de funcionar e precisará ser reimpresso.')) P.executar(() => api('POST', `/api/gestor/mesas/${b.dataset.id}/novo-link`), 'Novo link gerado.'); },
    'nova-pessoa': () => dialogoPessoa(null),
    'editar-pessoa': (b) => dialogoPessoa(P.dados.equipe.find((e) => e.id === Number(b.dataset.id))),
    'revogar': (b) => { if (P.confirmar('Desconectar todos os aparelhos desta pessoa? Ela precisará entrar de novo.')) P.executar(() => api('POST', `/api/gestor/equipe/${b.dataset.id}/revogar`), 'Aparelhos desconectados.'); },
    'senha-cliente': async (b) => {
      if (!P.confirmar('Criar uma senha provisória? A senha atual deixa de valer e os aparelhos do cliente são desconectados.')) return;
      try { const r = await api('POST', `/api/gestor/clientes/${b.dataset.id}/senha`); P.mostrar(`<h2>Senha provisória</h2><p class="codigo-grande">${esc(r.senha)}</p><p class="sub">Aparece só agora. Entregue ao cliente; ele cria a própria senha ao entrar.</p>`); } catch (e) { aviso(e.message, true); }
    },
    'ver-reserva': (b) => {
      const r = P.estado.reservas.reservas.find((x) => x.id === Number(b.dataset.id));
      P.mostrar(`<h2>Reserva de ${esc(r.nome)}</h2>${P.cartaoReserva(r, r.status === 'confirmada' ? `<button class="link" data-acao="editar-reserva" data-id="${r.id}">Alterar</button>` : '')}`);
    },
    'nova-reserva': () => dialogoReserva(null),
    'editar-reserva': (b) => { document.querySelector('#dlg').close(); dialogoReserva(P.estado.reservas.reservas.find((r) => r.id === Number(b.dataset.id))); },
    'dia-hoje': () => { P.estado.dia = null; P.estado.reservas = null; P.desenhar(); },
    'novo-evento': () => dialogoEvento(null),
    'editar-evento': (b) => dialogoEvento(P.dados.eventos.find((e) => e.id === Number(b.dataset.id))),
    'encerrar-evento': (b) => { if (P.confirmar('Encerrar o evento? As mesas temporárias deixam de aparecer no salão.')) P.executar(() => api('PATCH', '/api/gestor/eventos/' + b.dataset.id, { ativo: false }), 'Evento encerrado.'); },
    'mesa-evento': (b) => P.formulario({ titulo: 'Mesa temporária', campos: [
      { id: 'identificador', rotulo: 'Identificador', obrigatorio: true, max: 20, dica: 'Ex.: Palco 1' },
      { id: 'lugares', rotulo: 'Lugares', tipo: 'number', valor: 6, obrigatorio: true }] },
      async (v) => { await api('POST', `/api/gestor/eventos/${b.dataset.id}/mesas`, { ...v, lugares: Number(v.lugares) }); aviso('Mesa do evento criada.'); }),
    'nova-copia': () => P.executar(async () => { const r = await api('POST', '/api/gestor/copias'); P.estado.copias = null; return r; }, 'Cópia de segurança gravada.'),
    'recarregar-historico': () => { P.estado.auditoria = null; P.desenhar(); },
  });
  void paraCampo;
  P.iniciar();
})();
