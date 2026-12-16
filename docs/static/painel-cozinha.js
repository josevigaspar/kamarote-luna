'use strict';
// Cozinha: um cartão por pedido pago, em três colunas, sem valores.
(() => {
  if (KLP.papel !== 'cozinha') return;
  const { esc, api, hora } = KL;
  const P = KLP;
  P.abas.cozinha = [['fila', 'Fila de preparo']];
  const espera = (x) => Math.max(0, Math.floor((Date.now() - new Date(x)) / 60000));
  // O pedido fica na etapa do prato mais atrasado.
  function pedidos() {
    const m = new Map();
    for (const t of P.dados.tarefas) { const p = m.get(t.pedido_id) || { ...t, itens: [] }; p.itens.push(t); m.set(t.pedido_id, p); }
    return [...m.values()].map((p) => ({ ...p, etapa: p.itens.some((i) => i.status === 'na_fila') ? 'na_fila' : p.itens.some((i) => i.status === 'em_preparo') ? 'em_preparo' : 'pronto' }));
  }
  P.contas.fila = () => pedidos().filter((p) => p.etapa !== 'pronto').length;
  const COL = [['na_fila', 'Na fila', 'Nenhum pedido esperando.'], ['em_preparo', 'Em preparo', 'Nada no fogo agora.'], ['pronto', 'Prontos', 'Os pratos prontos ficam aqui por 30 minutos.']];
  const SIT = { na_fila: 'na fila', em_preparo: 'em preparo', pronto: 'pronto' };

  function ficha(p) {
    const min = espera(p.liberada_em), atraso = p.etapa !== 'pronto' && min >= 20, misto = p.itens.some((i) => i.status !== p.etapa);
    const acao = p.etapa === 'na_fila' ? ['em_preparo', 'Iniciar preparo'] : p.etapa === 'em_preparo' ? ['pronto', 'Pedido pronto'] : null;
    return `<article class="ficha ${p.etapa} ${atraso ? 'atrasado' : ''}"><div class="linha-topo"><h3>${esc(p.mesa)}</h3>${p.etapa === 'pronto' ? '<span class="selo ok">Pronto</span>' : `<b class="espera">${atraso ? 'Atrasado, ' : ''}${min} min</b>`}</div>
      <p class="sub">Pedido ${esc(p.numero)}, pago às ${hora(p.liberada_em)}${p.canal === 'retirada' && p.previsao_em ? `. Cliente busca às ${hora(p.previsao_em)}` : ''}</p>
      ${p.itens.map((i) => `<div class="prato"><b>${i.qtd}× ${esc(i.nome)}</b>${misto ? `<span class="sub">${SIT[i.status]}</span>` : ''}${i.item_obs ? `<span class="obs-item">${esc(i.item_obs)}</span>` : ''}
        ${p.etapa === 'em_preparo' && p.itens.length > 1 && i.status === 'em_preparo' ? `<button class="link" data-acao="tarefa" data-id="${i.id}" data-status="pronto">Só este pronto</button>` : ''}</div>`).join('')}
      ${p.observacao ? `<p class="obs-item">Pedido todo: ${esc(p.observacao)}</p>` : ''}
      ${acao ? `<button class="primario largo" data-acao="pedido" data-id="${p.pedido_id}" data-status="${acao[0]}">${acao[1]}</button>` : `<p class="sub">${p.canal === 'retirada' ? 'Aguardando retirada no balcão' : 'Aguardando o garçom levar'}</p>`}</article>`;
  }
  P.vistas.fila = () => {
    const lista = pedidos();
    return `<div class="kanban">${COL.map(([k, nome, vazio]) => { const l = lista.filter((p) => p.etapa === k); return `<section class="coluna" aria-label="${nome}"><h2>${nome} <span class="sub">${l.length}</span></h2>${l.length ? l.map(ficha).join('') : `<p class="vazio">${vazio}</p>`}</section>`; }).join('')}</div>`;
  };
  P.acoes.tarefa = (b) => { b.disabled = true; P.executar(() => api('POST', `/api/cozinha/tarefas/${b.dataset.id}`, { status: b.dataset.status })); };
  P.acoes.pedido = (b) => { b.disabled = true; P.executar(() => api('POST', `/api/cozinha/pedidos/${b.dataset.id}`, { status: b.dataset.status })); };
  P.iniciar();
  setInterval(() => { if (P.dados) P.desenhar(); }, 30000);
})();
