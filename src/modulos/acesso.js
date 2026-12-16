'use strict';
// Login único da plataforma: a mesma entrada para gestão, caixa, garçom, cozinha e cliente.
// Uma sessão por aparelho; a cada chamada o servidor decide as áreas pelos perfis da pessoa.
const crypto = require('node:crypto');
const { hashPin, confereHash, normalizarLogin } = require('../db');

const NOME_PAPEL = { gestor: 'Gestão', caixa: 'Caixa', garcom: 'Garçom', cozinha: 'Cozinha' };
const HORAS_EQUIPE = 14, DIAS_CLIENTE = 30;
const JANELA_MIN = 10, MAX_POR_LOGIN = 5, MAX_POR_IP = 30;
const HASH_FALSO = hashPin(crypto.randomBytes(8).toString('hex'));

const resumo = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');
function nomeAparelho(ua = '') {
  const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Celular Android' : 'Tablet Android') : /Windows/.test(ua) ? 'Computador Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Computador Linux' : 'Aparelho';
  const nav = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : '';
  return nav ? `${so}, ${nav}` : so;
}
// PIN de 4 a 8 números só para garçom, cozinha e caixa. Gestão e clientes usam senha de 8 ou mais.
function validarSenha(senha, { aceitaPin = false } = {}) {
  const s = String(senha ?? '');
  if (aceitaPin && /^\d{4,8}$/.test(s)) return s;
  return s.length >= 8 && s.length <= 72 ? s : null;
}

module.exports = function acesso(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, num, nomeMesa, api } = ctx;
  const soDigitos = (t) => String(t ?? '').replace(/\D/g, '');
  const perfisDe = (id) => q('SELECT papel FROM equipe_perfis WHERE equipe_id = ?').all(id).map((x) => x.papel);
  // A gestão entra em todas as áreas; as demais pessoas, só nos perfis que receberam.
  const areasDe = (perfis) => Object.keys(NOME_PAPEL).filter((p) => perfis.includes('gestor') || perfis.includes(p));
  const coluna = (u) => (u.tipo === 'equipe' ? 'equipe_id' : 'cliente_id');
  const quem = (u) => (u.tipo === 'equipe' ? quemEquipe(u) : 'cliente');
  const objeto = (u) => (u.tipo === 'equipe' ? u.nome : 'Cliente ' + u.id);

  // ---------- Entrar e sair ----------
  function acharConta(login) {
    const bruto = String(login ?? '').trim();
    const e = q('SELECT * FROM equipe WHERE login = ? AND ativo = 1').get(normalizarLogin(bruto));
    if (e) return { tipo: 'equipe', conta: e, hash: e.pin_hash };
    let c = null;
    if (bruto.includes('@')) c = q('SELECT * FROM clientes WHERE email = ? AND ativo = 1').get(bruto.toLowerCase());
    else if (soDigitos(bruto).length >= 10) c = q('SELECT * FROM clientes WHERE telefone = ? AND ativo = 1').get(soDigitos(bruto));
    return c ? { tipo: 'cliente', conta: c, hash: c.senha_hash } : null;
  }
  function novaSessao(tipo, id, ua) {
    const token = crypto.randomBytes(32).toString('base64url');
    const ms = tipo === 'equipe' ? HORAS_EQUIPE * 3600e3 : DIAS_CLIENTE * 86400e3;
    // O banco guarda só o resumo do token: uma cópia do banco não serve para entrar.
    q('INSERT INTO sessoes (token, tipo, equipe_id, cliente_id, criada_em, expira_em, aparelho, ultimo_uso) VALUES (?,?,?,?,?,?,?,?)')
      .run(resumo(token), tipo, tipo === 'equipe' ? id : null, tipo === 'cliente' ? id : null, agora(), new Date(Date.now() + ms).toISOString(), nomeAparelho(ua), agora());
    const usuario = usuarioDaSessao(token);
    return { token, segundos: ms / 1000, usuario, destino: destinoDe(usuario) };
  }
  function conferirLimite(login, ip) {
    const desde = new Date(Date.now() - JANELA_MIN * 60000).toISOString();
    const doLogin = q('SELECT COUNT(*) AS n FROM acesso_falhas WHERE ip = ? AND login = ? AND quando > ?').get(ip, login, desde).n;
    const doIp = q('SELECT COUNT(*) AS n FROM acesso_falhas WHERE ip = ? AND quando > ?').get(ip, desde).n;
    if (doLogin >= MAX_POR_LOGIN || doIp >= MAX_POR_IP) throw new Falha(429, `Muitas tentativas neste aparelho. Aguarde ${JANELA_MIN} minutos ou peça à gestão uma nova senha.`);
  }
  function entrar({ login, senha } = {}, { ip = '', ua = '' } = {}) {
    const chave = (normalizarLogin(login) || '?').slice(0, 80);
    conferirLimite(chave, ip);
    const achada = acharConta(login);
    // Confere um hash mesmo sem conta, para o tempo de resposta não revelar quem existe.
    const certo = confereHash(String(senha ?? '').slice(0, 72), achada ? achada.hash : HASH_FALSO);
    if (!achada || !certo) {
      q('INSERT INTO acesso_falhas (login, ip, quando) VALUES (?,?,?)').run(chave, ip, agora());
      if (achada?.tipo === 'equipe') auditar('sistema', 'login_recusado', achada.conta.nome, nomeAparelho(ua));
      throw new Falha(401, 'Usuário ou senha não conferem.');
    }
    q('DELETE FROM acesso_falhas WHERE (login = ? AND ip = ?) OR quando < ?').run(chave, ip, new Date(Date.now() - 86400e3).toISOString());
    const s = novaSessao(achada.tipo, achada.conta.id, ua);
    if (achada.tipo === 'equipe') auditar(quemEquipe(achada.conta), 'login', achada.conta.nome, nomeAparelho(ua));
    return s;
  }
  const destinoDe = (u) => (u.trocar_senha ? '/conta?trocar=1' : u.tipo === 'cliente' ? '/conta' : '/' + u.papel);

  function usuarioDaSessao(token) {
    if (!token) return null;
    const s = q('SELECT * FROM sessoes WHERE token = ? AND revogada = 0 AND expira_em > ? AND (equipe_id IS NOT NULL OR cliente_id IS NOT NULL)').get(resumo(token), agora());
    if (!s) return null;
    if (!s.ultimo_uso || Date.now() - Date.parse(s.ultimo_uso) > 60000) q('UPDATE sessoes SET ultimo_uso = ? WHERE token = ?').run(agora(), s.token);
    if (s.equipe_id) {
      const u = q('SELECT id, nome, login, papel, trocar_senha FROM equipe WHERE id = ? AND ativo = 1').get(s.equipe_id);
      if (!u) return null;
      const perfis = perfisDe(u.id);
      return { tipo: 'equipe', ...u, trocar_senha: !!u.trocar_senha, perfis, areas: areasDe(perfis), sessao: s.token };
    }
    const c = q('SELECT id, nome, telefone, email, trocar_senha FROM clientes WHERE id = ? AND ativo = 1').get(s.cliente_id);
    return c ? { tipo: 'cliente', papel: 'cliente', ...c, trocar_senha: !!c.trocar_senha, perfis: ['cliente'], areas: [], sessao: s.token } : null;
  }
  function exigirConta(token) {
    const u = usuarioDaSessao(token);
    if (!u) throw new Falha(401, 'Entre com seu usuário e senha para continuar.');
    return u;
  }
  // Devolve a pessoa atuando na área pedida: é esse papel que vale nas regras e no histórico.
  function exigirArea(token, area) {
    const u = exigirConta(token);
    if (!u.areas.includes(area)) throw new Falha(403, `Seu acesso não inclui a área ${NOME_PAPEL[area]}. Fale com a gestão.`);
    if (u.trocar_senha) throw new Falha(403, 'Crie uma nova senha em Minha conta para continuar.');
    return { id: u.id, nome: u.nome, papel: area };
  }
  function sair(token) { if (token) q('UPDATE sessoes SET revogada = 1 WHERE token = ?').run(resumo(token)); }

  // ---------- Cadastro do cliente ----------
  function validarCliente(d) {
    const nome = String(d.nome ?? '').trim();
    if (nome.length < 2 || nome.length > 60) throw new Falha(400, 'Informe seu nome.');
    const telefone = soDigitos(d.telefone);
    if (telefone.length < 10 || telefone.length > 13) throw new Falha(400, 'Informe um telefone com DDD.');
    const email = String(d.email ?? '').trim().toLowerCase() || null;
    if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120)) throw new Falha(400, 'Confira o e-mail.');
    return { nome, telefone, email };
  }
  function contatoLivre(d, exceto = 0) {
    if (q('SELECT 1 FROM clientes WHERE telefone = ? AND id <> ?').get(d.telefone, exceto) || (d.email && q('SELECT 1 FROM clientes WHERE email = ? AND id <> ?').get(d.email, exceto))) {
      throw new Falha(409, 'Já existe uma conta com este telefone ou e-mail. Entre com a sua senha.');
    }
  }
  function cadastrarCliente(dados, { ua = '' } = {}) {
    const d = validarCliente(dados);
    const senha = validarSenha(dados.senha);
    if (!senha) throw new Falha(400, 'A senha precisa ter 8 caracteres ou mais.');
    const hash = hashPin(senha);
    return tx(() => {
      contatoLivre(d);
      const id = Number(q('INSERT INTO clientes (nome, telefone, email, senha_hash, criado_em) VALUES (?,?,?,?,?)').run(d.nome, d.telefone, d.email, hash, agora()).lastInsertRowid);
      auditar('cliente', 'cliente_cadastrado', 'Cliente ' + id);
      return novaSessao('cliente', id, ua);
    });
  }

  // ---------- Minha conta (todos os perfis) ----------
  const contaPublica = (u) => ({ tipo: u.tipo, nome: u.nome, login: u.login, papel: u.papel, papelNome: NOME_PAPEL[u.papel] || 'Cliente', areas: u.areas.map((a) => ({ id: a, nome: NOME_PAPEL[a] })),
    telefone: u.telefone, email: u.email, trocarSenha: u.trocar_senha, aceitaPin: u.tipo === 'equipe' && !u.perfis.includes('gestor') });
  function minhaConta(u) {
    const conta = { ...contaPublica(u), sessoes: q(`SELECT token, aparelho, criada_em, ultimo_uso FROM sessoes WHERE ${coluna(u)} = ? AND revogada = 0 AND expira_em > ? ORDER BY ultimo_uso DESC`).all(u.id, agora())
      .map((s) => ({ aparelho: s.aparelho || 'Aparelho', criada_em: s.criada_em, ultimo_uso: s.ultimo_uso, esta: s.token === u.sessao })) };
    if (u.tipo === 'equipe') return conta;
    return {
      ...conta,
      pedidos: q('SELECT * FROM pedidos WHERE cliente_id = ? ORDER BY id DESC LIMIT 30').all(u.id).map((p) => ({
        numero: num(p.id), criado_em: p.criado_em, total: p.total, local: p.canal === 'retirada' ? 'Retirada' : nomeMesa(p.mesa_id),
        situacao: p.status === 'cancelado' ? 'Cancelado' : p.status === 'pago' ? 'Pago' : 'Falta pagar', link: p.canal === 'retirada' ? '/retirada/' + p.codigo : null,
        itens: q('SELECT nome, qtd FROM itens WHERE pedido_id = ? ORDER BY id').all(p.id),
      })),
      reservas: q('SELECT codigo FROM reservas WHERE cliente_id = ? ORDER BY inicio DESC LIMIT 20').all(u.id).map((r) => api.verReserva(r.codigo)),
    };
  }
  const senhaAtual = (u) => (u.tipo === 'equipe' ? q('SELECT pin_hash AS h FROM equipe WHERE id = ?') : q('SELECT senha_hash AS h FROM clientes WHERE id = ?')).get(u.id).h;
  const outrasSessoes = (u) => Number(q(`UPDATE sessoes SET revogada = 1 WHERE ${coluna(u)} = ? AND token <> ? AND revogada = 0`).run(u.id, u.sessao).changes);
  function trocarSenha(u, { atual, nova }) {
    if (!confereHash(String(atual ?? '').slice(0, 72), senhaAtual(u))) throw new Falha(400, 'A senha atual não confere.');
    const { aceitaPin } = contaPublica(u);
    const s = validarSenha(nova, { aceitaPin });
    if (!s) throw new Falha(400, aceitaPin ? 'Use um PIN de 4 a 8 números ou uma senha de 8 caracteres ou mais.' : 'A nova senha precisa ter 8 caracteres ou mais.');
    if (s === String(atual)) throw new Falha(400, 'Escolha uma senha diferente da atual.');
    const hash = hashPin(s);
    return tx(() => {
      if (u.tipo === 'equipe') q('UPDATE equipe SET pin_hash = ?, trocar_senha = 0 WHERE id = ?').run(hash, u.id);
      else q('UPDATE clientes SET senha_hash = ?, trocar_senha = 0 WHERE id = ?').run(hash, u.id);
      const encerradas = outrasSessoes(u);
      auditar(quem(u), 'senha_trocada', objeto(u), { outrasSessoesEncerradas: encerradas });
      return { ok: true, encerradas, destino: destinoDe({ ...u, trocar_senha: false }) };
    });
  }
  const encerrarOutras = (u) => tx(() => { const encerradas = outrasSessoes(u); auditar(quem(u), 'outras_sessoes_encerradas', objeto(u), { quantidade: encerradas }); return { ok: true, encerradas }; });
  function soCliente(u) { if (u.tipo !== 'cliente') throw new Falha(403, 'Os dados da equipe são alterados pela gestão.'); }
  function editarConta(u, dados) {
    soCliente(u);
    const d = validarCliente(dados);
    return tx(() => { contatoLivre(d, u.id); q('UPDATE clientes SET nome = ?, telefone = ?, email = ? WHERE id = ?').run(d.nome, d.telefone, d.email, u.id); return { ok: true }; });
  }
  // Apaga nome e contatos da conta. As vendas ficam no financeiro, sem ligação com a conta.
  function excluirConta(u, { senha }) {
    soCliente(u);
    if (!confereHash(String(senha ?? '').slice(0, 72), senhaAtual(u))) throw new Falha(400, 'A senha não confere.');
    const hash = hashPin(crypto.randomBytes(16).toString('hex'));
    return tx(() => {
      q("UPDATE clientes SET nome = 'Conta excluída', telefone = NULL, email = NULL, senha_hash = ?, ativo = 0 WHERE id = ?").run(hash, u.id);
      q('UPDATE pedidos SET cliente_id = NULL WHERE cliente_id = ?').run(u.id);
      q('UPDATE reservas SET cliente_id = NULL WHERE cliente_id = ?').run(u.id);
      q('UPDATE sessoes SET revogada = 1 WHERE cliente_id = ?').run(u.id);
      auditar('cliente', 'cliente_excluido', objeto(u));
      return { ok: true };
    });
  }

  // ---------- Clientes vistos pela gestão ----------
  function listarClientes() {
    return q('SELECT id, nome, telefone, criado_em FROM clientes WHERE ativo = 1 ORDER BY nome LIMIT 500').all().map((c) => ({
      ...c, pedidos: q('SELECT COUNT(*) AS n FROM pedidos WHERE cliente_id = ?').get(c.id).n, reservas: q('SELECT COUNT(*) AS n FROM reservas WHERE cliente_id = ?').get(c.id).n,
    }));
  }
  // Sem serviço de mensagem contratado, a equipe entrega a senha provisória pessoalmente.
  function senhaProvisoria(usuario, id) {
    const c = q('SELECT id FROM clientes WHERE id = ? AND ativo = 1').get(Number(id));
    if (!c) throw new Falha(404, 'Cliente não encontrado.');
    const senha = String(crypto.randomInt(10000000, 100000000));
    const hash = hashPin(senha);
    return tx(() => {
      q('UPDATE clientes SET senha_hash = ?, trocar_senha = 1 WHERE id = ?').run(hash, c.id);
      q('UPDATE sessoes SET revogada = 1 WHERE cliente_id = ?').run(c.id);
      auditar(quemEquipe(usuario), 'cliente_senha_provisoria', 'Cliente ' + c.id);
      return { senha };
    });
  }

  return { entrar, usuarioDaSessao, exigirArea, exigirConta, sair, destinoDe, contaPublica, cadastrarCliente, minhaConta, trocarSenha, encerrarOutras, editarConta, excluirConta, listarClientes, senhaProvisoria, perfisDe };
};
Object.assign(module.exports, { NOME_PAPEL, validarSenha });
