'use strict';
// Cadastro de mesas e da equipe. Nada é apagado: mesas e pessoas são desativadas para preservar o histórico.
const crypto = require('node:crypto');
const { hashPin, normalizarLogin, loginLivre } = require('../db');
const { NOME_PAPEL: PAPEIS, validarSenha } = require('./acesso');

module.exports = function estabelecimento(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, ocupacaoAberta, api } = ctx;

  // ---------- Mesas ----------
  function listarMesas(base) {
    return q('SELECT * FROM mesas ORDER BY ativa DESC, evento_id IS NOT NULL, CAST(identificador AS INTEGER), identificador').all().map((m) => ({
      id: m.id, identificador: m.identificador, nome: 'Mesa ' + m.identificador, ambiente: m.ambiente, lugares: m.lugares, ativa: !!m.ativa, pode_unir: !!m.pode_unir,
      evento_id: m.evento_id, link: base + '/m/' + m.token, caminho: '/m/' + m.token, ocupada: !!ocupacaoAberta(m.id),
    }));
  }
  function validarMesa(d, parcial) {
    const out = {};
    if (!parcial || d.identificador !== undefined) {
      const i = String(d.identificador ?? '').trim();
      if (!/^[\p{L}\p{N} .-]{1,20}$/u.test(i)) throw new Falha(400, 'Identificador da mesa: use de 1 a 20 letras ou números (ex.: 09, Varanda 2).');
      out.identificador = /^\d$/.test(i) ? '0' + i : i;
    }
    if (!parcial || d.lugares !== undefined) {
      const l = Number(d.lugares);
      if (!Number.isInteger(l) || l < 1 || l > 40) throw new Falha(400, 'Capacidade deve ser de 1 a 40 lugares.');
      out.lugares = l;
    }
    if (d.ambiente !== undefined) {
      const a = String(d.ambiente ?? '').trim();
      if (a.length < 2 || a.length > 30) throw new Falha(400, 'Ambiente: use de 2 a 30 letras (ex.: Salão, Varanda).');
      out.ambiente = a;
    }
    if (d.pode_unir !== undefined) out.pode_unir = d.pode_unir ? 1 : 0;
    if (d.ativa !== undefined) out.ativa = d.ativa ? 1 : 0;
    return out;
  }
  function identificadorLivre(ident, exceto = 0) {
    if (q('SELECT id FROM mesas WHERE identificador = ? AND id <> ?').get(ident, exceto)) throw new Falha(409, `Já existe a Mesa ${ident}. Use outro identificador.`);
  }
  function criarMesa(usuario, dados, eventoId = null) {
    const d = validarMesa(dados, false);
    return tx(() => {
      identificadorLivre(d.identificador);
      const r = q('INSERT INTO mesas (token, lugares, identificador, ativa, pode_unir, evento_id, criada_em, ambiente) VALUES (?,?,?,?,?,?,?,?)')
        .run(crypto.randomBytes(9).toString('base64url'), d.lugares, d.identificador, d.ativa ?? 1, d.pode_unir ?? 1, eventoId, agora(), d.ambiente ?? (eventoId ? 'Evento' : 'Salão'));
      auditar(quemEquipe(usuario), 'mesa_criada', 'Mesa ' + d.identificador, { ...d, evento: eventoId });
      return { id: Number(r.lastInsertRowid) };
    });
  }
  function editarMesa(usuario, id, dados) {
    const d = validarMesa(dados, true);
    return tx(() => {
      const m = q('SELECT * FROM mesas WHERE id = ?').get(Number(id));
      if (!m) throw new Falha(404, 'Mesa não encontrada.');
      if (d.identificador) identificadorLivre(d.identificador, m.id);
      if (d.ativa === 0 && ocupacaoAberta(m.id)) throw new Falha(409, `A Mesa ${m.identificador} está ocupada. Libere a mesa antes de desativar.`);
      const campos = Object.keys(d);
      if (campos.length) q(`UPDATE mesas SET ${campos.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...campos.map((c) => d[c]), m.id);
      auditar(quemEquipe(usuario), 'mesa_alterada', 'Mesa ' + m.identificador, { antes: Object.fromEntries(campos.map((c) => [c, m[c]])), depois: d });
      return { ok: true };
    });
  }
  function novoLinkMesa(usuario, id) {
    return tx(() => {
      const m = q('SELECT * FROM mesas WHERE id = ?').get(Number(id));
      if (!m) throw new Falha(404, 'Mesa não encontrada.');
      q('UPDATE mesas SET token = ? WHERE id = ?').run(crypto.randomBytes(9).toString('base64url'), m.id);
      auditar(quemEquipe(usuario), 'mesa_novo_link', 'Mesa ' + m.identificador, 'link anterior invalidado');
      return { ok: true };
    });
  }

  // ---------- Equipe ----------
  function listarEquipe() {
    return q('SELECT id, nome, login, papel, trocar_senha, ativo, criado_em FROM equipe ORDER BY ativo DESC, papel, nome').all().map((e) => ({
      ...e, ativo: !!e.ativo, trocar_senha: !!e.trocar_senha, papel_nome: PAPEIS[e.papel], perfis: api.perfisDe(e.id),
      sessoes: q("SELECT COUNT(*) AS n FROM sessoes WHERE equipe_id = ? AND revogada = 0 AND expira_em > ?").get(e.id, agora()).n,
    }));
  }
  function validarPessoa(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) {
      const n = String(d.nome ?? '').trim();
      if (n.length < 2 || n.length > 40) throw new Falha(400, 'Nome deve ter de 2 a 40 caracteres.');
      out.nome = n;
    }
    if (!parcial || d.perfis !== undefined || d.papel !== undefined) {
      const lista = [...new Set(Array.isArray(d.perfis) ? d.perfis : [d.papel])];
      if (!lista.length || lista.some((p) => !Object.hasOwn(PAPEIS, p))) throw new Falha(400, 'Escolha pelo menos um perfil: gestão, caixa, garçom ou cozinha.');
      out.perfis = Object.keys(PAPEIS).filter((p) => lista.includes(p));
      // O perfil principal decide a tela que abre depois do login.
      out.papel = out.perfis.includes(d.papel) ? d.papel : out.perfis[0];
    }
    if (d.login !== undefined && String(d.login).trim() !== '') {
      const l = normalizarLogin(d.login);
      if (l.length < 2 || l.length > 30 || !/[a-z]/.test(l)) throw new Falha(400, 'Usuário: de 2 a 30 letras, números, ponto ou hífen.');
      out.login = l;
    }
    if (d.trocar_senha !== undefined) out.trocar_senha = d.trocar_senha ? 1 : 0;
    if (d.ativo !== undefined) out.ativo = d.ativo ? 1 : 0;
    return out;
  }
  function nomeLivre(nome, exceto = 0) {
    if (q('SELECT id FROM equipe WHERE lower(nome) = lower(?) AND id <> ?').get(nome, exceto)) throw new Falha(409, `Já existe alguém chamado ${nome}. Use um nome diferente (ex.: com sobrenome).`);
  }
  function hashDaSenha(senha, perfis) {
    const aceitaPin = !perfis.includes('gestor');
    const s = validarSenha(senha, { aceitaPin });
    if (!s) throw new Falha(400, aceitaPin ? 'Use um PIN de 4 a 8 números ou uma senha de 8 caracteres ou mais.' : 'A gestão precisa de uma senha de 8 caracteres ou mais.');
    return hashPin(s);
  }
  const loginOcupado = (l, exceto = 0) => !!q('SELECT 1 FROM equipe WHERE login = ? AND id <> ?').get(l, exceto);
  function gravarPerfis(id, perfis) {
    q('DELETE FROM equipe_perfis WHERE equipe_id = ?').run(id);
    for (const p of perfis) q('INSERT INTO equipe_perfis (equipe_id, papel) VALUES (?,?)').run(id, p);
  }
  const revogarDe = (id) => q('UPDATE sessoes SET revogada = 1 WHERE equipe_id = ? AND revogada = 0').run(id).changes;

  function criarPessoa(usuario, dados) {
    const d = validarPessoa(dados, false);
    const hash = hashDaSenha(dados.senha ?? dados.pin, d.perfis);
    return tx(() => {
      nomeLivre(d.nome);
      if (d.login && loginOcupado(d.login)) throw new Falha(409, `O usuário ${d.login} já existe.`);
      const login = d.login || loginLivre(d.nome, loginOcupado);
      const r = q('INSERT INTO equipe (nome, login, papel, pin_hash, trocar_senha, ativo, criado_em) VALUES (?,?,?,?,?,1,?)').run(d.nome, login, d.papel, hash, d.trocar_senha ?? 0, agora());
      const id = Number(r.lastInsertRowid);
      gravarPerfis(id, d.perfis);
      // Garçom contratado com turno aberto já ganha um caixa com fundo zero.
      const t = q('SELECT id FROM turnos WHERE fechado_em IS NULL').get();
      if (t && d.perfis.includes('garcom')) q('INSERT OR IGNORE INTO caixas (turno_id, garcom_id, fundo) VALUES (?,?,0)').run(t.id, id);
      auditar(quemEquipe(usuario), 'pessoa_criada', d.nome, { login, perfis: d.perfis });
      return { id, login };
    });
  }
  function editarPessoa(usuario, id, dados) {
    const d = validarPessoa(dados, true);
    return tx(() => {
      const e = q('SELECT * FROM equipe WHERE id = ?').get(Number(id));
      if (!e) throw new Falha(404, 'Pessoa não encontrada.');
      const antes = api.perfisDe(e.id);
      const perfis = d.perfis; delete d.perfis;
      const deixaGestao = d.ativo === 0 || (perfis && !perfis.includes('gestor'));
      if (e.id === usuario.id && deixaGestao) throw new Falha(409, 'Você não pode desativar ou tirar a gestão do seu próprio acesso.');
      if (d.nome) nomeLivre(d.nome, e.id);
      if (d.login && loginOcupado(d.login, e.id)) throw new Falha(409, `O usuário ${d.login} já existe.`);
      const outrasGestoras = q("SELECT COUNT(*) AS n FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel = 'gestor' AND e.ativo = 1 AND e.id <> ?").get(e.id).n;
      if (antes.includes('gestor') && deixaGestao && !outrasGestoras) throw new Falha(409, 'É preciso manter pelo menos uma pessoa ativa na gestão.');
      const senha = dados.senha ?? dados.pin;
      if (senha !== undefined && senha !== null && senha !== '') d.pin_hash = hashDaSenha(senha, perfis || antes);
      else if (perfis?.includes('gestor') && !antes.includes('gestor')) throw new Falha(400, 'Para dar acesso à gestão, defina também uma senha nova de 8 caracteres ou mais.');
      const mudouPerfis = !!perfis && perfis.slice().sort().join() !== antes.slice().sort().join();
      if (mudouPerfis) gravarPerfis(e.id, perfis);
      const campos = Object.keys(d);
      if (campos.length) q(`UPDATE equipe SET ${campos.map((c) => c + ' = ?').join(', ')} WHERE id = ?`).run(...campos.map((c) => d[c]), e.id);
      let revogadas = 0;
      if (d.ativo === 0 || ((mudouPerfis || d.pin_hash) && e.id !== usuario.id)) revogadas = revogarDe(e.id);
      const visivel = { ...d, ...(mudouPerfis ? { perfis } : {}) }; if (visivel.pin_hash) { delete visivel.pin_hash; visivel.senha = 'alterada'; }
      auditar(quemEquipe(usuario), 'pessoa_alterada', e.nome, { mudancas: visivel, sessoesRevogadas: revogadas });
      return { ok: true, sessoesRevogadas: revogadas };
    });
  }
  function revogarSessoes(usuario, id) {
    return tx(() => {
      const e = q('SELECT * FROM equipe WHERE id = ?').get(Number(id));
      if (!e) throw new Falha(404, 'Pessoa não encontrada.');
      const n = revogarDe(e.id);
      auditar(quemEquipe(usuario), 'sessoes_revogadas', e.nome, { quantidade: n });
      return { ok: true, revogadas: n };
    });
  }

  function auditoriaRecente(limite = 80) {
    return q('SELECT * FROM auditoria ORDER BY id DESC LIMIT ?').all(limite);
  }

  return { listarMesas, criarMesa, editarMesa, novoLinkMesa, listarEquipe, criarPessoa, editarPessoa, revogarSessoes, auditoriaRecente };
};
