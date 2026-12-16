'use strict';
// Reservas (com mesas unidas), eventos com mesas temporárias e políticas configuráveis.
// Horários de reserva são guardados em hora local do restaurante: 'AAAA-MM-DDTHH:MM'.
const crypto = require('node:crypto');

const pad = (n) => String(n).padStart(2, '0');
const local = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const somaMin = (s, m) => { const d = new Date(s); d.setMinutes(d.getMinutes() + m); return local(d); };
const horarioValido = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && !Number.isNaN(new Date(s).getTime());
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const codigoNovo = (n = 6) => Array.from(crypto.randomBytes(n), (b) => ALFABETO[b % ALFABETO.length]).join('');

// Políticas comerciais ainda em definição pela Luna: ficam aqui, editáveis pela gestão.
// `formato` muda só o campo na tela: dinheiro continua guardado em centavos.
const POLITICAS = {
  loja_nome: { grupo: 'loja', rotulo: 'Nome do restaurante', tipo: 'texto', max: 60, minimo: 2, padrao: 'Kamarote Luna' },
  loja_razao: { grupo: 'loja', rotulo: 'Razão social', tipo: 'texto', max: 100 },
  loja_documento: { grupo: 'loja', rotulo: 'CNPJ', tipo: 'texto', max: 18, digitos: [14] },
  loja_inscricao: { grupo: 'loja', rotulo: 'Inscrição estadual', tipo: 'texto', max: 20 },
  loja_telefone: { grupo: 'loja', rotulo: 'Telefone', tipo: 'texto', max: 20, digitos: [10, 11] },
  loja_email: { grupo: 'loja', rotulo: 'E-mail', tipo: 'texto', max: 120 },
  loja_endereco: { grupo: 'loja', rotulo: 'Endereço', tipo: 'texto', max: 140 },
  loja_cidade: { grupo: 'loja', rotulo: 'Cidade e estado', tipo: 'texto', max: 80 },
  loja_cep: { grupo: 'loja', rotulo: 'CEP', tipo: 'texto', max: 9, digitos: [8] },
  loja_horario: { grupo: 'loja', rotulo: 'Horário de funcionamento', tipo: 'texto', max: 120, dica: 'Aparece para o cliente na página inicial. Ex.: Terça a domingo, das 18h às 23h' },
  reserva_duracao_min: { grupo: 'reservas', rotulo: 'Duração de cada reserva (min)', tipo: 'int', min: 30, max: 480 },
  reserva_tolerancia_min: { grupo: 'reservas', rotulo: 'Tolerância de atraso (min)', tipo: 'int', min: 0, max: 120 },
  reserva_abertura: { grupo: 'reservas', rotulo: 'Primeiro horário de reserva', tipo: 'hora' },
  reserva_ultimo_horario: { grupo: 'reservas', rotulo: 'Último horário de reserva', tipo: 'hora' },
  reserva_max_mesas_unidas: { grupo: 'reservas', rotulo: 'Máximo de mesas unidas numa reserva', tipo: 'int', min: 1, max: 10 },
  reserva_valor_mesa_adicional: { grupo: 'reservas', rotulo: 'Valor por mesa adicional (R$)', tipo: 'int', formato: 'dinheiro', min: 0, max: 1000000, dica: 'Deixe 0,00 enquanto não houver cobrança.' },
  reserva_sinal: { grupo: 'reservas', rotulo: 'Sinal da reserva (R$)', tipo: 'int', formato: 'dinheiro', min: 0, max: 1000000, dica: 'Informado ao cliente. A cobrança depende do fornecedor de pagamento.' },
  retirada_ativa: { grupo: 'retirada', rotulo: 'Aceitar pedidos para retirar', tipo: 'bool' },
  retirada_minutos_base: { grupo: 'retirada', rotulo: 'Minutos de balcão', tipo: 'int', min: 0, max: 120 },
  retirada_minutos_por_item_na_fila: { grupo: 'retirada', rotulo: 'Minutos por item na fila da cozinha', tipo: 'int', min: 0, max: 60 },
  caixa_pode_conferir: { grupo: 'caixa', rotulo: 'O perfil Caixa pode conferir gavetas de outras pessoas', tipo: 'bool' },
};

module.exports = function reservas(ctx) {
  const { q, tx, auditar, quemEquipe, agora, Falha, config, configNum, nomeMesa, ganchos, ocupacaoAberta, garantirOcupacao, api } = ctx;
  const ATIVAS = "('confirmada','chegou')";

  // ---------- Políticas ----------
  function politicas() {
    return Object.entries(POLITICAS).map(([chave, p]) => ({ chave, ...p, valor: config(chave, p.padrao || '') }));
  }
  // Dados da casa que qualquer pessoa pode ver.
  function lojaPublica() {
    const v = (k) => config('loja_' + k, POLITICAS['loja_' + k].padrao || '');
    return { nome: v('nome'), telefone: v('telefone'), endereco: [v('endereco'), v('cidade')].filter(Boolean).join(', '), horario: v('horario') };
  }
  function salvarPoliticas(usuario, dados) {
    return tx(() => {
      const mudou = {};
      for (const [chave, v] of Object.entries(dados || {})) {
        const p = POLITICAS[chave];
        if (!p) throw new Falha(400, 'Configuração desconhecida: ' + chave);
        let valor;
        if (p.tipo === 'int') { valor = Number(v); if (!Number.isInteger(valor) || valor < p.min || valor > p.max) throw new Falha(400, `${p.rotulo}: use de ${p.min} a ${p.max}.`); }
        else if (p.tipo === 'hora') { valor = String(v); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(valor)) throw new Falha(400, `${p.rotulo}: use HH:MM.`); }
        else if (p.tipo === 'texto') {
          valor = String(v ?? '').replace(/\s+/g, ' ').trim();
          if (valor.length > p.max || valor.length < (p.minimo || 0)) throw new Falha(400, `${p.rotulo}: use ${p.minimo ? `de ${p.minimo} a` : 'até'} ${p.max} caracteres.`);
          if (valor && p.digitos && !p.digitos.includes(valor.replace(/\D/g, '').length)) throw new Falha(400, `${p.rotulo}: use ${p.digitos.join(' ou ')} números.`);
          if (valor && chave === 'loja_email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) throw new Falha(400, 'E-mail: confira o endereço.');
        } else valor = v ? 1 : 0;
        const antes = config(chave, p.padrao || '');
        if (String(antes) !== String(valor)) { q('INSERT INTO config (chave, valor) VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor').run(chave, String(valor)); mudou[chave] = { antes, depois: valor }; }
      }
      if (Object.keys(mudou).length) auditar(quemEquipe(usuario), 'politicas_alteradas', 'configuração', mudou);
      return { ok: true, alteradas: Object.keys(mudou).length };
    });
  }
  function configPublica() {
    return {
      abertura: config('reserva_abertura'), ultimo: config('reserva_ultimo_horario'), duracao: configNum('reserva_duracao_min'),
      tolerancia: configNum('reserva_tolerancia_min'), sinal: configNum('reserva_sinal'), valorMesaAdicional: configNum('reserva_valor_mesa_adicional'),
      maxPessoas: capacidadeMaxima(), agora: local(),
    };
  }

  // ---------- Eventos ----------
  function validarEvento(d, parcial) {
    const out = {};
    if (!parcial || d.nome !== undefined) { const n = String(d.nome || '').trim(); if (n.length < 2 || n.length > 60) throw new Falha(400, 'Nome do evento: de 2 a 60 caracteres.'); out.nome = n; }
    if (!parcial || d.inicio !== undefined) { if (!horarioValido(d.inicio)) throw new Falha(400, 'Informe o início do evento.'); out.inicio = d.inicio; }
    if (!parcial || d.fim !== undefined) { if (!horarioValido(d.fim)) throw new Falha(400, 'Informe o fim do evento.'); out.fim = d.fim; }
    return out;
  }
  function criarEvento(usuario, dados) {
    const d = validarEvento(dados, false);
    if (d.fim <= d.inicio) throw new Falha(400, 'O fim do evento precisa ser depois do início.');
    return tx(() => {
      const r = q('INSERT INTO eventos (nome, inicio, fim, ativo, criado_em, criado_por) VALUES (?,?,?,1,?,?)').run(d.nome, d.inicio, d.fim, agora(), usuario.id);
      auditar(quemEquipe(usuario), 'evento_criado', d.nome, d);
      return { id: Number(r.lastInsertRowid) };
    });
  }
  function editarEvento(usuario, id, dados) {
    const d = validarEvento(dados, true);
    return tx(() => {
      const e = q('SELECT * FROM eventos WHERE id = ?').get(Number(id));
      if (!e) throw new Falha(404, 'Evento não encontrado.');
      const novo = { ...e, ...d };
      if (novo.fim <= novo.inicio) throw new Falha(400, 'O fim do evento precisa ser depois do início.');
      if (dados.ativo !== undefined) novo.ativo = dados.ativo ? 1 : 0;
      if (!novo.ativo) {
        // Encerrar o evento desativa as mesas temporárias (as ocupadas precisam ser liberadas antes).
        const mesas = q('SELECT * FROM mesas WHERE evento_id = ? AND ativa = 1').all(e.id);
        const ocupadas = mesas.filter((m) => ocupacaoAberta(m.id));
        if (ocupadas.length) throw new Falha(409, `Libere ${ocupadas.map((m) => nomeMesa(m.id)).join(', ')} antes de encerrar o evento.`);
        q('UPDATE mesas SET ativa = 0 WHERE evento_id = ?').run(e.id);
      }
      q('UPDATE eventos SET nome = ?, inicio = ?, fim = ?, ativo = ? WHERE id = ?').run(novo.nome, novo.inicio, novo.fim, novo.ativo, e.id);
      auditar(quemEquipe(usuario), novo.ativo ? 'evento_alterado' : 'evento_encerrado', e.nome, d);
      return { ok: true };
    });
  }
  function mesaDeEvento(usuario, eventoId, dados) {
    const e = q('SELECT * FROM eventos WHERE id = ?').get(Number(eventoId));
    if (!e || !e.ativo) throw new Falha(404, 'Evento não encontrado ou encerrado.');
    return api.criarMesa(usuario, { pode_unir: true, ...dados }, e.id);
  }
  function listarEventos() {
    return q('SELECT * FROM eventos ORDER BY ativo DESC, inicio DESC LIMIT 50').all().map((e) => ({
      ...e, ativo: !!e.ativo, emAndamento: !!e.ativo && e.inicio <= local() && local() < e.fim,
      mesas: q('SELECT id, identificador, lugares, ativa FROM mesas WHERE evento_id = ? ORDER BY identificador').all(e.id).map((m) => ({ ...m, nome: nomeMesa(m.id), ativa: !!m.ativa })),
    }));
  }
  // Mesa de evento só vale dentro da janela do evento.
  function mesaValeNoHorario(m, inicio, fim) {
    if (!m.evento_id) return true;
    const e = q('SELECT * FROM eventos WHERE id = ?').get(m.evento_id);
    return !!e && !!e.ativo && e.inicio <= inicio && fim <= e.fim;
  }
  const mesaNoSalaoAgora = (m) => m.ativa && (!m.evento_id || mesaValeNoHorario(m, local(), local()));

  // ---------- Reservas ----------
  function capacidadeMaxima() {
    const max = configNum('reserva_max_mesas_unidas', 4);
    const unir = q('SELECT lugares FROM mesas WHERE ativa = 1 AND pode_unir = 1 AND evento_id IS NULL ORDER BY lugares DESC LIMIT ?').all(max).reduce((a, m) => a + m.lugares, 0);
    const maior = q('SELECT MAX(lugares) AS l FROM mesas WHERE ativa = 1 AND evento_id IS NULL').get().l || 0;
    return Math.max(unir, maior);
  }
  function mesasLivres(inicio, fim, excetoReserva = 0) {
    const tomadas = new Set(q(`SELECT rm.mesa_id FROM reserva_mesas rm JOIN reservas r ON r.id = rm.reserva_id
      WHERE r.status IN ${ATIVAS} AND r.id <> ? AND r.inicio < ? AND r.fim > ?`).all(excetoReserva, fim, inicio).map((x) => x.mesa_id));
    return q('SELECT * FROM mesas WHERE ativa = 1').all().filter((m) => !tomadas.has(m.id) && mesaValeNoHorario(m, inicio, fim));
  }
  // Escolhe a menor mesa que comporta o grupo; se nenhuma serve, une o menor número de mesas
  // (que podem ser unidas) com a menor sobra de lugares.
  function escolherMesas(livres, pessoas) {
    const sozinha = livres.filter((m) => m.lugares >= pessoas).sort((a, b) => a.lugares - b.lugares || a.id - b.id)[0];
    if (sozinha) return [sozinha];
    const max = configNum('reserva_max_mesas_unidas', 4);
    const unir = livres.filter((m) => m.pode_unir).sort((a, b) => b.lugares - a.lugares || a.id - b.id).slice(0, 24);
    for (let k = 2; k <= Math.min(max, unir.length); k++) {
      let melhor = null;
      const comb = (ini, esc, soma) => {
        if (esc.length === k) { if (soma >= pessoas && (!melhor || soma < melhor.soma)) melhor = { soma, mesas: [...esc] }; return; }
        for (let i = ini; i < unir.length; i++) { esc.push(unir[i]); comb(i + 1, esc, soma + unir[i].lugares); esc.pop(); }
      };
      comb(0, [], 0);
      if (melhor) return melhor.mesas;
    }
    return null;
  }
  function validarReserva(d, equipe) {
    const nome = String(d.nome || '').trim();
    if (nome.length < 2 || nome.length > 60) throw new Falha(400, 'Informe o nome para a reserva.');
    const telefone = String(d.telefone || '').replace(/\D/g, '');
    if (!equipe && (telefone.length < 10 || telefone.length > 13)) throw new Falha(400, 'Informe um telefone com DDD.');
    const pessoas = Number(d.pessoas);
    if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 80) throw new Falha(400, 'Informe quantas pessoas.');
    if (!horarioValido(d.inicio)) throw new Falha(400, 'Escolha dia e horário.');
    const hhmm = d.inicio.slice(11);
    const ab = config('reserva_abertura'), ult = config('reserva_ultimo_horario');
    const dentro = ab <= ult ? hhmm >= ab && hhmm <= ult : hhmm >= ab || hhmm <= ult;
    if (!dentro && !equipe) throw new Falha(400, `Reservas de ${ab} a ${ult}.`);
    if (d.inicio < somaMin(local(), -5)) throw new Falha(400, 'Esse horário já passou.');
    if (d.inicio > somaMin(local(), 60 * 24 * 90)) throw new Falha(400, 'Reservas com até 90 dias de antecedência.');
    return { nome, telefone, pessoas, inicio: d.inicio, observacao: String(d.observacao || '').slice(0, 200) };
  }
  function sugestoes(pessoas, inicio, duracao) {
    const out = [];
    for (const delta of [-30, 30, -60, 60, 90, -90]) {
      const ini = somaMin(inicio, delta);
      if (ini < local()) continue;
      const hhmm = ini.slice(11);
      if (hhmm < config('reserva_abertura') || hhmm > config('reserva_ultimo_horario')) continue;
      if (escolherMesas(mesasLivres(ini, somaMin(ini, duracao)), pessoas)) out.push(ini);
      if (out.length === 3) break;
    }
    return out.sort();
  }
  // Horários do dia, de meia em meia hora, com a disponibilidade para o tamanho do grupo.
  function disponibilidade(dia, pessoas) {
    if (!horarioValido(dia + 'T00:00')) throw new Falha(400, 'Escolha um dia.');
    const n = Number(pessoas);
    if (!Number.isInteger(n) || n < 1 || n > 80) throw new Falha(400, 'Informe quantas pessoas.');
    const duracao = configNum('reserva_duracao_min', 120), limite = somaMin(local(), 60 * 24 * 90);
    const ab = config('reserva_abertura'), ult = config('reserva_ultimo_horario');
    const fim = ab <= ult ? `${dia}T${ult}` : somaMin(`${dia}T${ult}`, 1440);
    const horarios = [];
    for (let ini = `${dia}T${ab}`; ini <= fim; ini = somaMin(ini, 30)) {
      const passou = ini < local() || ini > limite;
      const mesas = passou ? null : escolherMesas(mesasLivres(ini, somaMin(ini, duracao)), n);
      horarios.push({ inicio: ini, hora: ini.slice(11), livre: !!mesas, passou, unidas: !!mesas && mesas.length > 1 });
    }
    return { dia, pessoas: n, horarios };
  }
  function criarReserva(dados, usuario = null, clienteId = null) {
    const d = validarReserva(dados, !!usuario);
    const idem = dados.idem ? String(dados.idem).slice(0, 80) : null;
    return tx(() => {
      if (idem) { const rep = q('SELECT codigo FROM reservas WHERE idem = ?').get(idem); if (rep) return { ...verReserva(rep.codigo), repetida: true }; }
      const duracao = configNum('reserva_duracao_min', 120);
      const fim = somaMin(d.inicio, duracao);
      // BEGIN IMMEDIATE: duas solicitações ao mesmo tempo não pegam a mesma mesa.
      const mesas = escolherMesas(mesasLivres(d.inicio, fim), d.pessoas);
      if (!mesas) {
        const alt = sugestoes(d.pessoas, d.inicio, duracao);
        throw Object.assign(new Falha(409, `Não há mesas para ${d.pessoas} pessoa(s) nesse horário.` + (alt.length ? ` Horários livres: ${alt.map((h) => h.slice(11)).join(', ')}.` : ' Tente outro dia.')), { sugestoes: alt });
      }
      const adicionais = mesas.length - 1;
      const valor = adicionais * configNum('reserva_valor_mesa_adicional', 0);
      let codigo;
      do codigo = codigoNovo(); while (q('SELECT 1 FROM reservas WHERE codigo = ?').get(codigo));
      const r = q(`INSERT INTO reservas (codigo, nome, telefone, pessoas, inicio, fim, status, observacao, origem, mesas_adicionais, valor_adicional, idem, criado_em, criado_por, cliente_id)
        VALUES (?,?,?,?,?,?, 'confirmada', ?,?,?,?,?,?,?,?)`).run(codigo, d.nome, d.telefone, d.pessoas, d.inicio, fim, d.observacao, usuario ? 'equipe' : 'cliente', adicionais, valor, idem, agora(), usuario?.id ?? null, clienteId);
      const rid = Number(r.lastInsertRowid);
      for (const m of mesas) q('INSERT INTO reserva_mesas (reserva_id, mesa_id) VALUES (?,?)').run(rid, m.id);
      auditar(usuario ? quemEquipe(usuario) : 'cliente', 'reserva_criada', 'Reserva ' + codigo, { pessoas: d.pessoas, inicio: d.inicio, mesas: mesas.map((m) => m.identificador) });
      return { ...verReserva(codigo), repetida: false };
    });
  }
  function mesasDaReserva(rid) {
    return q('SELECT m.id, m.identificador, m.lugares FROM reserva_mesas rm JOIN mesas m ON m.id = rm.mesa_id WHERE rm.reserva_id = ? ORDER BY m.identificador').all(rid)
      .map((m) => ({ ...m, nome: nomeMesa(m.id) }));
  }
  function descrever(r) {
    const mesas = mesasDaReserva(r.id);
    return { id: r.id, codigo: r.codigo, nome: r.nome, telefone: r.telefone, pessoas: r.pessoas, inicio: r.inicio, fim: r.fim, status: r.status, observacao: r.observacao, origem: r.origem,
      mesas, unidas: mesas.length > 1, mesas_adicionais: r.mesas_adicionais, valor_adicional: r.valor_adicional,
      tolerancia_ate: somaMin(r.inicio, configNum('reserva_tolerancia_min', 15)), atrasada: r.status === 'confirmada' && local() > somaMin(r.inicio, configNum('reserva_tolerancia_min', 15)),
      atualizado_em: r.atualizado_em, atualizado_por: r.atualizado_por ? q('SELECT nome FROM equipe WHERE id = ?').get(r.atualizado_por)?.nome : null };
  }
  function verReserva(codigo) {
    const r = q('SELECT * FROM reservas WHERE codigo = ?').get(String(codigo || '').toUpperCase());
    if (!r) throw new Falha(404, 'Reserva não encontrada. Confira o código.');
    const d = descrever(r);
    // O cliente não precisa ver o telefone completo nem quem alterou.
    return { ...d, telefone: d.telefone ? '•••• ' + d.telefone.slice(-4) : '', atualizado_por: undefined, sinal: configNum('reserva_sinal', 0) };
  }
  function cancelarReservaCliente(codigo) {
    return tx(() => {
      const r = q('SELECT * FROM reservas WHERE codigo = ?').get(String(codigo || '').toUpperCase());
      if (!r) throw new Falha(404, 'Reserva não encontrada.');
      if (r.status === 'cancelada') return { ok: true, repetido: true };
      if (r.status !== 'confirmada') throw new Falha(409, 'Esta reserva não pode mais ser cancelada pelo link. Fale com o restaurante.');
      q("UPDATE reservas SET status = 'cancelada', atualizado_em = ? WHERE id = ?").run(agora(), r.id);
      auditar('cliente', 'reserva_cancelada', 'Reserva ' + r.codigo);
      return { ok: true };
    });
  }
  const TRANS = { chegou: ['confirmada'], nao_compareceu: ['confirmada'], cancelada: ['confirmada'], concluida: ['chegou'] };
  function mudarReserva(usuario, id, status) {
    return tx(() => {
      const r = q('SELECT * FROM reservas WHERE id = ?').get(Number(id));
      if (!r) throw new Falha(404, 'Reserva não encontrada.');
      if (r.status === status) return { ok: true, repetido: true };
      if (!TRANS[status]?.includes(r.status)) throw new Falha(409, 'Esta reserva já mudou de situação. A tela foi atualizada.');
      if (status === 'nao_compareceu' && local() < r.inicio) throw new Falha(409, 'Só dá para marcar falta depois do horário da reserva.');
      const mesas = mesasDaReserva(r.id);
      if (status === 'chegou') {
        const ocupadas = mesas.filter((m) => ocupacaoAberta(m.id));
        if (ocupadas.length) throw new Falha(409, `${ocupadas.map((m) => m.nome).join(', ')} ainda está ocupada. Libere antes de sentar a reserva.`);
        for (const m of mesas) garantirOcupacao(m.id);
      }
      q('UPDATE reservas SET status = ?, atualizado_em = ?, atualizado_por = ? WHERE id = ?').run(status, agora(), usuario.id, r.id);
      auditar(quemEquipe(usuario), 'reserva_' + status, 'Reserva ' + r.codigo, { mesas: mesas.map((m) => m.identificador) });
      return { ok: true };
    });
  }
  function editarReserva(usuario, id, dados) {
    return tx(() => {
      const r = q('SELECT * FROM reservas WHERE id = ?').get(Number(id));
      if (!r) throw new Falha(404, 'Reserva não encontrada.');
      if (r.status !== 'confirmada') throw new Falha(409, 'Só reservas confirmadas podem ser alteradas.');
      const d = validarReserva({ nome: r.nome, telefone: r.telefone, observacao: r.observacao, ...dados, pessoas: dados.pessoas ?? r.pessoas, inicio: dados.inicio ?? r.inicio }, true);
      const fim = somaMin(d.inicio, configNum('reserva_duracao_min', 120));
      const mesas = escolherMesas(mesasLivres(d.inicio, fim, r.id), d.pessoas);
      if (!mesas) throw new Falha(409, `Não há mesas para ${d.pessoas} pessoa(s) nesse horário. A reserva continua como estava.`);
      q('UPDATE reservas SET nome = ?, telefone = ?, pessoas = ?, inicio = ?, fim = ?, observacao = ?, mesas_adicionais = ?, valor_adicional = ?, atualizado_em = ?, atualizado_por = ? WHERE id = ?')
        .run(d.nome, d.telefone, d.pessoas, d.inicio, fim, d.observacao, mesas.length - 1, (mesas.length - 1) * configNum('reserva_valor_mesa_adicional', 0), agora(), usuario.id, r.id);
      q('DELETE FROM reserva_mesas WHERE reserva_id = ?').run(r.id);
      for (const m of mesas) q('INSERT INTO reserva_mesas (reserva_id, mesa_id) VALUES (?,?)').run(r.id, m.id);
      auditar(quemEquipe(usuario), 'reserva_alterada', 'Reserva ' + r.codigo, { antes: { pessoas: r.pessoas, inicio: r.inicio }, depois: { pessoas: d.pessoas, inicio: d.inicio }, mesas: mesas.map((m) => m.identificador) });
      return { ok: true };
    });
  }
  function listarReservas(dia) {
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(dia || '')) ? dia : local().slice(0, 10);
    const mesas = q('SELECT * FROM mesas WHERE ativa = 1 ORDER BY evento_id IS NOT NULL, ambiente, CAST(identificador AS INTEGER), identificador').all()
      .filter((m) => !m.evento_id || q('SELECT 1 FROM eventos WHERE id = ? AND ativo = 1 AND substr(inicio,1,10) <= ? AND substr(fim,1,10) >= ?').get(m.evento_id, d, d))
      .map((m) => ({ id: m.id, nome: nomeMesa(m.id), lugares: m.lugares, ambiente: m.ambiente }));
    return { dia: d, abertura: config('reserva_abertura'), ultimo: config('reserva_ultimo_horario'), duracao: configNum('reserva_duracao_min', 120), agora: local(), mesas, reservas: q("SELECT * FROM reservas WHERE substr(inicio, 1, 10) = ? ORDER BY inicio, id").all(d).map(descrever) };
  }
  // Para o salão: reservas de hoje que ainda vão chegar ou estão sentadas, por mesa.
  function reservasDoSalao() {
    const hoje = local().slice(0, 10);
    return q(`SELECT * FROM reservas WHERE status IN ${ATIVAS} AND substr(inicio, 1, 10) = ? ORDER BY inicio`).all(hoje).map(descrever);
  }

  // Liberar a última mesa de uma reserva sentada conclui a reserva.
  ganchos.liberacao.push((mesaId) => {
    for (const r of q("SELECT r.* FROM reservas r JOIN reserva_mesas rm ON rm.reserva_id = r.id WHERE rm.mesa_id = ? AND r.status = 'chegou'").all(mesaId)) {
      if (mesasDaReserva(r.id).every((m) => !ocupacaoAberta(m.id))) {
        q("UPDATE reservas SET status = 'concluida', atualizado_em = ? WHERE id = ?").run(agora(), r.id);
        auditar('sistema', 'reserva_concluida', 'Reserva ' + r.codigo);
      }
    }
  });

  return { politicas, salvarPoliticas, lojaPublica, configPublica, criarEvento, editarEvento, mesaDeEvento, listarEventos, mesaNoSalaoAgora,
    disponibilidade, criarReserva, verReserva, cancelarReservaCliente, mudarReserva, editarReserva, listarReservas, reservasDoSalao, horaLocal: local, somaMin };
};
module.exports.local = local;
module.exports.somaMin = somaMin;
