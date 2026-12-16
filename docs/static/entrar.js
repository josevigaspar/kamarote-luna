'use strict';
// Entrada única: equipe (usuário) e clientes (telefone ou e-mail). O servidor decide para onde cada pessoa vai.
(() => {
  const { api } = KL;
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(EnderecoDemo.search);
  // Só volta para caminhos deste sistema.
  const voltar = /^\/(?![/\\])[\w/?=&%.-]*$/.test(params.get('voltar') || '') ? params.get('voltar') : null;

  function modo(m) {
    $('#entrar').hidden = m !== 'entrar'; $('#criar').hidden = m !== 'criar';
    document.title = (m === 'criar' ? 'Criar conta' : 'Entrar') + ' · Kamarote Luna';
    const campo = m === 'criar' ? $('#cNome') : $('#login').value ? $('#senha') : $('#login');
    campo.focus();
  }
  function seguir(r) {
    const area = voltar && voltar.split(/[/?]/)[1];
    const pode = voltar && r.destino !== '/conta?trocar=1' && (r.usuario.areas.some((a) => a.id === area) || !['gestor', 'caixa', 'garcom', 'cozinha'].includes(area));
    EnderecoDemo.href = pode ? voltar : r.destino;
  }
  async function enviar(form, erro, fn) {
    const b = form.querySelector('[type=submit]');
    b.disabled = true; erro.hidden = true;
    try { seguir(await fn()); } catch (e) { erro.textContent = e.message; erro.hidden = false; b.disabled = false; }
  }
  $('#entrar').onsubmit = (ev) => {
    ev.preventDefault();
    const login = $('#login').value.trim();
    enviar(ev.target, $('#erroEntrar'), async () => {
      const r = await api('POST', '/api/entrar', { login, senha: $('#senha').value });
      // Lembra só o usuário da equipe, nunca a senha nem o contato do cliente.
      if (r.usuario.tipo === 'equipe' && $('#lembrar').checked) localStorage.setItem('kl-ultimo-login', r.usuario.login); else localStorage.removeItem('kl-ultimo-login');
      if (r.senhaCurta) sessionStorage.setItem('kl-senha-curta', '1');
      return r;
    });
  };
  $('#criar').onsubmit = (ev) => {
    ev.preventDefault();
    enviar(ev.target, $('#erroCriar'), () => api('POST', '/api/cadastro', { nome: $('#cNome').value, telefone: $('#cTel').value, email: $('#cEmail').value, senha: $('#cSenha').value }));
  };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (b?.dataset.modo) modo(b.dataset.modo);
    if (b?.id === 'abrirTeclado') { const t = $('#teclado'); t.hidden = !t.hidden; b.setAttribute('aria-expanded', String(!t.hidden)); }
    if (b?.dataset.tecla) { const c = $('#senha'); c.value = b.dataset.tecla === 'limpar' ? '' : b.dataset.tecla === 'apagar' ? c.value.slice(0, -1) : c.value + b.dataset.tecla; }
    if (b?.dataset.ver) {
      const c = document.getElementById(b.dataset.ver), ver = c.type === 'password';
      c.type = ver ? 'text' : 'password'; b.textContent = ver ? 'Ocultar' : 'Mostrar'; b.setAttribute('aria-pressed', String(ver));
    }
  });
  $('#teclado').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'limpar', '0', 'apagar'].map((t) => `<button type="button" data-tecla="${t}">${t === 'limpar' ? 'Limpar' : t === 'apagar' ? 'Apagar' : t}</button>`).join('');
  $('#senha').addEventListener('keyup', (ev) => { $('#caps').hidden = !ev.getModifierState?.('CapsLock'); });
  $('#login').value = localStorage.getItem('kl-ultimo-login') || '';
  const relogio = () => { const d = new Date(); $('#relogio').textContent = KL.hora(d.toISOString()); $('#dataHoje').textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  relogio(); setInterval(relogio, 5000);
  api('GET', '/api/info').then((i) => {
    $('#lojaNome').textContent = i.loja.nome; $('#sitServidor').textContent = 'Conectado'; $('#sitVersao').textContent = i.versao;
    $('#sitAmbiente').textContent = i.ambiente === 'ensaio' ? 'Ensaio, com pagamentos de teste' : 'Demonstração, com pagamentos de teste';
    if (i.ambiente === 'ensaio') KL.faixaAmbiente();
  }).catch(() => { $('#sitServidor').textContent = 'Sem conexão'; });
  modo(params.has('criar') ? 'criar' : 'entrar');
  // Quem já está conectado não precisa entrar de novo.
  api('GET', '/api/eu').then(({ usuario: u }) => { if (u && !params.has('trocar')) EnderecoDemo.replace(u.trocarSenha ? '/conta?trocar=1' : u.tipo === 'cliente' ? '/conta' : '/' + u.papel); }).catch(() => {});
})();
