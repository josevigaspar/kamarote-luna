'use strict';
// Servidor HTTP sem dependências externas. Uso: node src/server.js
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { abrir } = require('./db');
const { criarRegras, Falha } = require('./regras');
const { qrSVG } = require('./qr');
const { gravarCopia, listarCopias } = require('./copias');

const VERSAO = require('../package.json').version;

function iniciar({ porta = 3000, arquivo, ambiente = 'principal', host = '0.0.0.0', silencioso = false } = {}) {
  const db = abrir(arquivo);
  let versao = Date.now();
  const ouvintes = new Set();
  const avisar = () => {
    versao++;
    for (const res of ouvintes) res.write(`data: ${versao}\n\n`);
  };
  const r = criarRegras(db, avisar);
  const PUB = path.join(__dirname, '..', 'public');
  const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
  const PAGINAS = { '/reservar': 'reservar.html', '/retirada': 'retirada.html', '/': 'index.html', '/entrar': 'entrar.html', '/conta': 'conta.html' };
  const AREAS = ['gestor', 'caixa', 'garcom', 'cozinha'];

  const cookies = (req) => Object.fromEntries(String(req.headers.cookie || '').split(';').map((c) => c.trim().split('=')).filter((p) => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));
  const setCookie = (res, nome, valor, maxAge) => {
    const atual = res.getHeader('Set-Cookie') || [];
    res.setHeader('Set-Cookie', [...atual, `${nome}=${encodeURIComponent(valor)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`]);
  };
  function seguranca(res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'");
  }
  function json(res, status, corpo) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(corpo));
  }
  function arquivoEstatico(res, nome) {
    const alvo = path.normalize(path.join(PUB, nome));
    if (!alvo.startsWith(PUB)) return json(res, 404, { erro: 'Não encontrado.' });
    fs.readFile(alvo, (err, dados) => {
      if (err) return json(res, 404, { erro: 'Não encontrado.' });
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(alvo)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(dados);
    });
  }
  // Folha para imprimir: um cartão por mesa ativa com o QR do link da mesa.
  function paginaQR(req, res) {
    try { exigirEquipe(req, 'gestor'); } catch { return irPara(res, '/entrar?voltar=' + encodeURIComponent('/gestor/qr')); }
    const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
    const porta_ = servidor.address().port;
    const opcoes = process.env.KL_ENDERECO ? [process.env.KL_ENDERECO] : [...ips.map((ip) => `http://${ip}:${porta_}`), `http://localhost:${porta_}`];
    const pedido = new URL(req.url, 'http://x').searchParams.get('base');
    const base = opcoes.includes(pedido) ? pedido : opcoes[0];
    const so = new URL(req.url, 'http://x').searchParams.get('mesa');
    const mesas = db.prepare("SELECT m.*, e.nome AS evento FROM mesas m LEFT JOIN eventos e ON e.id = m.evento_id WHERE m.ativa = 1 ORDER BY m.evento_id IS NOT NULL, CAST(m.identificador AS INTEGER), m.identificador").all().filter((m) => !so || String(m.id) === so);
    const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const nome = (m) => 'Mesa ' + m.identificador;
    const cartoes = mesas.map((m) => `<article class="qr-cartao"><img class="qr-logo" src="/static/kamarote-luna.png" alt="" width="64" height="64"><h2>${esc(nome(m))}</h2>${m.evento ? `<p class="qr-evento">${esc(m.evento)}</p>` : ''}
      <div class="qr-codigo">${qrSVG(base + '/m/' + m.token, { escala: 6 })}</div><p class="qr-chamada">Aponte a câmera para ver o cardápio, pedir e pagar</p><p class="qr-link">${esc(base)}/m/${esc(m.token)}</p></article>`).join('');
    seguranca(res);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>QR das mesas · Kamarote Luna</title><link rel="stylesheet" href="/static/estilo.css"></head>
<body class="pagina-qr"><header class="topo nao-imprimir"><a class="marca" href="/gestor"><img class="marca-logo" src="/static/kamarote-luna.png" alt="" width="40" height="40">Kamarote Luna</a></header>
<main class="conteudo"><div class="painel nao-imprimir"><h1>QR das mesas</h1><p class="sub">${mesas.length} mesa(s) ativa(s). Os celulares dos clientes precisam estar na mesma rede do endereço escolhido. Ao gerar um novo link da mesa (Gestão, Mesas), o QR antigo deixa de funcionar e é preciso reimprimir.</p>
<form method="get" class="filtro-dia" action="/gestor/qr"><label>Endereço no QR<select name="base">${opcoes.map((o) => `<option ${o === base ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label><button type="submit">Atualizar</button><button type="button" class="primario" id="imprimir">Imprimir</button></form>
${ambiente !== 'principal' ? '<p class="selo alerta">Ambiente de ensaio: estes QR apontam para o ensaio.</p>' : ''}</div>
<section class="qr-grade">${cartoes || '<p class="vazio">Nenhuma mesa ativa.</p>'}</section></main><script src="/static/qr-imprimir.js"></script></body></html>`);
  }
  function lerCorpo(req) {
    return new Promise((ok, falha) => {
      if (req.method === 'GET') return ok({});
      const tipo = String(req.headers['content-type'] || '');
      const vazio = !req.headers['content-length'] || req.headers['content-length'] === '0';
      if (!tipo.startsWith('application/json')) return vazio && !tipo ? ok({}) : falha(new Falha(415, 'Envie JSON.'));
      let bruto = '';
      req.on('data', (c) => { bruto += c; if (bruto.length > 50000) { falha(new Falha(413, 'Envio grande demais.')); req.destroy(); } });
      req.on('end', () => { try { ok(bruto ? JSON.parse(bruto) : {}); } catch { falha(new Falha(400, 'JSON inválido.')); } });
    });
  }
  const irPara = (res, destino) => { res.writeHead(302, { Location: destino }); res.end(); };
  const tokenDe = (req) => cookies(req).kl_sessao;
  const exigirEquipe = (req, papel) => r.exigirArea(tokenDe(req), papel);
  const contaDe = (req) => r.exigirConta(tokenDe(req));
  // Cliente com conta que faz pedido ou reserva: o registro fica ligado à conta dele.
  const clienteLogado = (req) => { const u = r.usuarioDaSessao(tokenDe(req)); return u?.tipo === 'cliente' ? u.id : null; };
  const dispositivo = (req) => ({ ip: req.socket.remoteAddress || '', ua: String(req.headers['user-agent'] || '').slice(0, 300) });
  function abrirSessao(req, res, s) {
    // Trocar de pessoa no mesmo aparelho encerra a sessão anterior.
    if (tokenDe(req)) r.sair(tokenDe(req));
    setCookie(res, 'kl_sessao', s.token, s.segundos);
    return { usuario: r.contaPublica(s.usuario), destino: s.destino };
  }
  function clienteDe(req, res) {
    const s = r.sessaoCliente(cookies(req).kl_cliente);
    if (s.nova) setCookie(res, 'kl_cliente', s.token, 24 * 3600);
    return s.token;
  }

  // Rotas da API: [método, padrão, manipulador(ctx)]
  const rotas = [];
  const rota = (metodo, padrao, fn) => rotas.push([metodo, new RegExp('^' + padrao.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn]);

  rota('GET', '/api/info', () => ({ ambiente, pagamentos: 'teste', versao: VERSAO, loja: r.lojaPublica() }));

  // Acesso: uma entrada só para a equipe e para os clientes
  rota('POST', '/api/entrar', ({ req, res, corpo }) => {
    const s = r.entrar(corpo, dispositivo(req));
    const curta = s.usuario.areas.includes('gestor') && String(corpo.senha).length < 8;
    return { ...abrirSessao(req, res, s), senhaCurta: curta };
  });
  rota('POST', '/api/cadastro', ({ req, res, corpo }) => abrirSessao(req, res, r.cadastrarCliente(corpo, dispositivo(req))));
  rota('POST', '/api/sair', ({ req, res }) => { r.sair(tokenDe(req)); setCookie(res, 'kl_sessao', '', 0); return { ok: true }; });
  rota('GET', '/api/eu', ({ req }) => { const u = r.usuarioDaSessao(tokenDe(req)); return { usuario: u ? r.contaPublica(u) : null }; });
  rota('GET', '/api/conta', ({ req }) => r.minhaConta(contaDe(req)));
  rota('PATCH', '/api/conta', ({ req, corpo }) => r.editarConta(contaDe(req), corpo));
  rota('POST', '/api/conta/senha', ({ req, corpo }) => r.trocarSenha(contaDe(req), corpo));
  rota('POST', '/api/conta/sessoes/encerrar', ({ req }) => r.encerrarOutras(contaDe(req)));
  rota('POST', '/api/conta/excluir', ({ req, res, corpo }) => { const x = r.excluirConta(contaDe(req), corpo); setCookie(res, 'kl_sessao', '', 0); return x; });

  // Cliente
  rota('GET', '/api/mesa/:token', ({ req, res, p }) => r.visaoCliente(clienteDe(req, res), p.token));
  rota('POST', '/api/mesa/:token/pedidos', ({ req, res, p, corpo }) => r.criarPedido(clienteDe(req, res), p.token, corpo, clienteLogado(req)));
  rota('POST', '/api/mesa/:token/pedidos/:id/pix', ({ req, res, p, corpo }) => r.criarPix(clienteDe(req, res), p.token, p.id, corpo));
  rota('POST', '/api/mesa/:token/pedidos/:id/pix/cancelar', ({ req, res, p }) => r.cancelarPix(clienteDe(req, res), p.token, p.id));
  rota('POST', '/api/mesa/:token/chamados', ({ req, res, p, corpo }) => r.chamarGarcom(clienteDe(req, res), p.token, corpo));
  // Provedor de pagamento SIMULADO. Nenhum dinheiro real circula aqui.
  for (const meio of ['pix', 'cartao']) {
    rota('POST', `/api/provedor-teste/${meio}/:ref/confirmar`, ({ p }) => r.confirmarPixTeste(p.ref));
    rota('POST', `/api/provedor-teste/${meio}/:ref/recusar`, ({ p }) => r.recusarTeste(p.ref));
  }

  // Reservas e retirada (público)
  rota('GET', '/api/reservas/config', () => r.configPublica());
  rota('GET', '/api/reservas/disponibilidade', ({ url }) => r.disponibilidade(url.searchParams.get('dia'), url.searchParams.get('pessoas')));
  rota('POST', '/api/reservas', ({ req, corpo }) => r.criarReserva(corpo, null, clienteLogado(req)));
  rota('GET', '/api/reservas/:codigo', ({ p }) => r.verReserva(p.codigo));
  rota('POST', '/api/reservas/:codigo/cancelar', ({ p }) => r.cancelarReservaCliente(p.codigo));
  rota('GET', '/api/retirada', () => r.infoRetirada());
  rota('POST', '/api/retirada/pedidos', ({ req, res, corpo }) => r.criarRetirada(clienteDe(req, res), corpo, null, clienteLogado(req)));
  rota('GET', '/api/retirada/:codigo', ({ p }) => r.verRetirada(p.codigo));
  rota('POST', '/api/retirada/:codigo/pix', ({ p, corpo }) => r.pixRetirada(p.codigo, corpo));
  rota('POST', '/api/retirada/:codigo/pix/cancelar', ({ p }) => r.cancelarPixRetirada(p.codigo));

  // Recebimentos e balcão: as mesmas regras para garçom e caixa
  for (const a of ['garcom', 'caixa']) {
    rota('POST', `/api/${a}/pedidos/:id/dinheiro`, ({ req, p, corpo }) => r.receberDinheiro(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/pedidos/:id/cartao`, ({ req, p, corpo }) => r.receberCartao(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/pedidos/:id/pix`, ({ req, p, corpo }) => r.criarPixGarcom(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/pedidos/:id/pix/cancelar`, ({ req, p }) => r.cancelarPixGarcom(exigirEquipe(req, a), p.id));
    rota('POST', `/api/${a}/pedidos/:id/cancelar`, ({ req, p }) => r.cancelarPedido(exigirEquipe(req, a), p.id));
    rota('POST', `/api/${a}/caixa/contar`, ({ req, corpo }) => r.contarCaixa(exigirEquipe(req, a), null, corpo.contado));
    rota('POST', `/api/${a}/retirada`, ({ req, corpo }) => r.criarRetiradaEquipe(exigirEquipe(req, a), corpo));
    rota('POST', `/api/${a}/retirada/:id/previsao`, ({ req, p, corpo }) => r.ajustarPrevisao(exigirEquipe(req, a), p.id, corpo));
    rota('POST', `/api/${a}/retirada/:id/entregar`, ({ req, p, corpo }) => r.entregarRetirada(exigirEquipe(req, a), p.id, corpo));
  }
  // Caixa
  rota('GET', '/api/caixa', ({ req }) => r.visaoCaixa(exigirEquipe(req, 'caixa')));
  rota('POST', '/api/caixa/conferir', ({ req, corpo }) => r.conferirCaixa(exigirEquipe(req, 'caixa'), corpo.garcomId, corpo.justificativa));

  // Garçom
  rota('GET', '/api/garcom', ({ req }) => r.visaoGarcom(exigirEquipe(req, 'garcom')));
  rota('POST', '/api/garcom/chamados/:id/assumir', ({ req, p }) => r.assumirChamado(exigirEquipe(req, 'garcom'), p.id));
  rota('POST', '/api/garcom/chamados/:id/concluir', ({ req, p }) => r.concluirChamado(exigirEquipe(req, 'garcom'), p.id));
  rota('POST', '/api/garcom/chamados/:id/transferir', ({ req, p, corpo }) => r.transferirChamado(exigirEquipe(req, 'garcom'), p.id, corpo.para));
  rota('POST', '/api/garcom/tarefas/:id', ({ req, p, corpo }) => r.atualizarTarefa(exigirEquipe(req, 'garcom'), p.id, corpo.status));
  rota('POST', '/api/garcom/mesas/:id/liberar', ({ req, p }) => r.liberarMesa(exigirEquipe(req, 'garcom'), p.id));
  rota('POST', '/api/garcom/mesas/:id/pedidos', ({ req, p, corpo }) => r.criarPedidoGarcom(exigirEquipe(req, 'garcom'), p.id, corpo));

  rota('POST', '/api/garcom/reservas/:id/:status', ({ req, p }) => r.mudarReserva(exigirEquipe(req, 'garcom'), p.id, p.status));


  // Cozinha
  rota('GET', '/api/cozinha', ({ req }) => r.visaoCozinha(exigirEquipe(req, 'cozinha')));
  rota('POST', '/api/cozinha/pedidos/:id', ({ req, p, corpo }) => r.atualizarPedidoCozinha(exigirEquipe(req, 'cozinha'), p.id, corpo.status));
  rota('POST', '/api/cozinha/tarefas/:id', ({ req, p, corpo }) => r.atualizarTarefa(exigirEquipe(req, 'cozinha'), p.id, corpo.status));

  // Gestão
  rota('GET', '/api/gestor', ({ req }) => r.visaoGestor(exigirEquipe(req, 'gestor'), process.env.KL_ENDERECO || 'http://' + (req.headers.host || 'localhost')));
  rota('POST', '/api/gestor/produtos', ({ req, corpo }) => r.criarProduto(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/produtos/:id', ({ req, p, corpo }) => r.editarProduto(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/turno/abrir', ({ req, corpo }) => r.abrirTurno(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/turno/fundo', ({ req, corpo }) => r.definirFundo(exigirEquipe(req, 'gestor'), corpo.garcomId, corpo.fundo));
  rota('POST', '/api/gestor/turno/fechar', ({ req }) => {
    const fechado = r.fecharTurno(exigirEquipe(req, 'gestor'));
    // Cópia de segurança a cada fechamento. Se a pasta estiver sem espaço, o turno continua fechado e a tela avisa.
    let copia = null;
    if (arquivo !== ':memory:') try { copia = gravarCopia(db, arquivo, 'fechamento'); } catch (e) { if (!silencioso) console.error(e); }
    return { ...fechado, copia };
  });
  rota('GET', '/api/gestor/turnos/:id', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.relatorio(p.id); });
  rota('GET', '/api/gestor/lancamentos/:id', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.detalheLancamento(p.id); });
  rota('POST', '/api/gestor/mesas', ({ req, corpo }) => r.criarMesa(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/mesas/:id', ({ req, p, corpo }) => r.editarMesa(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/pedidos/:id/estorno', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.previaEstorno(p.id); });
  rota('POST', '/api/gestor/pedidos/:id/estornar', ({ req, p, corpo }) => r.estornarPedido(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/copias', ({ req }) => { exigirEquipe(req, 'gestor'); return { pasta: path.join(path.dirname(arquivo), 'copias'), copias: listarCopias(arquivo) }; });
  rota('POST', '/api/gestor/copias', ({ req }) => {
    const u = exigirEquipe(req, 'gestor');
    if (arquivo === ':memory:') throw new Falha(409, 'Banco em memória não tem cópia.');
    const nome = gravarCopia(db, arquivo, 'manual');
    db.prepare('INSERT INTO auditoria (quando, quem, acao, objeto, detalhe) VALUES (?,?,?,?,?)').run(new Date().toISOString(), `gestor:${u.id}:${u.nome}`, 'copia_gravada', nome, '');
    return { nome };
  });
  rota('POST', '/api/gestor/mesas/:id/novo-link', ({ req, p }) => r.novoLinkMesa(exigirEquipe(req, 'gestor'), p.id));
  rota('POST', '/api/gestor/equipe', ({ req, corpo }) => r.criarPessoa(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/equipe/:id', ({ req, p, corpo }) => r.editarPessoa(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/equipe/:id/revogar', ({ req, p }) => r.revogarSessoes(exigirEquipe(req, 'gestor'), p.id));
  rota('POST', '/api/gestor/caixa/movimento', ({ req, corpo }) => r.movimentarCaixa(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/caixa/contar', ({ req, corpo }) => r.contarCaixa(exigirEquipe(req, 'gestor'), corpo.garcomId, corpo.contado));
  rota('POST', '/api/gestor/caixa/conferir', ({ req, corpo }) => r.conferirCaixa(exigirEquipe(req, 'gestor'), corpo.garcomId, corpo.justificativa));
  rota('POST', '/api/gestor/ajustes/:id', ({ req, p, corpo }) => r.resolverAjuste(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/reservas', ({ req, url }) => { exigirEquipe(req, 'gestor'); return r.listarReservas(url.searchParams.get('dia')); });
  rota('POST', '/api/gestor/reservas', ({ req, corpo }) => r.criarReserva(corpo, exigirEquipe(req, 'gestor')));
  rota('PATCH', '/api/gestor/reservas/:id', ({ req, p, corpo }) => r.editarReserva(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/reservas/:id/:status', ({ req, p }) => r.mudarReserva(exigirEquipe(req, 'gestor'), p.id, p.status));
  rota('POST', '/api/gestor/eventos', ({ req, corpo }) => r.criarEvento(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/eventos/:id', ({ req, p, corpo }) => r.editarEvento(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/eventos/:id/mesas', ({ req, p, corpo }) => r.mesaDeEvento(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('PATCH', '/api/gestor/politicas', ({ req, corpo }) => r.salvarPoliticas(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/retirada', ({ req, corpo }) => r.criarRetiradaEquipe(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/retirada/:id/previsao', ({ req, p, corpo }) => r.ajustarPrevisao(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/retirada/:id/entregar', ({ req, p, corpo }) => r.entregarRetirada(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/estoque', ({ req }) => { exigirEquipe(req, 'gestor'); return { insumos: r.listarInsumos(), fornecedores: r.listarFornecedores(), compras: r.listarCompras() }; });
  rota('POST', '/api/gestor/insumos', ({ req, corpo }) => r.criarInsumo(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/insumos/:id', ({ req, p, corpo }) => r.editarInsumo(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/insumos/:id/ajuste', ({ req, p, corpo }) => r.ajustarEstoque(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/insumos/:id/movimentos', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.movimentosInsumo(p.id); });
  rota('GET', '/api/gestor/produtos/:id/ficha', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.fichaDoProduto(p.id); });
  rota('PUT', '/api/gestor/produtos/:id/ficha', ({ req, p, corpo }) => r.salvarFicha(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/fornecedores', ({ req, corpo }) => r.salvarFornecedor(exigirEquipe(req, 'gestor'), null, corpo));
  rota('PATCH', '/api/gestor/fornecedores/:id', ({ req, p, corpo }) => r.salvarFornecedor(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/compras', ({ req, corpo }) => r.registrarCompra(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/compras/:id/cancelar', ({ req, p, corpo }) => r.cancelarCompra(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('GET', '/api/gestor/financeiro', ({ req, url }) => { exigirEquipe(req, 'gestor'); return { resumo: r.resumoFinanceiro(), ...r.listarContas({ tipo: url.searchParams.get('tipo'), status: url.searchParams.get('status') }), fornecedores: r.listarFornecedores() }; });
  rota('POST', '/api/gestor/contas', ({ req, corpo }) => r.criarConta(exigirEquipe(req, 'gestor'), corpo));
  rota('POST', '/api/gestor/contas/:id/baixar', ({ req, p, corpo }) => r.baixarConta(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/contas/:id/cancelar', ({ req, p, corpo }) => r.cancelarConta(exigirEquipe(req, 'gestor'), p.id, corpo));
  rota('POST', '/api/gestor/repasses', ({ req, corpo }) => r.registrarRepasse(exigirEquipe(req, 'gestor'), corpo));
  rota('PATCH', '/api/gestor/taxas', ({ req, corpo }) => r.salvarTaxas(exigirEquipe(req, 'gestor'), corpo));
  rota('GET', '/api/gestor/pedidos', ({ req, url }) => { exigirEquipe(req, 'gestor'); return r.listarPedidos(Object.fromEntries(url.searchParams)); });
  rota('GET', '/api/gestor/relatorio', ({ req, url }) => { exigirEquipe(req, 'gestor'); return r.relatorioPeriodo(Object.fromEntries(url.searchParams)); });
  rota('GET', '/api/gestor/relatorio.csv', ({ req, res, url }) => {
    const { arquivo: nome, csv } = r.relatorioCSV(exigirEquipe(req, 'gestor'), Object.fromEntries(url.searchParams));
    res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${nome}"`, 'Cache-Control': 'no-store' });
    res.end(csv);
  });
  rota('GET', '/api/gestor/clientes', ({ req }) => { exigirEquipe(req, 'gestor'); return r.listarClientes(); });
  rota('POST', '/api/gestor/clientes/:id/senha', ({ req, p }) => r.senhaProvisoria(exigirEquipe(req, 'gestor'), p.id));
  rota('GET', '/api/gestor/pedidos/:id/conciliacao', ({ req, p }) => { exigirEquipe(req, 'gestor'); return r.conciliacaoPedido(p.id); });
  rota('GET', '/api/gestor/auditoria', ({ req }) => { exigirEquipe(req, 'gestor'); return r.auditoriaRecente(); });

  const servidor = http.createServer(async (req, res) => {
    seguranca(res);
    const url = new URL(req.url, 'http://x');
    const caminho = url.pathname;
    try {
      if (caminho === '/api/eventos') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
        res.write(`retry: 2000\ndata: ${versao}\n\n`);
        ouvintes.add(res);
        const pulso = setInterval(() => res.write(': ok\n\n'), 25000);
        req.on('close', () => { clearInterval(pulso); ouvintes.delete(res); });
        return;
      }
      if (caminho.startsWith('/api/')) {
        // Outro site aberto no mesmo navegador não pode agir com a sessão de quem está conectado.
        const origem = req.headers.origin;
        if (req.method !== 'GET' && origem && (origem === 'null' || new URL(origem).host !== req.headers.host)) throw new Falha(403, 'Pedido recusado: veio de outro endereço.');
        for (const [metodo, re, fn] of rotas) {
          const m = caminho.match(re);
          if (m && metodo === req.method) {
            const corpo = await lerCorpo(req);
            const p = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, decodeURIComponent(v)]));
            const resposta = await fn({ req, res, p, corpo, url });
            return res.writableEnded ? undefined : json(res, 200, resposta);
          }
        }
        return json(res, 404, { erro: 'Rota não encontrada.' });
      }
      if (req.method !== 'GET') return json(res, 405, { erro: 'Método não permitido.' });
      if (caminho === '/favicon.ico') { res.writeHead(204); return res.end(); }
      if (caminho === '/gestor/qr') return paginaQR(req, res);
      if (caminho === '/equipe') return irPara(res, '/entrar');
      const area = caminho.slice(1);
      if (AREAS.includes(area)) {
        const u = r.usuarioDaSessao(tokenDe(req));
        if (!u) return irPara(res, '/entrar?voltar=' + encodeURIComponent(caminho));
        if (u.trocar_senha || !u.areas.includes(area)) return irPara(res, r.destinoDe(u));
        return arquivoEstatico(res, 'painel.html');
      }
      if (PAGINAS[caminho]) return arquivoEstatico(res, PAGINAS[caminho]);
      if (/^\/m\/[\w-]+$/.test(caminho)) return arquivoEstatico(res, 'cliente.html');
      if (/^\/reserva\/[\w-]+$/.test(caminho)) return arquivoEstatico(res, 'reservar.html');
      if (/^\/retirada\/[\w-]+$/.test(caminho)) return arquivoEstatico(res, 'retirada.html');
      if (/^\/static\/[\w.-]+$/.test(caminho)) return arquivoEstatico(res, caminho.slice(8));
      return json(res, 404, { erro: 'Página não encontrada.' });
    } catch (e) {
      if (e instanceof Falha) return json(res, e.status, { erro: e.message });
      if (!silencioso) console.error(e);
      return json(res, 500, { erro: 'Erro inesperado no servidor. Tente de novo.' });
    }
  });

  return new Promise((ok) => {
    servidor.listen(porta, host, () => {
      const porta_ = servidor.address().port;
      if (!silencioso) {
        const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
        const m8 = db.prepare("SELECT token FROM mesas WHERE identificador = '08'").get()?.token;
        console.log(`\nKamarote Luna · ambiente ${ambiente.toUpperCase()} · pagamentos de TESTE (nada é cobrado)`);
        console.log(`Banco: ${arquivo}`);
        console.log(`\nNeste computador:  http://localhost:${porta_}`);
        for (const ip of ips) console.log(`Na rede local:     http://${ip}:${porta_}`);
        if (m8) console.log(`Mesa 08 (cliente): http://localhost:${porta_}/m/${m8}`);
        console.log('\nPara parar: Ctrl+C\n');
      }
      ok({
        porta: porta_, db, regras: r,
        fechar: () => new Promise((f) => { for (const o of ouvintes) o.end(); servidor.close(() => { db.close(); f(); }); servidor.closeAllConnections?.(); }),
      });
    });
  });
}

if (require.main === module) {
  const ambiente = process.argv.includes('--ensaio') ? 'ensaio' : (process.env.KL_AMBIENTE || 'principal');
  const padrao = path.join(__dirname, '..', 'dados', ambiente === 'ensaio' ? 'ensaio.db' : 'kamarote.db');
  iniciar({ porta: Number(process.env.PORT || (ambiente === 'ensaio' ? 3100 : 3000)), arquivo: process.env.KL_DB || padrao, ambiente });
}

module.exports = { iniciar };
