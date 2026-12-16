'use strict';
// Minha conta: áreas, pedidos e reservas do cliente, dados, senha e aparelhos conectados.
(() => {
  const { api, esc, aviso, dinheiro, dataHora } = KL;
  const vista = document.querySelector('#vista');
  let conta = null;

  const SIT = { confirmada: ['Confirmada', 'ok'], chegou: ['Na mesa', 'ok'], concluida: ['Concluída', 'neutro'], cancelada: ['Cancelada', 'neutro'], nao_compareceu: ['Não compareceu', 'erro'] };
  const formSenha = () => `<form id="senha" class="painel"><h2>${conta.trocarSenha ? 'Crie sua senha para continuar' : 'Senha'}</h2>
    ${conta.trocarSenha ? '<p class="sub">Você entrou com uma senha provisória.</p>' : ''}
    <label>Senha atual<input type="password" name="atual" autocomplete="current-password" required maxlength="72"></label>
    <label>${conta.aceitaPin ? 'Nova senha: PIN de 4 a 8 números, ou 8 caracteres ou mais' : 'Nova senha, com 8 caracteres ou mais'}<input type="password" name="nova" autocomplete="new-password" required maxlength="72"></label>
    <label>Repita a nova senha<input type="password" name="repete" autocomplete="new-password" required maxlength="72"></label>
    <p class="dica">Ao trocar, os outros aparelhos conectados precisam entrar de novo.</p>
    <button class="primario" type="submit">Trocar senha</button></form>`;

  function desenhar() {
    if (conta.trocarSenha) { vista.innerHTML = `<h1 class="titulo-pagina">Olá, ${esc(conta.nome.split(' ')[0])}</h1>${formSenha()}`; return; }
    const cliente = conta.tipo === 'cliente';
    vista.innerHTML = `<h1 class="titulo-pagina">Olá, ${esc(conta.nome.split(' ')[0])}</h1>
      ${cliente ? '' : `<p class="sub">Usuário <b>${esc(conta.login)}</b>. Suas áreas:</p><div class="atalhos">${conta.areas.map((a) => `<a class="botao ${a.id === conta.papel ? 'primario' : ''}" href="/${a.id}">${esc(a.nome)}</a>`).join('')}</div>`}
      ${cliente ? `<div class="atalhos"><a class="botao primario" href="/reservar">Reservar mesa</a><a class="botao" href="/retirada">Pedir para retirar</a></div>
        <section class="painel"><h2>Reservas</h2>${conta.reservas.length ? conta.reservas.map((r) => `<div class="linha"><span><a href="/reserva/${esc(r.codigo)}"><b>${new Date(r.inicio).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${r.inicio.slice(11, 16)}</b></a><br><span class="sub">${r.pessoas} pessoas, ${r.mesas.map((m) => esc(m.nome)).join(' + ')}</span></span><span class="selo ${SIT[r.status][1]}">${SIT[r.status][0]}</span></div>`).join('') : '<p class="vazio">Você ainda não reservou com esta conta.</p>'}</section>
        <section class="painel"><h2>Pedidos</h2>${conta.pedidos.length ? conta.pedidos.map((p) => `<div class="linha"><span>${p.link ? `<a href="${esc(p.link)}"><b>${esc(p.local)} ${esc(p.numero)}</b></a>` : `<b>${esc(p.local)} ${esc(p.numero)}</b>`}<br><span class="sub">${dataHora(p.criado_em)}. ${p.itens.map((i) => `${i.qtd}× ${esc(i.nome)}`).join(', ')}</span></span><span class="dir"><b class="num">${dinheiro(p.total)}</b><br><span class="sub">${p.situacao}</span></span></div>`).join('') : '<p class="vazio">Pedidos feitos com a conta conectada aparecem aqui.</p>'}</section>
        <form id="dados" class="painel"><h2>Seus dados</h2><label>Nome<input name="nome" value="${esc(conta.nome)}" required maxlength="60"></label><label>Telefone com DDD<input name="telefone" type="tel" value="${esc(conta.telefone)}" required></label><label>E-mail (opcional)<input name="email" type="email" value="${esc(conta.email || '')}" maxlength="120"></label><button class="primario" type="submit">Salvar dados</button></form>` : ''}
      ${formSenha()}
      <section class="painel"><h2>Aparelhos conectados</h2>${conta.sessoes.map((s) => `<div class="linha"><span>${esc(s.aparelho)}<br><span class="sub">Último uso ${dataHora(s.ultimo_uso)}</span></span>${s.esta ? '<span class="selo ok">Este aparelho</span>' : ''}</div>`).join('')}
        ${conta.sessoes.length > 1 ? '<button data-acao="encerrar">Sair dos outros aparelhos</button>' : ''}</section>
      ${cliente ? `<details class="painel"><summary>Excluir conta</summary><form id="excluir"><p class="sub">Seu nome e contatos da conta são apagados e você não consegue mais entrar. Reservas confirmadas continuam valendo pelo código. Não dá para desfazer.</p><label>Confirme sua senha<input type="password" name="senha" autocomplete="current-password" required></label><button class="perigo" type="submit">Excluir minha conta</button></form></details>` : ''}`;
  }
  async function carregar() {
    try { conta = await api('GET', '/api/conta'); desenhar(); }
    catch (e) { if (e.status === 401) EnderecoDemo.href = '/entrar?voltar=/conta'; else vista.innerHTML = `<div class="painel"><p>${esc(e.message)}</p></div>`; }
  }
  const acoes = {
    dados: async (f) => { await api('PATCH', '/api/conta', { nome: f.nome.value, telefone: f.telefone.value, email: f.email.value }); aviso('Dados salvos.'); await carregar(); },
    senha: async (f) => {
      if (f.nova.value !== f.repete.value) throw new Error('A repetição não confere com a nova senha.');
      const primeira = conta.trocarSenha;
      const r = await api('POST', '/api/conta/senha', { atual: f.atual.value, nova: f.nova.value });
      sessionStorage.removeItem('kl-senha-curta');
      if (primeira) { EnderecoDemo.href = r.destino; return; }
      aviso('Senha trocada.'); history.replaceState(null, '', '/conta'); await carregar();
    },
    excluir: async (f) => { if (!confirm('Excluir sua conta definitivamente?')) return; await api('POST', '/api/conta/excluir', { senha: f.senha.value }); EnderecoDemo.href = '/'; },
  };
  document.addEventListener('submit', async (ev) => {
    const fn = acoes[ev.target.id];
    if (!fn) return;
    ev.preventDefault();
    const b = ev.target.querySelector('[type=submit]'); b.disabled = true;
    try { await fn(ev.target); } catch (e) { aviso(e.message, true); } finally { b.disabled = false; }
  });
  document.addEventListener('click', async (ev) => {
    const a = ev.target.closest('[data-acao]')?.dataset.acao;
    if (a === 'sair') { await api('POST', '/api/sair').catch(() => {}); EnderecoDemo.href = '/entrar'; }
    if (a === 'encerrar') { try { const r = await api('POST', '/api/conta/sessoes/encerrar'); aviso(`${r.encerradas} ${r.encerradas === 1 ? 'aparelho desconectado' : 'aparelhos desconectados'}.`); await carregar(); } catch (e) { aviso(e.message, true); } }
  });
  KL.faixaAmbiente();
  carregar();
})();
