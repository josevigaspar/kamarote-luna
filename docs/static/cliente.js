'use strict';
// Cliente na mesa: cardápio, pedido, pagamento e acompanhamento pelo QR.
(() => {
  const { dinheiro, esc, api, aviso, id: novoId, centavos, paraCampo } = KL;
  const token = EnderecoDemo.pathname.split('/').pop();
  const base = '/api/mesa/' + encodeURIComponent(token);
  const $ = (s) => document.querySelector(s);
  const vista = $('#vista'), dlg = $('#dlg');
  let estado = null, aba = 'cardapio', revisando = false;
  const carrinho = KL.carrinho({ chave: 'kl-carrinho-' + token, cardapio: () => estado.cardapio, podePedir: () => estado.turnoAberto, aoMudar: () => { if (carrinho.vazio()) revisando = false; desenhar(); } });

  async function carregar() {
    try { estado = await api('GET', base); carrinho.conferir(); if (carrinho.vazio()) revisando = false; desenhar(); } catch (e) {
      if (!e.status) return; // sem rede: mantém a última tela e a faixa de conexão avisa
      $('#mesaNome').textContent = 'Mesa não encontrada';
      vista.innerHTML = `<div class="painel"><p>${esc(e.message)}</p></div>`;
    }
  }

  function desenhar() {
    // Não redesenha por cima de quem está digitando uma observação.
    if (revisando && vista.contains(document.activeElement) && document.activeElement.matches('[data-obs]') && vista.querySelector('.item-revisao')) return;
    const aberto = estado.pedidos.filter((p) => p.status === 'aguardando_pagamento');
    $('#mesaNome').textContent = estado.mesa.nome;
    document.title = estado.mesa.nome + ' · Kamarote Luna';
    $('#faltaPagar').textContent = dinheiro(estado.faltaPagar);
    $('.cliente-topo .estado').classList.toggle('zerado', !estado.faltaPagar);
    $('#proximoPasso').textContent = estado.proximoPasso;
    $('#pagarAgora').hidden = !(aberto.length && aba === 'cardapio');
    const n = estado.pedidos.filter((p) => p.status !== 'cancelado').length;
    $('#contaPedidos').textContent = n ? `(${n})` : '';
    document.querySelectorAll('[data-aba]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aba === aba)));
    $('[data-acao=ajuda]').textContent = estado.ajuda ? (estado.ajuda.garcom ? `${estado.ajuda.garcom} está vindo` : 'Garçom chamado') : 'Pedir ajuda';
    vista.innerHTML = aba === 'pedidos' ? pedidos() : revisando ? revisao() : (estado.turnoAberto ? '' : '<div class="painel aviso-painel"><b>O restaurante ainda não abriu.</b><p class="sub">Você pode olhar o cardápio. Os pedidos começam quando a equipe abrir o turno.</p></div>') + carrinho.cardapio();
    $('#barra').hidden = !(aba === 'cardapio' && !revisando && carrinho.qtd() > 0);
    $('#botaoCarrinho').textContent = carrinho.rotulo();
  }
  const revisao = () => `${carrinho.revisao()}<p class="dica">O preparo começa quando o pedido estiver pago. Dá para combinar Pix, cartão e dinheiro.</p>
    <div class="acoes coluna-acoes"><button class="primario largo" data-acao="enviar">Enviar pedido, ${dinheiro(carrinho.total())}</button><button class="largo" data-acao="voltar">Voltar ao cardápio</button></div>`;
  const pedidos = () => estado.pedidos.slice().reverse().map(cartao).join('') || '<div class="painel"><p>Você ainda não fez pedidos nesta visita.</p><button class="primario" data-aba="cardapio" style="margin-top:12px">Ver cardápio</button></div>';

  const NOME = { pix: 'Pix (teste)', cartao: 'Cartão (teste)', dinheiro: 'Dinheiro' };
  function cartao(p) {
    const entregue = p.itens.every((i) => i.entregue);
    const selo = p.status === 'pago' ? `<span class="selo ok">${entregue ? 'Entregue' : 'Pago'}</span>` : p.status === 'cancelado' ? '<span class="selo neutro">Cancelado</span>' : '<span class="selo alerta">Aguardando pagamento</span>';
    let pagar = '';
    if (p.status === 'aguardando_pagamento') {
      if (p.pix) pagar = KL.cobranca(p.pix, `data-acao="cancelar-cobranca" data-id="${p.id}"`);
      else if (p.chamado) pagar = `<div class="cobranca"><b>${p.chamado.garcom ? esc(p.chamado.garcom) + ' está vindo' : 'Garçom chamado'}</b><p class="sub">Para receber ${dinheiro(p.saldo)} em dinheiro${p.chamado.nota ? `. Você entrega ${dinheiro(p.chamado.nota)} e recebe ${dinheiro(Math.max(0, p.chamado.nota - p.saldo))} de troco` : ''}.</p>
        <div class="opcoes-pag"><button data-acao="pagar" data-meio="pix" data-id="${p.id}">Prefiro pagar com Pix</button><button data-acao="pagar" data-meio="cartao" data-id="${p.id}">Prefiro pagar com cartão</button></div></div>`;
      else pagar = `${KL.recusa(p.recusa)}<div class="opcoes-pag"><button class="primario" data-acao="pagar" data-meio="pix" data-id="${p.id}">Pagar com Pix<small>O valor todo ou uma parte.</small></button>
        <button data-acao="pagar" data-meio="cartao" data-id="${p.id}">Pagar com cartão<small>Crédito ou débito, sem sair da mesa.</small></button>
        <button data-acao="dinheiro" data-id="${p.id}">Pagar em dinheiro<small>O garçom vem até você e já traz o troco.</small></button></div>`;
    }
    return `<article class="comanda"><div class="linha-topo"><h2>${p.status === 'aguardando_pagamento' ? `Falta pagar ${dinheiro(p.saldo)}` : `Pedido de ${dinheiro(p.total)}`}</h2>${selo}</div>
      <p class="dica">Pedido ${esc(p.numero)}, ${KL.hora(p.criado_em)}</p><p class="proximo-pedido">${esc(p.proximo)}</p>
      ${p.itens.map((i) => `<div class="linha-comanda"><div><b>${i.qtd}× ${esc(i.nome)}</b>${i.observacao ? `<span class="obs-item">${esc(i.observacao)}</span>` : ''}<span class="sub">${esc(i.situacao)}</span></div><span class="num">${dinheiro(i.preco * i.qtd)}</span></div>`).join('')}
      ${p.observacao ? `<p class="obs-item">Recado: ${esc(p.observacao)}</p>` : ''}
      ${p.recebimentos.map((r) => `<div class="linha-comanda pagamento"><span>${NOME[r.meio]}${r.troco ? `, troco ${dinheiro(r.troco)}` : ''}</span><span class="num">−${dinheiro(r.valor)}</span></div>`).join('')}
      <div class="linha-comanda total"><b>${p.status === 'aguardando_pagamento' ? 'Falta pagar' : 'Total'}</b><b class="num">${dinheiro(p.status === 'aguardando_pagamento' ? p.saldo : p.total)}</b></div>${pagar}</article>`;
  }

  function dialogo(html, botao, confirmar) {
    dlg.innerHTML = `<form method="dialog">${html}<div class="acoes" style="margin-top:14px"><button class="primario" value="ok">${botao}</button><button value="cancelar" formnovalidate>Voltar</button></div></form>`;
    dlg.querySelector('form').onsubmit = async (ev) => {
      if (ev.submitter?.value === 'cancelar') return;
      ev.preventDefault();
      const b = ev.submitter || dlg.querySelector('.primario');
      b.disabled = true;
      try { if ((await confirmar()) !== false) { dlg.close(); await carregar(); } } catch (e) { aviso(e.message, true); } finally { b.disabled = false; }
    };
    dlg.showModal();
  }
  const acoes = {
    revisar: () => { revisando = true; desenhar(); window.scrollTo(0, 0); },
    voltar: () => { revisando = false; desenhar(); },
    'ir-pagar': () => { aba = 'pedidos'; desenhar(); window.scrollTo(0, 0); },
    async enviar(b) {
      b.disabled = true;
      try {
        await api('POST', base + '/pedidos', carrinho.corpo());
        carrinho.limpar(); revisando = false; aba = 'pedidos';
        aviso('Pedido enviado. Escolha como pagar.');
        await carregar(); window.scrollTo(0, 0);
      } catch (e) { aviso(e.message, true); b.disabled = false; if (e.status) await carregar(); }
    },
    pagar(b, p) {
      const pix = b.dataset.meio === 'pix', idem = novoId();
      dialogo(`<h2>Pagar com ${pix ? 'Pix' : 'cartão'}</h2><p class="sub" style="margin:6px 0">Falta pagar ${dinheiro(p.saldo)} no pedido ${esc(p.numero)}.</p>
        <label>Quanto você vai pagar agora (R$)<input id="valor" inputmode="decimal" value="${paraCampo(p.saldo)}" required></label><p class="dica">Para dividir a conta, troque o valor. O restante continua em aberto.</p>`, 'Continuar', async () => {
        const valor = centavos(dlg.querySelector('#valor').value);
        if (!(valor > 0)) { aviso('Informe um valor válido.', true); return false; }
        await api('POST', `${base}/pedidos/${p.id}/pix`, { valor, meio: b.dataset.meio, idem });
      });
    },
    dinheiro: (b, p) => dialogo(`<h2>Pagar em dinheiro</h2><p class="sub" style="margin:6px 0">O garçom vem até a mesa receber ${dinheiro(p.saldo)}.</p><label>Vai pagar com quanto? (opcional)<input id="nota" inputmode="decimal" placeholder="Ex.: 50,00"></label><p class="dica">Assim o garçom já traz o troco.</p>`, 'Chamar garçom', async () => {
      const txt = dlg.querySelector('#nota').value.trim(), nota = txt ? centavos(txt) : null;
      if (txt && !(nota > 0)) { aviso('Valor inválido.', true); return false; }
      await api('POST', base + '/chamados', { tipo: 'pagamento', pedidoId: p.id, nota });
    }),
    async 'cancelar-cobranca'(b, p) { try { await api('POST', `${base}/pedidos/${p.id}/pix/cancelar`); } catch (e) { aviso(e.message, true); } await carregar(); },
    async ajuda() {
      if (estado.ajuda) return aviso('O garçom já foi chamado.');
      try { await api('POST', base + '/chamados', { tipo: 'ajuda' }); aviso('Garçom chamado. Aguarde na mesa.'); } catch (e) { aviso(e.message, true); }
      await carregar();
    },
  };
  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button');
    if (!b || b.disabled || dlg.contains(b) || !estado) return;
    if (b.dataset.aba) { aba = b.dataset.aba; revisando = false; return desenhar(); }
    if (carrinho.clique(b) || await KL.cliqueCobranca(b, carregar)) return;
    acoes[b.dataset.acao]?.(b, estado.pedidos.find((x) => x.id === Number(b.dataset.id)));
  });
  document.addEventListener('input', (ev) => carrinho.digitou(ev.target));
  KL.faixaAmbiente(); KL.linkConta();
  carregar();
  KL.aoVivo(carregar);
})();
