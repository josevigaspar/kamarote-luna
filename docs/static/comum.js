'use strict';
// Utilidades compartilhadas pelas telas.
const KL = (() => {
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const dinheiro = (c) => fmt.format((c || 0) / 100);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '');
  const dataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  const id = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
  // "40,00" -> 4000 centavos
  const centavos = (txt) => {
    const limpo = String(txt || '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const n = Math.round(Number(limpo) * 100);
    return Number.isFinite(n) ? n : NaN;
  };
  const paraCampo = (c) => (c / 100).toFixed(2).replace('.', ',');

  async function api(metodo, url, corpo) {
    const op = { method: metodo, headers: {}, credentials: 'same-origin' };
    if (corpo !== undefined) { op.headers['Content-Type'] = 'application/json'; op.body = JSON.stringify(corpo); }
    let r;
    try { r = await fetch(url, op); } catch { throw Object.assign(new Error('Sem conexão com o servidor. Confira a internet e tente de novo.'), { status: 0 }); }
    const dados = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(dados.erro || 'Não foi possível concluir.'), { status: r.status });
    return dados;
  }

  let avisoTimer;
  function aviso(msg, erro = false) {
    let el = document.querySelector('.aviso');
    if (!el) { el = document.createElement('div'); el.className = 'aviso'; el.setAttribute('role', 'status'); document.body.append(el); }
    el.textContent = msg;
    el.classList.toggle('erro', !!erro);
    el.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => { el.hidden = true; }, erro ? 6000 : 3500);
  }

  // Faixa vermelha enquanto o servidor não responde; some sozinha quando a conexão volta.
  let timerConexao;
  function conexao(ok) {
    clearTimeout(timerConexao);
    let f = document.querySelector('.faixa-conexao');
    if (ok) { if (f) f.remove(); return; }
    timerConexao = setTimeout(() => {
      if (document.querySelector('.faixa-conexao')) return;
      f = document.createElement('div');
      f.className = 'faixa-conexao'; f.setAttribute('role', 'alert');
      f.textContent = 'Sem conexão com o servidor. Tentando reconectar… Não feche esta tela.';
      document.body.prepend(f);
    }, 2500);
  }

  // Atualização ao vivo: o servidor avisa que algo mudou e a tela busca o estado atual.
  function aoVivo(recarregar) {
    let ultima = null, fila = null, es = null;
    const pedir = () => { clearTimeout(fila); fila = setTimeout(recarregar, 120); };
    // Confere o servidor de forma leve; a faixa só some quando ele responde de verdade.
    const sondar = async () => {
      try { const r = await fetch('/api/info', { cache: 'no-store' }); if (!r.ok) throw new Error(); conexao(true); if (!es || es.readyState === 2) abrir(); pedir(); }
      catch { conexao(false); }
    };
    function abrir() {
      if (es) es.close();
      es = new EventSource('/api/eventos');
      es.onmessage = (e) => { conexao(true); if (e.data !== ultima) { ultima = e.data; pedir(); } };
      es.onopen = () => { conexao(true); pedir(); };
      es.onerror = () => { conexao(false); if (es.readyState === 2) setTimeout(sondar, 3000); };
    }
    abrir();
    window.addEventListener('offline', () => conexao(false));
    window.addEventListener('online', sondar);
    let tique = 0;
    setInterval(() => { tique++; if (document.querySelector('.faixa-conexao') || !es || es.readyState !== 1) sondar(); else if (tique % 3 === 0) pedir(); }, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sondar(); });
  }

  async function faixaAmbiente() {
    try {
      const info = await api('GET', '/api/info');
      const f = document.createElement('div');
      f.className = 'faixa-teste' + (info.ambiente === 'ensaio' ? ' ensaio' : '');
      f.textContent = info.ambiente === 'ensaio'
        ? 'Ambiente de ensaio: vendas separadas do turno real, pagamentos de teste'
        : 'Demonstração: pedidos, reservas e pagamentos não são reais e ficam só neste navegador';
      document.body.prepend(f);
    } catch { /* sem faixa */ }
  }

  return { dinheiro, esc, hora, dataHora, id, centavos, paraCampo, api, aviso, aoVivo, faixaAmbiente };
})();
