'use strict';
// PDV usado por garçom e caixa: catálogo com rascunho por mesa, recebimentos e gaveta de cada pessoa.
(() => {
  if (!['garcom', 'caixa'].includes(KLP.papel)) return;
  const { dinheiro, esc, api, aviso, hora, id: novoId, centavos } = KL;
  const P = KLP;
  const base = '/api/' + P.papel;
  const dlg = document.querySelector('#dlg');
  const MEIO = { pix: 'Pix (teste)', dinheiro: 'Dinheiro', cartao: 'Cartão (teste)' };
  P.meioNome = (m) => MEIO[m] || m;
  P.semTurno = () => (P.dados.turno ? '' : '<div class="painel aviso-painel"><b>Turno fechado.</b> <span class="sub">A gestão precisa abrir o turno para receber pedidos e pagamentos.</span></div>');
  P.acharPedido = (id) => {
    for (const m of P.dados.mesas || []) for (const p of m.pedidos) if (p.id === Number(id)) return { ...p, mesa: m.nome };
    const a = P.dados.abertos?.find((x) => x.id === Number(id));
    if (a) return a;
    const r = P.dados.retiradas.find((x) => x.id === Number(id));
    return r ? { ...r, mesa: `Retirada ${r.codigo}, ${r.nome}` } : null;
  };

  // ---------- Rascunho: guardado no aparelho até ser enviado ----------
  const chaveDe = (k) => `kl-rascunho-${P.papel}-${k}`;
  const novo = () => ({ linhas: [], obs: '', nome: '', telefone: '', idem: novoId() });
  P.rascunho = (k) => { try { return JSON.parse(sessionStorage.getItem(chaveDe(k))) || novo(); } catch { return novo(); } };
  // Mudar o conteúdo gera outro identificador: repetir o mesmo envio não duplica, mudar cria um pedido novo.
  const gravar = (k, r, mudou = true) => { if (mudou) r.idem = novoId(); sessionStorage.setItem(chaveDe(k), JSON.stringify(r)); };
  const produto = (id) => P.dados.cardapio.find((p) => p.id === Number(id));
  const qtdDe = (r) => r.linhas.reduce((a, l) => a + l.qtd, 0);
  const totalDe = (r) => r.linhas.reduce((a, l) => a + (produto(l.produto_id)?.preco || 0) * l.qtd, 0);
  P.itensNoRascunho = (k) => qtdDe(P.rascunho(k));

  // ---------- Catálogo ----------
  const semAcento = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function grade(k) {
    const termo = semAcento(P.estado.busca || ''), cat = P.estado.categoria || '';
    const lista = P.dados.cardapio.filter((p) => (!cat || p.categoria === cat) && (!termo || semAcento(p.nome + ' ' + p.descricao).includes(termo)));
    if (!lista.length) return `<p class="vazio">Nenhum produto com esse nome. <button class="link" data-acao="limpar-busca">Ver todos</button></p>`;
    const r = P.rascunho(k);
    return lista.map((p) => {
      const n = r.linhas.filter((l) => l.produto_id === p.id).reduce((a, l) => a + l.qtd, 0);
      const fim = p.estoque !== null && n >= p.estoque;
      return `<button class="produto ${n ? 'escolhido' : ''}" data-acao="pdv-mais" data-k="${k}" data-id="${p.id}" ${!p.podeVender || fim || !P.dados.turno ? 'disabled' : ''}>
        <b>${esc(p.nome)}</b><span class="num">${dinheiro(p.preco)}</span>${!p.podeVender ? '<small>Esgotado</small>' : p.estoque !== null && p.estoque <= 5 ? `<small>Restam ${p.estoque}</small>` : ''}${n ? `<i aria-label="${n} no pedido">${n}</i>` : ''}</button>`;
    }).join('');
  }
  P.catalogo = (k) => {
    const cats = [...new Set(P.dados.cardapio.map((p) => p.categoria))];
    return `<section class="catalogo" aria-label="Cardápio">
      <input type="search" data-entrada="busca" data-k="${k}" placeholder="Buscar produto" aria-label="Buscar produto" value="${esc(P.estado.busca || '')}">
      <div class="chips" role="group" aria-label="Categorias">${['', ...cats].map((c) => `<button data-acao="categoria" data-valor="${esc(c)}" aria-pressed="${(P.estado.categoria || '') === c}">${esc(c || 'Tudo')}</button>`).join('')}</div>
      <div class="produtos" id="grade">${grade(k)}</div></section>`;
  };
  P.entradas.busca = (el) => { P.estado.busca = el.value; document.querySelector('#grade').innerHTML = grade(el.dataset.k); };
  P.entradas.rascunho = (el) => { const r = P.rascunho(el.dataset.k); r[el.name] = el.value; gravar(el.dataset.k, r); };

  // ---------- Itens ainda não enviados ----------
  P.blocoRascunho = (k, rotulo) => {
    const r = P.rascunho(k);
    if (!r.linhas.length) return `<p class="vazio">Toque num produto para montar ${k === 'balcao' ? 'o pedido' : 'a rodada'}.</p>`;
    return `<div class="rascunho"><h3>${esc(rotulo)}</h3>${r.linhas.map((l, i) => {
      const p = produto(l.produto_id);
      return `<div class="linha-comanda"><div><b>${esc(p?.nome || 'Produto fora do cardápio')}</b>${l.observacao ? `<span class="obs-item">${esc(l.observacao)}</span>` : ''}<button class="link" data-acao="pdv-obs" data-k="${k}" data-i="${i}">${l.observacao ? 'Mudar observação' : 'Observação'}</button></div>
        <div class="qtd"><button data-acao="pdv-qtd" data-k="${k}" data-i="${i}" data-n="-1" aria-label="Tirar um ${esc(p?.nome)}">−</button><span>${l.qtd}</span><button data-acao="pdv-qtd" data-k="${k}" data-i="${i}" data-n="1" aria-label="Mais um ${esc(p?.nome)}">+</button></div>
        <span class="num">${dinheiro((p?.preco || 0) * l.qtd)}</span></div>`;
    }).join('')}
    ${k === 'balcao' ? `<div class="duas-col"><label>Nome do cliente<input name="nome" data-entrada="rascunho" data-k="${k}" maxlength="60" value="${esc(r.nome)}"></label><label>Telefone (opcional)<input name="telefone" type="tel" data-entrada="rascunho" data-k="${k}" value="${esc(r.telefone)}"></label></div>` : ''}
    <label>Observação do pedido<input name="obs" data-entrada="rascunho" data-k="${k}" maxlength="300" value="${esc(r.obs)}"></label>
    <button class="primario largo" data-acao="pdv-enviar" data-k="${k}" ${P.dados.turno ? '' : 'disabled'}>Enviar ${k === 'balcao' ? 'pedido' : 'rodada'}, ${dinheiro(totalDe(r))}</button></div>`;
  };
  P.barraComanda = (k, extra = '') => `<div class="barra-comanda"><button class="primario largo" data-acao="ver-comanda">${P.estado.verComanda ? 'Voltar ao cardápio' : `Ver comanda${P.itensNoRascunho(k) ? `: ${P.itensNoRascunho(k)} a enviar, ${dinheiro(totalDe(P.rascunho(k)))}` : extra}`}</button></div>`;

  P.telaBalcao = (voltar = true) => `${P.semTurno()}${voltar ? '<button class="link voltar" data-acao="fechar-balcao">Voltar às retiradas</button>' : ''}
    <div class="pdv ${P.estado.verComanda ? 'so-comanda' : ''}">${P.catalogo('balcao')}<section class="comanda" data-rolagem="comanda"><h2>Venda no balcão</h2>${P.blocoRascunho('balcao', 'O que o cliente vai levar')}</section></div>${P.barraComanda('balcao')}`;

  // ---------- Pedido já enviado ----------
  const podeEntregar = (i) => P.papel === 'garcom' && i.tarefa_id && ((i.destino === 'salao' && i.tarefa_status === 'na_fila') || (i.destino === 'cozinha' && i.tarefa_status === 'pronto'));
  const SIT = (i, p) => p.status === 'cancelado' ? 'Cancelado' : !i.tarefa_status ? 'Espera o pagamento' : i.tarefa_status === 'entregue' ? 'Entregue' : i.destino === 'salao' ? 'Pegar na geladeira' : { na_fila: 'Na fila da cozinha', em_preparo: 'Em preparo', pronto: 'Pronto para levar' }[i.tarefa_status];
  P.blocoPedido = (p, titulo, atalhos = false) => {
    const selo = p.status === 'pago' ? '<span class="selo ok">Pago</span>' : p.status === 'cancelado' ? '<span class="selo neutro">Cancelado</span>' : `<span class="selo alerta">Falta ${dinheiro(p.saldo)}</span>`;
    return `<article class="rodada ${p.status}"><div class="linha-topo"><h3>${titulo || 'Pedido ' + esc(p.numero)}</h3>${selo}</div>
      <p class="dica">${titulo ? 'Pedido ' + esc(p.numero) + ', ' : ''}${hora(p.criado_em)}, ${p.origem === 'cliente' ? 'pelo celular do cliente' : 'por ' + esc(p.garcom || 'equipe')}</p>
      ${p.itens.map((i) => `<div class="linha-comanda"><div><b>${i.qtd}× ${esc(i.nome)}</b>${i.observacao ? `<span class="obs-item">${esc(i.observacao)}</span>` : ''}<span class="sub">${SIT(i, p)}</span></div>
        ${podeEntregar(i) ? `<button data-acao="entregar" data-id="${i.tarefa_id}">Entregue</button>` : ''}<span class="num">${dinheiro(i.preco * i.qtd)}</span></div>`).join('')}
      ${p.observacao ? `<p class="obs-item">Pedido: ${esc(p.observacao)}</p>` : ''}
      ${p.recebimentos.map((r) => `<div class="linha-comanda pagamento"><span>${P.meioNome(r.meio)}${r.garcom ? ', ' + esc(r.garcom) : ', celular'}${r.em_ajuste ? ' (em ajuste)' : ''}</span><span class="num">−${dinheiro(r.valor)}</span></div>`).join('')}
      ${p.pixPendente ? `<div class="pix-pendente">${p.pixPendente.meio === 'cartao' ? 'Cartão' : 'Pix'} de ${dinheiro(p.pixPendente.valor)} aguardando confirmação <button class="link" data-acao="ver-pix" data-pedido="${p.id}">Ver cobrança</button></div>` : ''}
      ${p.recusa ? `<p class="erro-form">${p.recusa.meio === 'cartao' ? 'Cartão' : 'Pix'} de ${dinheiro(p.recusa.valor)} recusado. Nada foi cobrado.</p>` : ''}
      ${p.status === 'aguardando_pagamento' ? `${atalhos ? `<div class="meios"><button class="primario" data-acao="receber" data-pedido="${p.id}" data-atalho="F2">Dinheiro<kbd>F2</kbd></button><button data-acao="pix" data-pedido="${p.id}" data-atalho="F3">Pix (teste)<kbd>F3</kbd></button><button data-acao="cartao" data-pedido="${p.id}" data-atalho="F4">Cartão (teste)<kbd>F4</kbd></button></div>` : ''}<div class="acoes receber">${atalhos ? '' : `<button class="primario" data-acao="receber" data-pedido="${p.id}">Dinheiro</button><button data-acao="pix" data-pedido="${p.id}">Pix (teste)</button><button data-acao="cartao" data-pedido="${p.id}">Cartão (teste)</button>`}
        ${p.pago ? '' : `<button class="link perigo" data-acao="cancelar-pedido" data-pedido="${p.id}">Cancelar pedido</button>`}</div>` : ''}</article>`;
  };

  // ---------- Gaveta ----------
  P.vistas.caixa = () => {
    const c = P.dados.caixa;
    if (!c) return P.semTurno();
    const sit = c.situacao === 'a_contar' ? '<span class="selo alerta">A contar</span>' : c.situacao === 'a_conferir' ? '<span class="selo pendente">Aguardando conferência</span>' : `<span class="selo ok">Conferido por ${esc(c.conferido_por)}</span>`;
    const linha = (t, v, s = '') => `<div class="linha-comanda"><span>${t}</span><span class="num">${s}${dinheiro(v)}</span></div>`;
    return `<div class="duas-areas"><section class="comanda fixa"><h2>Movimento</h2>
        ${linha('Fundo de troco', c.fundo)}${linha(`Dinheiro de clientes (${c.recebimentos})`, c.dinheiro, '+')}
        ${c.movimentos.map((m) => linha(`${m.tipo === 'suprimento' ? 'Reforço' : 'Retirada'}: ${esc(m.motivo)}<br><span class="sub">${hora(m.criado_em)}, ${esc(m.por_nome)}</span>`, m.valor, m.tipo === 'sangria' ? '−' : '+')).join('')}
        <div class="linha-comanda total"><b>Deve haver na gaveta</b><b class="num">${dinheiro(c.esperado)}</b></div></section>
      <section class="painel"><div class="linha-topo"><h2>Contagem física</h2>${sit}</div>
        ${c.contado != null ? `<p>Você contou <b>${dinheiro(c.contado)}</b> às ${hora(c.contado_em)}. ${c.diferenca === 0 ? 'Bate com o esperado.' : `Diferença de <b class="neg">${dinheiro(Math.abs(c.diferenca))} ${c.diferenca < 0 ? 'a menos' : 'a mais'}</b>.`}</p>` : '<p class="sub">No fim do turno, conte as notas e moedas e informe o total.</p>'}
        <form data-form="contar"><label>Total contado (R$)<input name="contado" inputmode="decimal" required placeholder="0,00"></label><button class="primario" type="submit">${c.contado != null ? 'Contar de novo' : 'Registrar contagem'}</button></form>
        <p class="dica" style="margin-top:12px">Pix e cartão não entram na gaveta.</p></section></div>`;
  };
  P.formularios.contar = (form) => {
    const v = centavos(form.contado.value);
    if (!(v >= 0)) return aviso('Informe o valor contado.', true);
    P.executar(() => api('POST', base + '/caixa/contar', { contado: v }), 'Contagem registrada.');
  };

  // ---------- Diálogos de recebimento ----------
  function dialogoReceber(pedidoId, nota) {
    const p = P.acharPedido(pedidoId);
    if (!p) return aviso('Pedido não encontrado. Atualize a tela.', true);
    const idem = novoId();
    P.formulario({
      titulo: 'Receber em dinheiro', subtitulo: `${esc(p.mesa)}, pedido ${esc(p.numero)}. Falta <b>${dinheiro(p.saldo)}</b> de ${dinheiro(p.total)}.`,
      campos: [{ id: 'entregue', rotulo: 'Valor entregue pelo cliente (R$)', dinheiro: true, valor: nota || p.saldo, obrigatorio: true }],
      extra: '<p id="trocoPrev" class="destaque-valor" aria-live="polite"></p>', botao: 'Confirmar recebimento',
    }, async (v, d) => {
      const r = await api('POST', `${base}/pedidos/${p.id}/dinheiro`, { entregue: v.entregue, idem });
      d.dataset.manter = '1';
      P.mostrar(`<h2>${r.troco ? 'Devolva ' + dinheiro(r.troco) + ' de troco' : 'Recebido sem troco'}</h2>
        <p style="margin:10px 0">${dinheiro(r.recebimento.valor)} em dinheiro na sua gaveta.</p>
        <p>${r.quitou ? '<b>Pedido pago.</b> O preparo foi liberado.' : `Ainda falta ${dinheiro(r.saldo)} neste pedido.`}</p>`);
    });
    const campo = dlg.querySelector('#f_entregue');
    const prev = () => {
      const v = centavos(campo.value);
      dlg.querySelector('#trocoPrev').innerHTML = !(v > 0) ? 'Informe o valor recebido.' : v >= p.saldo ? `Troco a devolver: <b>${dinheiro(v - p.saldo)}</b>` : `Continua faltando <b>${dinheiro(p.saldo - v)}</b>.`;
    };
    campo.addEventListener('input', prev); prev();
  }
  function mostrarPix(p, t) {
    const nome = t.meio === 'cartao' ? 'Cartão' : 'Pix';
    P.mostrar(`<h2>${nome} de ${dinheiro(t.valor)}</h2><p class="sub" style="margin:6px 0">${esc(p.mesa)}, pedido ${esc(p.numero)}. ${t.meio === 'cartao' ? 'Cobrança aberta no celular do cliente.' : 'Mostre o código ao cliente.'} Ambiente de teste: nada é cobrado.</p>
      <div class="pix-codigo">${esc(t.referencia)}</div>
      <div class="acoes" style="margin-top:10px"><button class="primario" data-acao="simular-pix" data-ref="${esc(t.referencia)}">Simular aprovação</button><button data-acao="cancelar-pix" data-pedido="${p.id}">Cancelar cobrança</button></div>`);
  }
  const redesenhar = () => P.desenhar();

  Object.assign(P.acoes, {
    'categoria': (b) => { P.estado.categoria = b.dataset.valor; redesenhar(); },
    'limpar-busca': () => { P.estado.busca = ''; P.estado.categoria = ''; redesenhar(); },
    'ver-comanda': () => { P.estado.verComanda = !P.estado.verComanda; redesenhar(); window.scrollTo(0, 0); },
    'pdv-mais': (b) => {
      const r = P.rascunho(b.dataset.k), id = Number(b.dataset.id);
      const l = r.linhas.find((x) => x.produto_id === id && !x.observacao);
      if (l) l.qtd++; else r.linhas.push({ produto_id: id, qtd: 1, observacao: '' });
      gravar(b.dataset.k, r); redesenhar();
      document.querySelector(`[data-acao=pdv-mais][data-id="${id}"]`)?.focus({ preventScroll: true });
    },
    'pdv-qtd': (b) => {
      const r = P.rascunho(b.dataset.k), l = r.linhas[b.dataset.i], p = produto(l.produto_id), n = l.qtd + Number(b.dataset.n);
      const soma = r.linhas.filter((x) => x.produto_id === l.produto_id).reduce((a, x) => a + x.qtd, 0);
      if (Number(b.dataset.n) > 0 && p?.estoque != null && soma >= p.estoque) return aviso(`Restam ${p.estoque} de ${p.nome}.`);
      if (n > 0) l.qtd = n; else r.linhas.splice(b.dataset.i, 1);
      gravar(b.dataset.k, r); redesenhar();
    },
    'pdv-obs': (b) => {
      const r = P.rascunho(b.dataset.k), l = r.linhas[b.dataset.i];
      const campos = [{ id: 'observacao', rotulo: 'O que muda neste item?', valor: l.observacao, max: 140, dica: 'Ex.: sem cebola, ponto da carne, gelo à parte' }];
      if (l.qtd > 1) campos.push({ id: 'um', rotulo: `Só em uma unidade (de ${l.qtd})`, tipo: 'check', valor: false });
      P.formulario({ titulo: produto(l.produto_id)?.nome || 'Item', campos, botao: 'Guardar observação' }, async (v) => {
        const obs = v.observacao.trim();
        if (v.um && obs) { l.qtd--; r.linhas.splice(Number(b.dataset.i) + 1, 0, { ...l, qtd: 1, observacao: obs }); } else l.observacao = obs;
        gravar(b.dataset.k, r);
      });
    },
    'pdv-enviar': async (b) => {
      const k = b.dataset.k, r = P.rascunho(k);
      b.disabled = true;
      try {
        const corpo = { itens: r.linhas, observacao: r.obs, idem: r.idem };
        const x = k === 'balcao' ? await api('POST', base + '/retirada', { ...corpo, nome: r.nome, telefone: r.telefone }) : await api('POST', `${base}/mesas/${k}/pedidos`, corpo);
        sessionStorage.removeItem(chaveDe(k));
        aviso(k === 'balcao' ? `Retirada ${x.codigo} criada. Informe o código ao cliente e receba o pagamento.` : 'Rodada enviada. O preparo começa depois do pagamento.');
        if (k === 'balcao' && P.aba === 'venda') { P.aba = 'receber'; P.estado = { pedido: x.pedidoId }; } else if (k === 'balcao') P.estado.balcao = false; else P.estado.verComanda = true;
        await P.carregar(true);
        document.querySelector(`[data-acao=receber][data-pedido="${x.pedidoId}"]`)?.scrollIntoView({ block: 'center' });
      } catch (e) { aviso(e.message, true); b.disabled = false; if (e.status) P.carregar(true); }
    },
    'nova-retirada': () => { P.estado = { balcao: true }; redesenhar(); window.scrollTo(0, 0); },
    'fechar-balcao': () => { P.estado = {}; redesenhar(); },
    'receber': (b) => dialogoReceber(Number(b.dataset.pedido), b.dataset.nota ? Number(b.dataset.nota) : null),
    'cancelar-pedido': (b) => { if (P.confirmar('Cancelar este pedido? Ele ainda não tem pagamento.')) P.executar(() => api('POST', `${base}/pedidos/${b.dataset.pedido}/cancelar`), 'Pedido cancelado.'); },
    'pix': (b) => {
      const p = P.acharPedido(b.dataset.pedido), idem = novoId();
      if (p.pixPendente) return mostrarPix(p, p.pixPendente);
      P.formulario({ titulo: 'Cobrar com Pix (teste)', subtitulo: `${esc(p.mesa)}. Falta <b>${dinheiro(p.saldo)}</b>. Para receber uma parte, troque o valor.`, campos: [{ id: 'valor', rotulo: 'Valor do Pix (R$)', dinheiro: true, valor: p.saldo, obrigatorio: true }], botao: 'Gerar Pix' },
        async (v, d) => { const r = await api('POST', `${base}/pedidos/${p.id}/pix`, { valor: v.valor, idem }); d.dataset.manter = '1'; mostrarPix(p, r.tentativa); });
    },
    'ver-pix': (b) => { const p = P.acharPedido(b.dataset.pedido); mostrarPix(p, p.pixPendente); },
    'cancelar-pix': (b) => { dlg.close(); P.executar(() => api('POST', `${base}/pedidos/${b.dataset.pedido}/pix/cancelar`), 'Cobrança cancelada.'); },
    'cartao': (b) => {
      const p = P.acharPedido(b.dataset.pedido), idem = novoId();
      P.formulario({ titulo: 'Cartão na maquininha (teste)', subtitulo: `${esc(p.mesa)}. Falta <b>${dinheiro(p.saldo)}</b>. Registro manual até a integração com a maquininha da Luna.`,
        campos: [{ id: 'valor', rotulo: 'Valor aprovado (R$)', dinheiro: true, valor: p.saldo, obrigatorio: true }, { id: 'autorizacao', rotulo: 'Código de autorização do comprovante (opcional)', max: 20 }], botao: 'Registrar cartão' },
        async (v) => { const r = await api('POST', `${base}/pedidos/${p.id}/cartao`, { ...v, idem }); aviso(r.quitou ? 'Pedido pago. Preparo liberado.' : `Registrado. Falta ${dinheiro(r.saldo)}.`); });
    },
  });
})();
