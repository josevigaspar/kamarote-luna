'use strict';
// Garçom: mapa do salão, comanda da mesa, chamados, entregas e reservas do dia.
(() => {
  if (KLP.papel !== 'garcom') return;
  const { dinheiro, esc, api, hora } = KL;
  const P = KLP;
  P.abas.garcom = [['mesas', 'Salão'], ['chamados', 'Chamados'], ['entregas', 'Entregas'], ['retirada', 'Retirada'], ['reservas', 'Reservas'], ['caixa', 'Minha gaveta']];
  P.alertas = (d) => [...d.chamados.filter((c) => c.status === 'aberto').map((c) => ({ aba: 'chamados', grave: true, texto: `${c.mesa} está chamando` })), ...(d.entregas.length ? [{ aba: 'entregas', texto: d.entregas.length === 1 ? '1 item para levar' : `${d.entregas.length} itens para levar` }] : [])];
  P.contas.reservas = (d) => d.reservas.filter((r) => r.status === 'confirmada').length;
  P.contas.chamados = (d) => d.chamados.filter((c) => c.status === 'aberto' || c.meu).length;
  P.contas.entregas = (d) => d.entregas.length;

  // ---------- Mapa ----------
  // Um estado por mesa, sempre escrito: o que pede ação primeiro vem na frente.
  function estadoMesa(m) {
    const ch = P.dados.chamados.filter((c) => c.mesa_id === m.id);
    const levar = P.dados.entregas.filter((e) => e.mesa_id === m.id).length;
    const chegando = (m.reservas || []).find((r) => r.status === 'confirmada');
    if (ch.some((c) => c.status === 'aberto')) return ['chama', 'Chamando'];
    if (levar) return ['levar', levar === 1 ? '1 item para levar' : `${levar} itens para levar`];
    if (m.faltaPagar) return ['pagar', `Falta ${dinheiro(m.faltaPagar)}`];
    if (ch.length) return ['chama', `${ch[0].meu ? 'Você' : ch[0].garcom} atende`];
    if (m.pedidos.some((p) => p.status === 'pago' && p.itens.some((i) => i.tarefa_status !== 'entregue'))) return ['ocupada', 'Na cozinha'];
    if (m.ocupacao) return ['ocupada', m.pedidos.some((p) => p.status === 'pago') ? 'Tudo entregue' : 'Sem pedidos'];
    if (chegando) return ['reserva', `Reserva ${chegando.inicio.slice(11, 16)}`];
    return ['livre', 'Livre'];
  }
  function mapa() {
    const mesas = P.dados.mesas;
    if (!mesas.length) return P.semTurno() + '<div class="painel"><p class="vazio">Nenhuma mesa ativa. A gestão cadastra em Mesas.</p></div>';
    const ambientes = [...new Set(mesas.map((m) => m.ambiente))];
    const livres = mesas.filter((m) => !m.ocupacao).length;
    return P.semTurno() + `<div class="legenda"><b>${livres} livres de ${mesas.length}</b><span class="selo erro">Chamando</span><span class="selo alerta">Falta pagar ou reserva</span><span class="selo ok">Item para levar</span><span class="selo neutro">Livre</span></div>` + ambientes.map((a) => `<section class="ambiente"><h2>${esc(a)}</h2><div class="mapa">${mesas.filter((m) => m.ambiente === a).map((m) => {
      const [cor, texto] = estadoMesa(m), n = P.itensNoRascunho(m.id);
      return `<button class="mesa ${cor}" data-acao="abrir-mesa" data-id="${m.id}"><b>${esc(m.nome.replace('Mesa ', ''))}</b><span>${esc(texto)}</span><small>${m.ocupacao ? 'desde ' + hora(m.aberta_em) : m.lugares + ' lugares'}${n ? `, ${n} a enviar` : ''}</small></button>`;
    }).join('')}</div></section>`).join('');
  }

  // ---------- Mesa aberta ----------
  function telaMesa(m) {
    const rodadas = m.pedidos, ativas = rodadas.filter((p) => p.status !== 'cancelado');
    const total = ativas.reduce((a, p) => a + p.total, 0), pago = ativas.reduce((a, p) => a + p.pago, 0);
    const chamados = P.dados.chamados.filter((c) => c.mesa_id === m.id);
    return `${P.semTurno()}<button class="link voltar" data-acao="abrir-mesa" data-id="">Voltar ao salão</button>
      <div class="pdv ${P.estado.verComanda ? 'so-comanda' : ''}">${P.catalogo(m.id)}
      <section class="comanda" data-rolagem="comanda"><div class="linha-topo"><h2>${esc(m.nome)}</h2><span class="sub">${m.lugares} lugares${m.ocupacao ? `, desde ${hora(m.aberta_em)}` : ''}</span></div>
        ${P.linhaReservaMesa(m)}${chamados.map(linhaChamado).join('')}
        ${P.blocoRascunho(m.id, 'A enviar')}
        ${rodadas.map((p, i) => P.blocoPedido(p, `Rodada ${i + 1}`)).reverse().join('')}
        ${ativas.length ? `<div class="linha-comanda total"><b>Total da mesa</b><b class="num">${dinheiro(total)}</b></div><div class="linha-comanda"><span>Recebido</span><span class="num">${dinheiro(pago)}</span></div><div class="linha-comanda"><b>Falta receber</b><b class="num">${dinheiro(m.faltaPagar)}</b></div>` : ''}
        ${m.ocupacao ? `<button class="largo" data-acao="liberar" data-id="${m.id}" ${m.pendencias.length ? 'disabled' : ''}>Mesa limpa, liberar</button>${m.pendencias.length ? `<p class="dica">Para liberar: ${esc(m.pendencias.join(' '))}</p>` : ''}` : ''}
      </section></div>${P.barraComanda(m.id, m.faltaPagar ? `: falta ${dinheiro(m.faltaPagar)}` : '')}`;
  }
  P.vistas.mesas = () => {
    const m = P.estado.mesa && P.dados.mesas.find((x) => x.id === P.estado.mesa);
    return m ? telaMesa(m) : mapa();
  };

  // ---------- Chamados ----------
  function linhaChamado(c) {
    const titulo = c.tipo === 'pagamento' ? `Receber ${dinheiro(c.pedido.saldo)} em dinheiro` : 'Pediu ajuda';
    const nota = c.nota && c.pedido ? `<p>Vai pagar com <b>${dinheiro(c.nota)}</b>. Leve <b>${dinheiro(Math.max(0, c.nota - c.pedido.saldo))}</b> de troco.</p>` : '';
    const botoes = c.status === 'aberto' ? `<button class="primario" data-acao="assumir" data-id="${c.id}">Assumir</button>`
      : c.meu ? `${c.tipo === 'pagamento' ? `<button class="primario" data-acao="receber" data-pedido="${c.pedido.id}" data-nota="${c.nota || ''}">Registrar dinheiro</button>` : `<button class="primario" data-acao="concluir" data-id="${c.id}">Atendido</button>`}${P.dados.colegas.length ? `<button class="link" data-acao="transferir" data-id="${c.id}">Transferir</button>` : ''}`
        : `<span class="sub">Com ${esc(c.garcom)}</span>`;
    return `<article class="chamado ${c.status === 'aberto' ? 'aberto' : ''}"><div><b>${esc(c.mesa)}. ${titulo}</b><p class="sub">${hora(c.criado_em)}${c.status === 'aberto' ? ', ninguém assumiu' : ', com ' + esc(c.meu ? 'você' : c.garcom)}</p>${nota}</div><div class="acoes">${botoes}</div></article>`;
  }
  P.vistas.chamados = () => P.semTurno() + `<div class="painel">${P.dados.chamados.length ? P.dados.chamados.map(linhaChamado).join('') : '<p class="vazio">Nenhuma mesa chamando agora.</p>'}</div>`;

  P.vistas.entregas = () => {
    const porMesa = new Map();
    for (const t of P.dados.entregas) porMesa.set(t.mesa, [...(porMesa.get(t.mesa) || []), t]);
    if (!porMesa.size) return '<div class="painel"><p class="vazio">Nada para levar às mesas agora.</p></div>';
    return `<div class="grade">${[...porMesa].map(([mesa, lista]) => `<section class="painel"><h2>${esc(mesa)}</h2>${lista.map((t) => `<div class="linha-comanda"><div><b>${t.qtd}× ${esc(t.nome)}</b>${t.item_obs ? `<span class="obs-item">${esc(t.item_obs)}</span>` : ''}<span class="sub">${t.destino === 'salao' ? 'Pegar na geladeira' : 'Pronto na cozinha'}, desde ${hora(t.liberada_em)}</span></div><button class="primario" data-acao="entregar" data-id="${t.id}">Entregue</button></div>`).join('')}</section>`).join('')}</div>`;
  };

  P.vistas.reservas = () => `<div class="painel"><p class="dica">Ao marcar a chegada, as mesas da reserva ficam ocupadas.</p>
      ${P.dados.reservas.length ? P.dados.reservas.map((x) => P.cartaoReserva(x)).join('') : '<p class="vazio">Nenhuma reserva para hoje.</p>'}</div>`;

  const abrir = P.acoes;
  Object.assign(abrir, {
    'abrir-mesa': (b) => { P.estado = b.dataset.id ? { mesa: Number(b.dataset.id), verComanda: !!P.dados.mesas.find((m) => m.id === Number(b.dataset.id))?.ocupacao } : {}; P.desenhar(); window.scrollTo(0, 0); },
    'assumir': (b) => P.executar(() => api('POST', `/api/garcom/chamados/${b.dataset.id}/assumir`), 'Chamado assumido.'),
    'concluir': (b) => P.executar(() => api('POST', `/api/garcom/chamados/${b.dataset.id}/concluir`), 'Chamado encerrado.'),
    'transferir': (b) => P.formulario({ titulo: 'Transferir chamado', campos: [{ id: 'para', rotulo: 'Para quem?', tipo: 'select', opcoes: P.dados.colegas.map((c) => [c.id, c.nome]) }], botao: 'Transferir' },
      async (v) => { await api('POST', `/api/garcom/chamados/${b.dataset.id}/transferir`, { para: Number(v.para) }); KL.aviso('Chamado transferido.'); }),
    'entregar': (b) => { b.disabled = true; P.executar(() => api('POST', `/api/garcom/tarefas/${b.dataset.id}`, { status: 'entregue' }), 'Entrega registrada.'); },
    'liberar': (b) => { if (P.confirmar('A mesa está limpa e o grupo saiu? O próximo grupo começa uma nova ocupação.')) P.executar(async () => { const r = await api('POST', `/api/garcom/mesas/${b.dataset.id}/liberar`); P.estado = {}; return r; }, 'Mesa liberada.'); },
  });
  P.iniciar();
})();
