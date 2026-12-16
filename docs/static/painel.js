'use strict';
// Núcleo do painel da equipe. Cada perfil registra suas abas, vistas e ações em painel-*.js.
const KLP = (() => {
  const { esc, api, aviso, centavos, paraCampo } = KL;
  const papel = EnderecoDemo.pathname.slice(1);
  const vista = document.querySelector('#vista');
  const dlg = document.querySelector('#dlg');
  const P = { papel, dados: null, abas: {}, vistas: {}, acoes: {}, formularios: {}, entradas: {}, contas: {}, aba: null, estado: {} };
  let pendente = false;

  P.carregar = async function carregar(forcar) {
    // Não redesenha enquanto alguém digita ou um diálogo está aberto.
    if (!forcar && (dlg.open || document.activeElement?.matches('#vista input, #vista textarea, #vista select'))) { pendente = true; return; }
    pendente = false;
    try {
      P.dados = await api('GET', '/api/' + papel);
      P.desenhar();
    } catch (e) {
      // Sessão encerrada volta para Entrar; perfil retirado vai para a área que sobrou.
      if (e.status === 401) EnderecoDemo.href = '/entrar?voltar=/' + papel;
      else if (e.status === 403) EnderecoDemo.reload();
      else aviso(e.message, true);
    }
  };
  vista.addEventListener('focusout', () => setTimeout(() => { if (pendente) P.carregar(); }, 200));
  dlg.addEventListener('close', () => { if (pendente) P.carregar(); });

  P.desenhar = function desenhar() {
    const abas = P.abas[papel];
    const reais = abas.filter(([k]) => !k.startsWith('|'));
    if (!reais.some(([k]) => k === P.aba)) P.aba = reais[0][0];
    P.desenharMenu(); P.desenharMoldura();
    // Painéis com rolagem própria continuam na mesma posição depois de atualizar.
    const rolagens = new Map([...vista.querySelectorAll('[data-rolagem]')].map((e) => [e.dataset.rolagem, e.scrollTop]));
    vista.innerHTML = P.vistas[P.aba]();
    for (const e of vista.querySelectorAll('[data-rolagem]')) if (rolagens.has(e.dataset.rolagem)) e.scrollTop = rolagens.get(e.dataset.rolagem);
    document.body.dataset.aba = P.aba;
  };

  P.executar = async function executar(fn, ok) {
    try { const r = await fn(); if (ok) aviso(ok); P.carregar(true); return r; } catch (e) { aviso(e.message, true); P.carregar(true); return null; }
  };

  // Diálogo de formulário genérico. campos: [{ id, rotulo, tipo, valor, opcoes, dica, obrigatorio, dinheiro }]
  P.formulario = function formulario({ titulo, subtitulo = '', campos = [], extra = '', botao = 'Salvar', perigo = false }, aoEnviar) {
    const html = campos.map((c) => {
      const val = c.dinheiro && c.valor != null && c.valor !== '' ? paraCampo(c.valor) : (c.valor ?? '');
      if (c.tipo === 'select') return `<label>${esc(c.rotulo)}<select id="f_${c.id}">${c.opcoes.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(c.valor) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
      if (c.tipo === 'check') return `<label class="check"><input type="checkbox" id="f_${c.id}" ${c.valor ? 'checked' : ''}> ${esc(c.rotulo)}</label>`;
      if (c.tipo === 'multi') return `<fieldset class="multi"><legend>${esc(c.rotulo)}</legend>${c.opcoes.map(([v, t]) => `<label class="check"><input type="checkbox" name="f_${c.id}" value="${esc(v)}" ${(c.valor || []).includes(v) ? 'checked' : ''}> ${esc(t)}</label>`).join('')}</fieldset>`;
      if (c.tipo === 'textarea') return `<label>${esc(c.rotulo)}<textarea id="f_${c.id}" rows="3" maxlength="300">${esc(val)}</textarea></label>`;
      return `<label>${esc(c.rotulo)}<input id="f_${c.id}" type="${c.tipo || 'text'}" value="${esc(val)}" ${c.dinheiro ? 'inputmode="decimal"' : ''} ${c.obrigatorio ? 'required' : ''} ${c.max ? `maxlength="${c.max}"` : ''} ${c.tipo === 'password' ? 'autocomplete="new-password"' : ''}>${c.dica ? `<span class="dica">${esc(c.dica)}</span>` : ''}</label>`;
    }).join('');
    dlg.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2>${subtitulo ? `<p class="sub" style="margin:6px 0">${subtitulo}</p>` : ''}${html}${extra}
      <div class="acoes" style="margin-top:14px"><button class="${perigo ? 'perigo' : 'primario'}" value="ok">${esc(botao)}</button><button value="cancelar" formnovalidate>Voltar</button></div></form>`;
    const ler = () => Object.fromEntries(campos.map((c) => {
      if (c.tipo === 'multi') return [c.id, [...dlg.querySelectorAll(`[name=f_${c.id}]:checked`)].map((x) => x.value)];
      const el = dlg.querySelector('#f_' + c.id);
      if (c.tipo === 'check') return [c.id, el.checked];
      if (c.dinheiro) return [c.id, el.value.trim() === '' ? null : centavos(el.value)];
      return [c.id, el.value];
    }));
    dlg.querySelector('form').onsubmit = async (ev) => {
      if (ev.submitter?.value !== 'ok') return;
      ev.preventDefault();
      const v = ler();
      for (const c of campos) if (c.dinheiro && c.obrigatorio && !(v[c.id] >= 0)) return aviso(`Informe ${c.rotulo.toLowerCase()}.`, true);
      ev.submitter.disabled = true;
      try {
        const r = await aoEnviar(v, dlg);
        if (r !== false && dlg.open && !dlg.dataset.manter) dlg.close();
        delete dlg.dataset.manter;
        P.carregar(true);
      } catch (e) { aviso(e.message, true); } finally { if (ev.submitter) ev.submitter.disabled = false; }
    };
    dlg.showModal();
    dlg.querySelector('input:not([type=checkbox]),select,textarea')?.focus();
    return dlg;
  };
  P.mostrar = function mostrar(html) {
    dlg.innerHTML = html + '<form method="dialog" style="margin-top:14px"><button class="primario">OK</button></form>';
    if (!dlg.open) dlg.showModal();
  };
  P.confirmar = (texto) => window.confirm(texto);

  document.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button, a, tr[data-acao]');
    if (!b || b.disabled) return;
    if (dlg.contains(b) && !b.dataset.acao) return;
    if (b.dataset.aba) return P.irPara(b.dataset.aba, b.dataset.secao ? { secao: b.dataset.secao } : {});
    const acao = b.dataset.acao;
    if (!acao) return;
    if (acao === 'sair') { await api('POST', '/api/sair').catch(() => {}); EnderecoDemo.href = '/entrar'; return; }
    if (acao === 'copiar') { try { await navigator.clipboard.writeText(b.dataset.texto); aviso('Copiado.'); } catch { aviso('Selecione e copie o texto.'); } return; }
    if (acao === 'simular-pix') {
      b.disabled = true;
      try { await api('POST', `/api/provedor-teste/pix/${encodeURIComponent(b.dataset.ref)}/confirmar`); aviso('Banco de teste confirmou o Pix.'); if (dlg.open) dlg.close(); } catch (e) { aviso(e.message, true); }
      return P.carregar(true);
    }
    const fn = P.acoes[acao];
    if (fn) fn(b, b.dataset);
  });
  document.addEventListener('input', (ev) => { const fn = P.entradas[ev.target.dataset.entrada]; if (fn) fn(ev.target); });
  document.addEventListener('submit', (ev) => {
    const nome = ev.target.dataset.form;
    if (!nome || !P.formularios[nome]) return;
    ev.preventDefault();
    document.activeElement?.blur();
    P.formularios[nome](ev.target);
  });

  P.iniciar = function iniciar() {
    document.body.dataset.papel = papel;
    P.aba = sessionStorage.getItem('kl-aba-' + papel);
    P.montarMoldura();

    P.carregar(true);
    KL.aoVivo(() => P.carregar());
  };
  return P;
})();
