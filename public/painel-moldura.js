'use strict';
// Moldura do sistema: menu lateral, cabeçalho, busca, avisos e barra de situação. As vistas cuidam só do miolo.
(() => {
  const { esc, api, hora } = KL;
  const P = KLP;
  const $ = (s) => document.querySelector(s);
  // Ícones em traço, na grade de 24.
  const TRACO = {
    menu: 'M4 6h16M4 12h16M4 18h16', busca: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM20 20l-4.8-4.8', sino: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16ZM10 21h4',
    visao: 'M4 4h7v8H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 14h7v6H4z', pedidos: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6', turno: 'M4 10h16v10H4zM7 10V4h10v6M8 14h8M10 17h4', ajustes: 'M12 4 2.8 20h18.4L12 4ZM12 10v5M12 17.5v.01',
    reservas: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', retirada: 'M5 8h14l-1 13H6L5 8ZM9 8V6a3 3 0 0 1 6 0v2', eventos: 'm12 3 2.6 5.6 6 .7-4.4 4.2 1.2 6L12 16.5 6.600 19.500l1.200-6L3.400 9.300l6-.7L12 3Z',
    estoque: 'm12 3 8 4.500v9L12 21l-8-4.500v-9L12 3ZM4 7.500l8 4.500 8-4.500M12 12v9', compras: 'M3 5h3l2.500 10h9L20 8H7M9 20v.01M17 20v.01', financeiro: 'M3 6h18v12H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM6 9v.01M18 15v.01', relatorios: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
    cardapio: 'M7 3v7a2 2 0 0 1-4 0V3M5 12v9M15 3c-2 2-2 8 0 10h1v8M16 3v10', mesas: 'M3 8h18M5 8v12M19 8v12M8 8v4h8V8', equipe: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500c2.200.8 3.500 2.700 3.500 5.500',
    clientes: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7', config: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z', seguranca: 'm12 3 8 3v6c0 4.500-3.300 7.700-8 9-4.700-1.300-8-4.500-8-9V6l8-3ZM9 12l2 2 4-4', historico: 'M12 7v5l3.500 2M12 21a9 9 0 1 0-9-9M3 6v6h6',
    chamados: 'M4 18h16M6 18a6 6 0 0 1 12 0M12 12V9M10 9h4', entregas: 'M3 16h18M5 16a7 7 0 0 1 14 0M12 9V6M6 20h12', caixa: 'M4 10h16v10H4zM7 10V4h10v6M8 14h8M10 17h4', receber: 'M3 6h18v12H3zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM6 9v.01M18 15v.01',
    venda: 'M3 5h3l2.500 10h9L20 8H7M9 20v.01M17 20v.01', conferir: 'M5 4h14v17H5zM9 4V2.500h6V4M8.500 13l2.500 2.500L16 10', fila: 'M6 10c-2.500-.5-3-5 .5-5.500C8 1.800 16 1.800 17.500 4.500 21 5 20.500 9.500 18 10v10H6V10ZM6 16h12', sair: 'M14 4H5v16h9M10 12h10M17 8.500l3.500 3.500-3.500 3.500', conta: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4.500 3.500-7 8-7s8 2.500 8 7', area: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  };
  P.icone = (n) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${TRACO[n] || TRACO.area}"/></svg>`;
  P.nomeAba = (id) => (P.abas[P.papel] || []).find(([k]) => k === id)?.[1] || '';

  // ---------- Menu ----------
  const estreita = () => innerWidth < 700;
  const guardado = () => localStorage.getItem('kl-menu');
  function ajustarMenu() {
    const recolher = innerWidth < 1200 || (guardado() ? guardado() === 'recolhido' : P.papel === 'cozinha');
    document.body.classList.toggle('recolhido', !estreita() && recolher && !(innerWidth < 1200 && P.menuFixo));
  }
  P.acoes.menu = () => {
    if (estreita()) { const a = document.body.classList.toggle('menu-aberto'); if (a) $('.lado button')?.focus(); return; }
    const r = document.body.classList.toggle('recolhido');
    P.menuFixo = !r;
    if (innerWidth >= 1200) localStorage.setItem('kl-menu', r ? 'recolhido' : 'aberto');
  };
  P.desenharMenu = () => {
    $('#abas').innerHTML = P.abas[P.papel].map(([k, t]) => {
      if (k.startsWith('|')) return `<span class="grupo-abas">${esc(k.slice(1))}</span>`;
      const n = P.contas[k]?.(P.dados);
      return `<button data-aba="${k}" aria-pressed="${k === P.aba}" title="${esc(t)}">${P.icone(k)}<span class="rotulo">${esc(t)}</span>${n ? `<span class="contador">${n}</span>` : ''}</button>`;
    }).join('');
    $('#titulo').textContent = P.nomeAba(P.aba);
    document.title = `${P.nomeAba(P.aba)} · Kamarote Luna`;
  };

  // ---------- Cabeçalho e barra de situação ----------
  P.desenharMoldura = () => {
    const d = P.dados, t = d.turno?.turno || (d.turno?.id ? d.turno : null);
    const texto = t ? `Turno ${t.id} aberto${t.aberto_em ? ' às ' + hora(t.aberto_em) : ''}` : 'turno' in d ? 'Turno fechado' : '';
    for (const id of ['#situacaoTurno', '#sitTurno']) { $(id).textContent = texto; $(id).hidden = !texto; }
    $('#situacaoTurno').title = texto;
    $('#situacaoTurno').className = 'selo ' + (t ? 'ok' : 'alerta');
    const nome = d.usuario.nome;
    $('#quem').textContent = nome;
    $('#iniciais').textContent = nome.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
    $('#sitPessoa').textContent = 'Operador: ' + nome;
    const avisos = P.alertas?.(d) || [];
    $('#alertas summary').innerHTML = P.icone('sino') + (avisos.length ? `<b>${avisos.length}</b>` : '');
    $('#alertas summary').setAttribute('aria-label', avisos.length ? `${avisos.length} avisos` : 'Nenhum aviso');
    $('#listaAlertas').innerHTML = avisos.length ? avisos.map((a) => { const t = `<span class="selo ${a.grave ? 'erro' : 'alerta'}"></span>${esc(a.texto)}`; return a.link ? `<a href="${a.link}">${t}</a>` : `<button data-aba="${a.aba}">${t}</button>`; }).join('') : '<p>Nenhum aviso agora.</p>';
  };
  P.montarMoldura = async () => {
    $('#botaoMenu').innerHTML = P.icone('menu');
    $('#busca').insertAdjacentHTML('afterbegin', P.icone('busca'));
    $('#busca').hidden = !P.buscar;
    ajustarMenu(); addEventListener('resize', ajustarMenu);
    const relogio = () => { const d = new Date(); $('#hora').textContent = hora(d.toISOString()); $('#data').textContent = d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }); };
    relogio(); setInterval(relogio, 5000);
    const rede = () => { const fora = !!document.querySelector('.faixa-conexao'); $('#sitServidor').textContent = fora ? 'Sem conexão' : 'Conectado'; $('#sitServidor').className = 'selo ' + (fora ? 'erro' : 'ok'); };
    rede(); setInterval(rede, 2000);
    try {
      const [{ usuario: u }, info] = await Promise.all([api('GET', '/api/eu'), api('GET', '/api/info')]);
      const area = u.areas.find((a) => a.id === P.papel);
      $('#perfil').textContent = area?.nome || '';
      $('#casa').textContent = info.loja.nome;
      $('#sitAmbiente').textContent = info.ambiente === 'ensaio' ? 'Ambiente de ensaio, pagamentos de teste' : 'Pagamentos de teste';
      $('#sitVersao').textContent = 'Versão ' + info.versao;
      if (info.ambiente === 'ensaio') $('#titulo').insertAdjacentHTML('afterend', '<span class="selo alerta">Ensaio</span>');
      const links = u.areas.map((a) => `<a href="/${a.id}" ${a.id === P.papel ? 'aria-current="page"' : ''}>${esc(a.nome)}</a>`);
      $('#menuPessoa').innerHTML = `<a href="/conta">${P.icone('conta')}Minha conta</a>${links.length > 1 ? '<hr>' + u.areas.filter((a) => a.id !== P.papel).map((a) => `<a href="/${a.id}">${P.icone('area')}Ir para ${esc(a.nome)}</a>`).join('') : ''}<hr><p>Pagamentos de teste: nada é cobrado.</p><button data-acao="sair">${P.icone('sair')}Sair do sistema</button>`;
      if (links.length > 1) { $('#areas').hidden = false; $('#areas').innerHTML = links.join(''); }
    } catch { /* preenche na próxima carga da página */ }
  };

  // ---------- Busca do sistema ----------
  const campo = $('#buscaGeral'), lista = $('#resultados');
  let achados = [], marcado = 0;
  const fecharBusca = () => { lista.hidden = true; campo.setAttribute('aria-expanded', 'false'); };
  function mostrarBusca() {
    const termo = campo.value.trim();
    if (!termo || !P.dados) return fecharBusca();
    achados = P.buscar(P.semAcento(termo), termo).slice(0, 9);
    marcado = 0;
    lista.innerHTML = achados.length ? achados.map((a, i) => `<button role="option" class="${i ? '' : 'marcado'}" data-acao="ir" data-i="${i}">${P.icone(a.icone)}${esc(a.texto)}<small>${esc(a.tipo)}</small></button>`).join('') : '<p>Nada encontrado com esse termo.</p>';
    lista.hidden = false; campo.setAttribute('aria-expanded', 'true');
  }
  P.semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  P.irPara = (aba, estado = {}) => { document.body.classList.remove('menu-aberto'); P.aba = aba; P.estado = estado; sessionStorage.setItem('kl-aba-' + P.papel, aba); scrollTo(0, 0); P.desenhar(); };
  const escolher = (a) => { if (!a) return; fecharBusca(); campo.value = ''; campo.blur(); a.abrir ? a.abrir() : P.irPara(a.aba, a.estado); };
  P.acoes.ir = (b) => escolher(achados[b.dataset.i]);
  campo.addEventListener('input', mostrarBusca);
  campo.addEventListener('focus', mostrarBusca);
  campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { ev.preventDefault(); escolher(achados[marcado]); }
    if (ev.key === 'Escape') { campo.value = ''; fecharBusca(); }
    if (['ArrowDown', 'ArrowUp'].includes(ev.key) && achados.length) {
      ev.preventDefault(); marcado = (marcado + (ev.key === 'ArrowDown' ? 1 : -1) + achados.length) % achados.length;
      lista.querySelectorAll('button').forEach((b, i) => b.classList.toggle('marcado', i === marcado));
    }
  });
  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k' && P.buscar) { ev.preventDefault(); campo.focus(); campo.select(); }
    if (ev.key === 'Escape') { document.body.classList.remove('menu-aberto'); for (const d of document.querySelectorAll('.cabeca details[open]')) d.open = false; }
    // Atalhos da frente de caixa: valem só sem diálogo aberto.
    const alvo = !$('#dlg').open && document.querySelector(`[data-atalho="${ev.key}"]`);
    if (alvo && !alvo.disabled) { ev.preventDefault(); alvo.click(); }
  });
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.busca-geral')) fecharBusca();
    for (const d of document.querySelectorAll('.cabeca details[open]')) if (!d.contains(ev.target) || ev.target.closest('.flutuante button,.flutuante a')) d.open = false;
  });
})();
