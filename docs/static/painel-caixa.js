'use strict';
// Caixa: pedidos em aberto de mesas e retiradas, gaveta própria e conferência quando a gestão autoriza.
(() => {
  if (KLP.papel !== 'caixa') return;
  const { dinheiro, esc, api, hora } = KL;
  const P = KLP;
  P.abas.caixa = [['receber', 'Contas abertas'], ['venda', 'Venda no balcão'], ['retirada', 'Retirada'], ['caixa', 'Minha gaveta'], ['conferir', 'Conferência']];
  P.contas.receber = (d) => d.abertos.length;
  P.alertas = (d) => { const n = P.contas.conferir(d); return n && d.podeConferir ? [{ aba: 'conferir', texto: n === 1 ? '1 gaveta para conferir' : `${n} gavetas para conferir` }] : []; };
  P.contas.conferir = (d) => d.caixas.filter((c) => c.situacao === 'a_conferir').length;

  // Contas em aberto à esquerda; a escolhida fica à direita, com o valor a cobrar e as formas de pagamento.
  P.vistas.receber = () => {
    const { abertos, recebidos } = P.dados;
    const total = abertos.reduce((a, p) => a + p.saldo, 0), entrou = recebidos.reduce((a, r) => a + r.valor, 0);
    const p = abertos.find((x) => x.id === P.estado.pedido) || abertos[0];
    const min = (x) => Math.max(0, Math.floor((Date.now() - new Date(x)) / 60000));
    return P.semTurno() + `<div class="caixa"><div>
      <div class="metricas"><div class="metrica"><span>Falta receber</span><b>${dinheiro(total)}</b></div><div class="metrica"><span>Contas abertas</span><b>${abertos.length}</b></div><div class="metrica"><span>Recebido por você</span><b>${dinheiro(entrou)}</b></div></div>
      <section class="painel"><h2>Contas abertas</h2>${abertos.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Local</th><th>Pedido</th><th>Itens</th><th class="dir">Espera</th><th class="dir">Total</th><th class="dir">Falta</th></tr></thead><tbody>
        ${abertos.map((x) => `<tr data-acao="escolher-conta" data-id="${x.id}" class="${x.id === p.id ? 'escolhida' : ''}"><td><button class="link" data-acao="escolher-conta" data-id="${x.id}">${esc(x.mesa)}</button>${x.nome ? `<div class="sub">${esc(x.nome)}</div>` : ''}</td><td class="num">${esc(x.numero)}</td><td>${x.itens.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ')}</td><td class="num dir">${min(x.criado_em)} min</td><td class="num dir">${dinheiro(x.total)}</td><td class="num dir"><b>${dinheiro(x.saldo)}</b></td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nenhuma conta aberta. Para vender direto, use Venda no balcão.</p>'}</section>
      <section class="painel"><h2>Recebidos por você neste turno</h2>${recebidos.length ? `<div class="rolagem"><table class="tabela"><thead><tr><th>Hora</th><th>Local</th><th>Forma</th><th class="dir">Troco</th><th class="dir">Valor</th></tr></thead><tbody>${recebidos.map((r) => `<tr><td class="num">${hora(r.criado_em)}</td><td>${esc(r.mesa)}</td><td>${P.meioNome(r.meio)}</td><td class="num dir">${r.troco ? dinheiro(r.troco) : ''}</td><td class="num dir">${dinheiro(r.valor)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="vazio">Nada neste turno ainda.</p>'}</section></div>
      <section class="comanda conta-aberta" id="contaAberta" data-rolagem="comanda">${p ? `<div class="visor"><span><b>${esc(p.mesa)}</b>${p.nome ? esc(p.nome) : 'Pedido ' + esc(p.numero)}</span><span class="valor">${dinheiro(p.saldo)}</span></div>${P.blocoPedido(p, 'Itens da conta', true)}` : '<div class="visor"><span>Nenhuma conta escolhida</span><span class="valor">R$ 0,00</span></div><p class="vazio">As contas de mesas e retiradas aparecem aqui para pagamento.</p>'}</section></div>`;
  };
  P.vistas.venda = () => P.telaBalcao(false);
  P.acoes['escolher-conta'] = (b) => { P.estado.pedido = Number(b.dataset.id); P.desenhar(); if (innerWidth < 900) document.querySelector('#contaAberta').scrollIntoView(); };
  P.vistas.conferir = () => {
    if (!P.dados.podeConferir) return '<div class="painel"><p class="vazio">A conferência das gavetas é feita pela gestão. Para liberar ao caixa, a gestão marca a opção em Configurações, Caixa.</p></div>';
    const c = P.dados.caixas;
    return `<div class="painel"><p class="dica">A sua gaveta é conferida pela gestão.</p>${c.length ? c.map((x) => `<div class="linha"><span><b>${esc(x.nome)}</b><br><span class="sub">Esperado ${dinheiro(x.esperado)}${x.contado == null ? '' : `, contado ${dinheiro(x.contado)}`}${x.diferenca ? `, <b class="neg">${dinheiro(Math.abs(x.diferenca))} ${x.diferenca < 0 ? 'a menos' : 'a mais'}</b>` : ''}</span></span>
      ${x.situacao === 'a_contar' ? '<span class="selo alerta">Falta contar</span>' : x.situacao === 'conferido' ? `<span class="selo ok">Conferido por ${esc(x.conferido_por)}</span>` : `<button class="primario" data-acao="conferir" data-id="${x.garcom_id}">Conferir</button>`}</div>`).join('') : '<p class="vazio">Nenhuma gaveta neste turno.</p>'}</div>`;
  };
  P.acoes.conferir = (b) => {
    const c = P.dados.caixas.find((x) => x.garcom_id === Number(b.dataset.id));
    P.formulario({ titulo: `Conferir gaveta de ${c.nome}`, subtitulo: `Esperado <b>${dinheiro(c.esperado)}</b>, contado <b>${dinheiro(c.contado)}</b>.`,
      campos: [{ id: 'justificativa', rotulo: c.diferenca ? 'Justificativa da diferença (obrigatória)' : 'Observação (opcional)', tipo: 'textarea' }], botao: 'Confirmar conferência' },
    (v) => api('POST', '/api/caixa/conferir', { garcomId: c.garcom_id, justificativa: v.justificativa }));
  };
  P.iniciar();
})();
