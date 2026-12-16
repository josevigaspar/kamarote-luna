'use strict';
// Partes comuns a garçom e gestão: fila de retirada e mudança de situação das reservas.
(() => {
  if (!['garcom', 'gestor', 'caixa'].includes(KLP.papel)) return;
  const { dinheiro, esc, api, hora } = KL;
  const P = KLP;
  const base = '/api/' + P.papel;
  const SELO = { aguardando_pagamento: 'alerta', recebido: 'pendente', em_preparo: 'pendente', pronto: 'ok', retirado: 'neutro', cancelado: 'neutro' };
  const SIT_RESERVA = { confirmada: ['Confirmada', 'pendente'], chegou: ['Na mesa', 'ok'], concluida: ['Concluída', 'neutro'], cancelada: ['Cancelada', 'neutro'], nao_compareceu: ['Não compareceu', 'erro'] };
  P.contas.retirada = (d) => d.retiradas.filter((r) => ['aguardando_pagamento', 'pronto'].includes(r.etapa)).length;

  const situacaoItem = (i, r) => r.etapa === 'aguardando_pagamento' ? 'aguarda pagamento' : i.tarefa_status === 'entregue' ? 'entregue' : i.destino === 'salao' ? 'separar no balcão' : { na_fila: 'na fila da cozinha', em_preparo: 'em preparo', pronto: 'pronto' }[i.tarefa_status] || '';

  function cartaoRetirada(r) {
    const recebe = P.papel !== 'gestor', podeReceber = recebe && r.etapa === 'aguardando_pagamento' && P.dados.turno;
    return `<article class="cartao ${r.etapa === 'pronto' ? 'destaque' : ''} ${['retirado', 'cancelado'].includes(r.etapa) ? 'inativa' : ''}">
      <div class="linha" style="padding-top:0;border:0"><h3>${esc(r.nome)}, <span class="num">${esc(r.codigo)}</span></h3><span class="selo ${SELO[r.etapa]}">${esc(r.etapaNome)}</span></div>
      <p class="ey">Pedido ${esc(r.numero)}, ${hora(r.criado_em)}, ${r.origem === 'cliente' ? 'pelo celular' : 'no balcão por ' + esc(r.garcom || '')}${r.telefone ? ', tel. ' + esc(r.telefone) : ''}</p>
      ${r.previsao_em && !['retirado', 'cancelado'].includes(r.etapa) ? `<p style="margin:6px 0"><b>${r.etapa === 'pronto' ? 'Pronto desde' : 'Previsão'} ${hora(r.previsao_em)}</b></p>` : ''}
      ${r.itens.map((i) => `<div class="sub">${i.qtd}× ${esc(i.nome)} — ${situacaoItem(i, r)}</div>`).join('')}
      ${r.observacao ? `<div class="sub">Obs.: ${esc(r.observacao)}</div>` : ''}
      <div class="sub" style="margin-top:4px">${r.status === 'aguardando_pagamento' ? `Falta pagar <b>${dinheiro(r.saldo)}</b> de ${dinheiro(r.total)}` : `Total ${dinheiro(r.total)}`}${r.recebimentos.length ? ', ' + r.recebimentos.map((x) => `${{ pix: 'Pix (teste)', dinheiro: 'Dinheiro', cartao: 'Cartão (teste)' }[x.meio]} ${dinheiro(x.valor)}`).join(' + ') : ''}</div>
      ${r.pixPendente ? `<div class="pix-pendente">Pix de ${dinheiro(r.pixPendente.valor)} aguardando o banco${recebe ? ` <button class="link" data-acao="ver-pix" data-pedido="${r.id}">ver código</button>` : ''}</div>` : ''}
      ${r.retirado_em ? `<p class="sub">Entregue às ${hora(r.retirado_em)} por ${esc(r.retirado_por)}.</p>` : ''}
      <div class="acoes" style="margin-top:10px">
        ${podeReceber ? `<button class="primario" data-acao="receber" data-pedido="${r.id}">Dinheiro</button><button data-acao="pix" data-pedido="${r.id}">Pix (teste)</button><button data-acao="cartao" data-pedido="${r.id}">Cartão (teste)</button>` : ''}
        ${r.etapa === 'pronto' ? `<button class="primario" data-acao="entregar-retirada" data-id="${r.id}">Entregar ao cliente</button>` : ''}
        ${['recebido', 'em_preparo', 'pronto'].includes(r.etapa) ? `<button data-acao="previsao-retirada" data-id="${r.id}">Ajustar previsão</button>` : ''}
        ${recebe && r.status === 'aguardando_pagamento' && !r.pago ? `<button class="link perigo" data-acao="cancelar-pedido" data-pedido="${r.id}">Cancelar</button>` : ''}
      </div>
      ${r.historico.length > 1 ? `<details style="margin-top:8px"><summary class="sub">Histórico que o cliente vê</summary><div class="historico">${r.historico.map((h) => `<div><b>${esc(h.titulo)}</b> <span class="sub">${hora(h.quando)}${h.previsao_em && h.etapa !== 'retirado' ? ', previsão ' + hora(h.previsao_em) : ''}</span>${h.nota ? `<div class="sub">${esc(h.nota)}</div>` : ''}</div>`).join('')}</div></details>` : ''}
    </article>`;
  }

  P.vistas.retirada = () => {
    if (P.estado.balcao) return P.telaBalcao();
    const lista = P.dados.retiradas;
    const ativas = lista.filter((r) => !['retirado', 'cancelado'].includes(r.etapa));
    const fim = lista.filter((r) => ['retirado', 'cancelado'].includes(r.etapa));
    return `<div class="linha" style="border:0;padding-top:0"><p class="dica">Pedidos para retirar no balcão. O cliente acompanha a previsão pelo link <b>/retirada</b>. Entregue só depois de conferir o código no celular dele.</p>
      ${P.papel !== 'gestor' ? `<button class="primario" data-acao="nova-retirada" ${P.dados.turno ? '' : 'disabled'}>Pedido no balcão</button>` : ''}</div>
      ${ativas.length ? `<div class="grade">${ativas.map(cartaoRetirada).join('')}</div>` : '<div class="painel"><p class="vazio">Nenhuma retirada em andamento.</p></div>'}
      ${fim.length ? `<h3 style="margin:18px 0 8px">Últimas 3 horas</h3><div class="grade">${fim.map(cartaoRetirada).join('')}</div>` : ''}`;
  };

  P.linhaReservaMesa = (m) => (m.reservas || []).filter((r) => r.status === 'confirmada').map((r) => `<div class="reserva-mesa ${r.atrasada ? 'atrasada' : ''}">Reserva ${r.inicio.slice(11, 16)}, ${esc(r.nome)} (${r.pessoas}p)${r.unidaCom.length ? ', unir com ' + esc(r.unidaCom.join(', ')) : ''}${r.atrasada ? ', atrasada' : ''}
    <span class="acoes" style="display:inline-flex;margin-left:6px"><button class="link" data-acao="reserva-status" data-id="${r.id}" data-status="chegou">Chegou</button></span></div>`).join('');

  P.cartaoReserva = (r, extra = '') => {
    const [sit, cor] = SIT_RESERVA[r.status];
    return `<div class="linha"><span><b>${r.inicio.slice(11, 16)}, ${esc(r.nome)}</b>, ${r.pessoas} pessoa(s), ${r.mesas.map((m) => esc(m.nome)).join(' + ')}${r.unidas ? ' <span class="selo pendente">unidas</span>' : ''}
      <br><span class="sub">Código ${esc(r.codigo)}${r.telefone ? ', tel. ' + esc(r.telefone) : ''}${r.observacao ? ', ' + esc(r.observacao) : ''}${r.atrasada ? ', <b class="neg">passou da tolerância</b>' : ''}${r.atualizado_por ? ', por ' + esc(r.atualizado_por) : ''}</span></span>
      <span class="acoes"><span class="selo ${cor}">${sit}</span>${r.status === 'confirmada' ? `<button data-acao="reserva-status" data-id="${r.id}" data-status="chegou">Chegou</button>
        <button class="link" data-acao="reserva-status" data-id="${r.id}" data-status="nao_compareceu">Não veio</button>` : ''}${extra}</span></div>`;
  };

  Object.assign(P.acoes, {
    'reserva-status': (b) => {
      const textos = { chegou: 'Confirmar a chegada? As mesas da reserva ficam ocupadas.', nao_compareceu: 'Registrar que o grupo não compareceu?', cancelada: 'Cancelar esta reserva?' };
      if (!P.confirmar(textos[b.dataset.status])) return;
      document.querySelector('#dlg').close();
      P.estado.reservas = null;
      P.executar(() => api('POST', `${base}/reservas/${b.dataset.id}/${b.dataset.status}`), 'Reserva atualizada.');
    },
    'entregar-retirada': (b) => {
      const r = P.dados.retiradas.find((x) => x.id === Number(b.dataset.id));
      P.formulario({ titulo: `Entregar a ${r.nome}`, subtitulo: `Peça o código mostrado no celular do cliente. ${r.itens.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ')}.`,
        campos: [{ id: 'codigo', rotulo: 'Código informado pelo cliente', obrigatorio: true, max: 10 }], botao: 'Confirmar entrega' },
      async (v) => { await api('POST', `${base}/retirada/${r.id}/entregar`, v); KL.aviso('Retirada registrada.'); });
    },
    'previsao-retirada': (b) => {
      const r = P.dados.retiradas.find((x) => x.id === Number(b.dataset.id));
      P.formulario({ titulo: `Previsão de ${r.nome}`, subtitulo: `Atual: ${hora(r.previsao_em)}. O cliente vê a nova previsão e o motivo.`, campos: [
        { id: 'minutos', rotulo: 'Fica pronto em quantos minutos?', tipo: 'number', valor: 10, obrigatorio: true },
        { id: 'nota', rotulo: 'Motivo (aparece para o cliente)', obrigatorio: true, max: 160, dica: 'Ex.: cozinha cheia, mais 10 minutos' }], botao: 'Atualizar previsão' },
      async (v) => { await api('POST', `${base}/retirada/${r.id}/previsao`, { minutos: Number(v.minutos), nota: v.nota }); KL.aviso('Previsão atualizada.'); });
    },
  });
})();
