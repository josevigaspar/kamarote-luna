'use strict';
// Reserva pelo cliente: formulário em /reservar e acompanhamento em /reserva/CODIGO.
(() => {
  const { dinheiro, esc, api, aviso, id: novoId } = KL;
  const vista = document.querySelector('#vista');
  const codigo = EnderecoDemo.pathname.startsWith('/reserva/') ? EnderecoDemo.pathname.split('/').pop() : null;
  const SITUACAO = { confirmada: ['Confirmada', 'ok'], chegou: ['Você já está na mesa', 'ok'], concluida: ['Concluída', 'neutro'], cancelada: ['Cancelada', 'neutro'], nao_compareceu: ['Não compareceu', 'erro'] };
  const dataLonga = (s) => new Date(s).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  const horaDe = (s) => s.slice(11, 16);
  let cfg = null;
  let idem = sessionStorage.getItem('kl-reserva-idem') || novoId();
  sessionStorage.setItem('kl-reserva-idem', idem);

  let escolhido = null;
  // Horários livres para o dia e o tamanho do grupo. Os indisponíveis aparecem, sem poder tocar.
  async function horarios() {
    const caixa = document.querySelector('#horarios');
    const pessoas = Number(val('pessoas'));
    if (!val('dia') || !(pessoas >= 1 && pessoas <= cfg.maxPessoas)) { caixa.innerHTML = `<p class="vazio">Informe o dia e de 1 a ${cfg.maxPessoas} pessoas.</p>`; return; }
    try {
      const { horarios: lista } = await api('GET', `/api/reservas/disponibilidade?dia=${val('dia')}&pessoas=${pessoas}`);
      if (!lista.some((h) => h.livre && h.inicio === escolhido)) escolhido = null;
      caixa.innerHTML = lista.some((h) => h.livre)
        ? `<div class="horarios">${lista.filter((h) => !h.passou).map((h) => `<button type="button" data-hora="${h.inicio}" aria-pressed="${h.inicio === escolhido}" ${h.livre ? '' : 'disabled'}>${h.hora}${h.livre ? (h.unidas ? '<small>mesas unidas</small>' : '') : '<small>lotado</small>'}</button>`).join('')}</div>`
        : '<p class="vazio">Sem horário livre neste dia para esse grupo. Tente outro dia ou menos pessoas.</p>';
    } catch (e) { caixa.innerHTML = `<p class="erro-form">${esc(e.message)}</p>`; }
    document.querySelector('#reservar').disabled = !escolhido;
    document.querySelector('#reservar').textContent = escolhido ? `Reservar às ${horaDe(escolhido)}, ${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}` : 'Escolha um horário';
  }
  function politicaTexto() {
    const partes = [`Cada reserva dura ${cfg.duracao} minutos e a mesa fica guardada por ${cfg.tolerancia} minutos após o horário.`];
    partes.push(cfg.sinal ? `Sinal de ${dinheiro(cfg.sinal)} (cobrança ainda não ativada: a equipe confirma com você).` : 'Sem sinal para reservar.');
    partes.push(cfg.valorMesaAdicional ? `Grupos que precisam juntar mesas: ${dinheiro(cfg.valorMesaAdicional)} por mesa adicional.` : 'Grupos grandes podem ocupar mesas unidas.');
    return partes.join(' ');
  }

  async function formulario() {
    cfg = await api('GET', '/api/reservas/config');
    const hoje = cfg.agora.slice(0, 10);
    document.querySelector('#subtitulo').textContent = `Reservas de ${cfg.abertura} a ${cfg.ultimo}`;
    const minhas = JSON.parse(localStorage.getItem('kl-minhas-reservas') || '[]');
    vista.innerHTML = `<form class="painel" id="form" novalidate>
      <h2>Sua reserva</h2>
      <div class="duas-col">
        <label>Dia<input type="date" id="dia" min="${hoje}" value="${hoje}" required></label>
        <label>Pessoas<input type="number" id="pessoas" min="1" max="${cfg.maxPessoas}" value="2" inputmode="numeric" required></label>
      </div>
      <p class="dica">Até ${cfg.maxPessoas} pessoas pelo site. Para mais, fale com o restaurante.</p>
      <h3 style="margin-top:12px">Horário</h3><div id="horarios" aria-live="polite"></div>
      <label>Nome para a reserva<input id="nome" maxlength="60" autocomplete="name" required></label>
      <label>Telefone com DDD<input id="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000" required></label>
      <label>Observação (opcional)<textarea id="obs" rows="2" maxlength="200" placeholder="Ex.: aniversário, cadeirinha"></textarea></label>
      <p class="dica">${esc(politicaTexto())}</p>
      <button class="primario largo" id="reservar" type="submit" disabled style="margin-top:12px;min-height:52px">Escolha um horário</button>
    </form>
    ${minhas.length ? `<div class="painel"><h3>Suas reservas neste aparelho</h3>${minhas.slice(-5).reverse().map((r) => `<div class="linha"><span>${esc(r.quando)}</span><a href="/reserva/${esc(r.codigo)}">${esc(r.codigo)}</a></div>`).join('')}</div>` : ''}`;
    document.querySelector('#form').oninput = (ev) => { if (['dia', 'pessoas'].includes(ev.target.id)) horarios(); };
    horarios();
    KL.linkConta().then((u) => { if (u?.tipo === 'cliente' && !val('nome')) { document.querySelector('#nome').value = u.nome; document.querySelector('#telefone').value = u.telefone; } });
    document.querySelector('#form').onsubmit = async (ev) => {
      ev.preventDefault();
      const b = document.querySelector('#reservar'); b.disabled = true;
      const corpo = { inicio: escolhido, pessoas: Number(val('pessoas')), nome: val('nome'), telefone: val('telefone'), observacao: val('obs'), idem };
      try {
        const r = await api('POST', '/api/reservas', corpo);
        minhas.push({ codigo: r.codigo, quando: `${new Date(r.inicio).toLocaleDateString('pt-BR')} ${horaDe(r.inicio)}` });
        localStorage.setItem('kl-minhas-reservas', JSON.stringify(minhas));
        sessionStorage.removeItem('kl-reserva-idem');
        EnderecoDemo.href = '/reserva/' + r.codigo;
      } catch (e) { aviso(e.message, true); await horarios(); }
    };
  }
  const val = (id) => document.querySelector('#' + id).value.trim();

  async function acompanhar() {
    try {
      const r = await api('GET', '/api/reservas/' + encodeURIComponent(codigo));
      const [sit, cor] = SITUACAO[r.status];
      document.querySelector('#titulo').textContent = 'Reserva de ' + r.nome.split(' ')[0];
      document.querySelector('#subtitulo').textContent = `${dataLonga(r.inicio)} às ${horaDe(r.inicio)}`;
      const mesas = r.mesas.map((m) => m.identificador).join(' + ');
      vista.innerHTML = `<div class="painel">
        <div class="linha" style="padding-top:0;border:0"><span class="ey">Código da reserva</span><span class="selo ${cor}">${sit}</span></div>
        <div class="codigo-grande">${esc(r.codigo)}</div>
        <p class="dica">Mostre este código na chegada. Guarde este link para consultar ou cancelar.</p>
        <div style="margin-top:10px">
          <div class="linha"><span>Dia e horário</span><b>${esc(dataLonga(r.inicio))}, ${horaDe(r.inicio)}</b></div>
          <div class="linha"><span>Pessoas</span><b>${r.pessoas}</b></div>
          <div class="linha"><span>${r.unidas ? 'Mesas unidas' : 'Mesa'}</span><b>${esc(mesas)}</b></div>
          <div class="linha"><span>Tolerância</span><b>até ${horaDe(r.tolerancia_ate)}</b></div>
          ${r.valor_adicional ? `<div class="linha"><span>Mesas adicionais (${r.mesas_adicionais})</span><b>${dinheiro(r.valor_adicional)}</b></div>` : ''}
          ${r.sinal ? `<div class="linha"><span>Sinal</span><b>${dinheiro(r.sinal)}, a equipe confirma</b></div>` : ''}
          ${r.observacao ? `<div class="linha"><span>Observação</span><b>${esc(r.observacao)}</b></div>` : ''}
        </div>
        ${r.status === 'confirmada' ? '<button class="perigo" data-acao="cancelar" style="width:100%;margin-top:14px">Cancelar reserva</button>' : ''}
      </div>
      <p style="text-align:center;margin-top:16px"><a href="/reservar">Fazer outra reserva</a><br><a href="/retirada">Pedir para retirar</a></p>`;
    } catch (e) {
      vista.innerHTML = `<div class="painel"><p>${esc(e.message)}</p><p style="margin-top:10px"><a href="/reservar">Fazer uma reserva</a></p></div>`;
    }
  }

  document.addEventListener('click', async (ev) => {
    const h = ev.target.closest('[data-hora]');
    if (h) { escolhido = h.dataset.hora; return horarios(); }
    const b = ev.target.closest('[data-acao=cancelar]');
    if (!b) return;
    if (!confirm('Cancelar esta reserva? A mesa fica livre para outras pessoas.')) return;
    b.disabled = true;
    try { await api('POST', `/api/reservas/${encodeURIComponent(codigo)}/cancelar`); aviso('Reserva cancelada.'); } catch (e) { aviso(e.message, true); }
    acompanhar();
  });

  KL.faixaAmbiente();
  if (codigo) { KL.linkConta(); acompanhar(); KL.aoVivo(acompanhar); } else formulario().catch((e) => aviso(e.message, true));
})();
