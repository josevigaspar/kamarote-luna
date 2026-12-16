'use strict';
// Retirada: cardápio e carrinho em /retirada; acompanhamento com previsão em /retirada/CODIGO.
(() => {
  const { dinheiro, esc, api, aviso, hora, id: novoId } = KL;
  const $ = (s) => document.querySelector(s);
  const vista = $('#vista');
  const codigo = /^\/retirada\/[\w-]+$/.test(EnderecoDemo.pathname) ? EnderecoDemo.pathname.split('/').pop() : null;
  const ETAPAS = [['aguardando_pagamento', 'Pagamento'], ['recebido', 'Pedido recebido'], ['em_preparo', 'Em preparo'], ['pronto', 'Pronto para retirar'], ['retirado', 'Retirado']];
  let info = null, revisando = false, conta = null;
  const podePedir = () => info.ativa && info.aberto;
  const carrinho = KL.carrinho({ chave: 'kl-carrinho-retirada', cardapio: () => info.cardapio, podePedir, aoMudar: () => { if (carrinho.vazio()) revisando = false; desenhar(); } });

  // ---------- Pedido ----------
  async function carregar() {
    try { info = await api('GET', '/api/retirada'); carrinho.conferir(); if (carrinho.vazio()) revisando = false; desenhar(); } catch (e) { if (e.status) vista.innerHTML = `<div class="painel"><p>${esc(e.message)}</p></div>`; }
  }
  function desenhar() {
    const digitado = { nome: $('#nome')?.value, telefone: $('#telefone')?.value };
    $('#subtitulo').textContent = podePedir() ? `Pague pelo celular e retire no balcão. Hoje, cerca de ${info.estimativaMin} min após o pagamento.` : 'Retirada fechada agora';
    $('#barra').hidden = revisando || !carrinho.qtd();
    $('#botaoCarrinho').textContent = carrinho.rotulo();
    if (revisando) {
      vista.innerHTML = `${carrinho.revisao()}<form id="form" class="painel">
        <label>Nome de quem vai retirar<input id="nome" maxlength="60" autocomplete="name" required value="${esc(digitado.nome ?? conta?.nome ?? localStorage.getItem('kl-nome') ?? '')}"></label>
        <label>Telefone com DDD<input id="telefone" type="tel" autocomplete="tel" required value="${esc(digitado.telefone ?? conta?.telefone ?? localStorage.getItem('kl-tel') ?? '')}"><span class="dica">Usado só para falar sobre este pedido.</span></label>
        <p class="dica">O preparo começa quando o pagamento é confirmado. A previsão aparece na próxima tela.</p>
        <div class="acoes coluna-acoes"><button class="primario largo" type="submit">Enviar pedido, ${dinheiro(carrinho.total())}</button><button class="largo" type="button" data-acao="voltar">Voltar ao cardápio</button></div></form>`;
      return;
    }
    vista.innerHTML = (podePedir() ? '' : `<div class="painel aviso-painel"><b>${info.aberto ? 'A retirada está pausada agora.' : 'O restaurante está fechado agora.'}</b><p class="sub">Você pode olhar o cardápio. Os pedidos começam quando a casa abrir.</p></div>`)
      + carrinho.cardapio() + '<p class="rodape-link"><a href="/reservar">Prefere comer aqui? Reserve uma mesa</a></p>';
  }
  async function enviar(form) {
    const b = form.querySelector('[type=submit]'); b.disabled = true;
    const nome = $('#nome').value.trim(), telefone = $('#telefone').value.trim();
    try {
      const r = await api('POST', '/api/retirada/pedidos', { nome, telefone, ...carrinho.corpo() });
      localStorage.setItem('kl-nome', nome); localStorage.setItem('kl-tel', telefone);
      carrinho.limpar();
      EnderecoDemo.href = '/retirada/' + r.codigo;
    } catch (e) { aviso(e.message, true); b.disabled = false; }
  }

  // ---------- Acompanhamento ----------
  async function acompanhar() {
    let r;
    try { r = await api('GET', '/api/retirada/' + encodeURIComponent(codigo)); } catch (e) { if (e.status) vista.innerHTML = `<div class="painel"><p>${esc(e.message)}</p><p style="margin-top:10px"><a href="/retirada">Fazer um pedido</a></p></div>`; return; }
    $('#titulo').textContent = r.etapa === 'pronto' ? `${r.nome}, pode vir buscar` : `Pedido de ${r.nome}`;
    $('#subtitulo').textContent = `Pedido ${r.numero}, ${dinheiro(r.total)}`;
    const idx = ETAPAS.findIndex(([k]) => k === r.etapa);
    let topo = '';
    if (r.etapa === 'aguardando_pagamento') {
      topo = r.pixPendente ? KL.cobranca(r.pixPendente, 'data-acao="cancelar-cobranca"')
        : `${KL.recusa(r.recusa)}<div class="opcoes-pag"><button class="primario" data-acao="pagar" data-meio="pix">Pagar ${dinheiro(r.saldo)} com Pix<small>Pagamento de teste: nada é cobrado.</small></button>
          <button data-acao="pagar" data-meio="cartao">Pagar ${dinheiro(r.saldo)} com cartão<small>Crédito ou débito, em teste.</small></button></div><p class="dica" style="margin-top:8px">Também dá para pagar no balcão. O preparo começa depois do pagamento.</p>`;
    } else if (r.etapa === 'retirado') topo = `<p class="sub">Retirado às ${hora(r.retirado_em)}. Bom apetite!</p>`;
    else if (r.previsao_em && r.etapa !== 'cancelado') {
      topo = `<p class="sub">${r.etapa === 'pronto' ? 'Pronto desde' : 'Previsão para ficar pronto'}</p><div class="previsao">${hora(r.previsao_em)}</div>
        ${r.etapa !== 'pronto' && r.filaNaFrente ? `<p class="sub">${r.filaNaFrente} ${r.filaNaFrente === 1 ? 'pedido' : 'pedidos'} na frente na cozinha.</p>` : ''}`;
    }
    vista.innerHTML = `<div class="painel"><p class="sub">Código para retirar</p><div class="codigo-grande">${esc(r.codigo)}</div><p class="dica">Mostre este código no balcão. A tela se atualiza sozinha.</p>
      ${topo}${r.etapa === 'cancelado' ? '<p class="selo neutro">Pedido cancelado</p>' : `<ol class="passos">${ETAPAS.map(([, t], i) => `<li class="${i < idx ? 'feito' : i === idx ? 'atual' : ''}">${t}</li>`).join('')}</ol>`}</div>
      <div class="comanda"><h2>Itens</h2>${r.itens.map((i) => `<div class="linha-comanda"><div><b>${i.qtd}× ${esc(i.nome)}</b>${i.observacao ? `<span class="obs-item">${esc(i.observacao)}</span>` : ''}</div><span class="num">${dinheiro(i.preco * i.qtd)}</span></div>`).join('')}
        <div class="linha-comanda total"><b>Total</b><b class="num">${dinheiro(r.total)}</b></div></div>
      <div class="painel"><h3>Atualizações</h3><div class="historico">${r.historico.slice().reverse().map((h) => `<div><b>${esc(h.titulo)}</b> <span class="sub">${hora(h.quando)}</span>${h.previsao_em && h.etapa !== 'retirado' ? `<div class="sub">Previsão: ${hora(h.previsao_em)}</div>` : ''}${h.nota ? `<div>${esc(h.nota)}</div>` : ''}</div>`).join('')}</div></div>`;
  }

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.disabled) return;
    if ((info && carrinho.clique(b)) || await KL.cliqueCobranca(b, acompanhar)) return;
    const a = b.dataset.acao;
    if (a === 'revisar' || a === 'voltar') { revisando = a === 'revisar'; desenhar(); return window.scrollTo(0, 0); }
    if (a !== 'pagar' && a !== 'cancelar-cobranca') return;
    b.disabled = true;
    try {
      if (a === 'pagar') await api('POST', `/api/retirada/${encodeURIComponent(codigo)}/pix`, { meio: b.dataset.meio, idem: novoId() });
      else await api('POST', `/api/retirada/${encodeURIComponent(codigo)}/pix/cancelar`);
    } catch (e) { aviso(e.message, true); }
    acompanhar();
  });
  document.addEventListener('input', (ev) => { if (info) carrinho.digitou(ev.target); });
  document.addEventListener('submit', (ev) => { if (ev.target.id === 'form') { ev.preventDefault(); enviar(ev.target); } });

  KL.faixaAmbiente();
  KL.linkConta().then((u) => { if (u?.tipo === 'cliente') conta = u; });
  if (codigo) { acompanhar(); KL.aoVivo(acompanhar); } else { carregar(); KL.aoVivo(() => { if (!revisando) carregar(); }); }
})();
