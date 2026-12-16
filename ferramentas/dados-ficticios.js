'use strict';
// Preenche um banco SEM vendas com três semanas de funcionamento fictício e deixa um turno aberto.
// Uso: node --no-warnings ferramentas/dados-ficticios.js caminho/do/banco.db
// Nada é gravado direto nas tabelas: cada ação passa pelas regras do sistema, com o relógio simulado.
// Pessoas, telefones, notas e valores são inventados. Nenhum cadastro existente é apagado.
const fs = require('node:fs');
const { abrir } = require('../src/db');
const { criarRegras } = require('../src/regras');

const arquivo = process.argv[2];
if (!arquivo || !fs.existsSync(arquivo)) { console.error('Informe um banco que já exista.'); process.exit(1); }

// ---------- Relógio simulado ----------
const Real = Date;
const AGORA = Real.now();
let relogio = AGORA;
globalThis.Date = class extends Real {
  constructor(...a) { if (a.length) super(...a); else super(relogio); }
  static now() { return relogio; }
};
const MIN = 60000, DIA = 1440 * MIN;
const em = (dia, hora) => new Real(`${dia}T${hora}`).getTime();
const diaLocal = (ms) => { const d = new Real(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const somaDia = (dia, n) => diaLocal(em(dia, '12:00') + n * DIA);
const hoje = diaLocal(AGORA);
const D = (n) => somaDia(hoje, n);
const INICIO = D(-22);

// ---------- Sorteio repetível ----------
let semente = 20261216;
const sorte = () => { semente = (semente * 1664525 + 1013904223) % 4294967296; return semente / 4294967296; };
const entre = (a, b) => a + Math.floor(sorte() * (b - a + 1));
const chance = (p) => sorte() < p;
const um = (l) => l[Math.floor(sorte() * l.length)];
const pesado = (pares) => { let x = sorte() * pares.reduce((a, p) => a + p[1], 0); for (const [v, p] of pares) { x -= p; if (x < 0) return v; } return pares[0][0]; };

// ---------- Fila de acontecimentos em ordem de horário ----------
const fila = [];
function quando(ms, fn) {
  const ev = { ms, fn };
  let i = fila.length;
  while (i && fila[i - 1].ms > ms) i--;
  fila.splice(i, 0, ev);
}
const daqui = (min, fn) => quando(relogio + min * MIN + entre(0, 50) * 1000, fn);
function rodarAte(limite) { while (fila.length && fila[0].ms <= limite) { const e = fila.shift(); relogio = Math.max(relogio, e.ms); e.fn(); } }

const db = abrir(arquivo);
db.exec('PRAGMA synchronous = OFF');
const r = criarRegras(db);
const linhas = (sql, ...a) => db.prepare(sql).all(...a);
const uma = (sql, ...a) => db.prepare(sql).get(...a);
if (uma('SELECT (SELECT COUNT(*) FROM turnos) + (SELECT COUNT(*) FROM pedidos) + (SELECT COUNT(*) FROM reservas) + (SELECT COUNT(*) FROM compras) AS n').n) {
  console.error('Este banco já tem movimento. Os dados fictícios só entram em um banco sem vendas, reservas e compras.'); process.exit(1);
}
let sequencia = 0;
const chave = () => 'ficticio-' + ++sequencia;

// ---------- Equipe ----------
const gestora = uma("SELECT e.id, e.nome FROM equipe e JOIN equipe_perfis p ON p.equipe_id = e.id WHERE p.papel = 'gestor' AND e.ativo = 1 ORDER BY e.id");
const G = { id: gestora.id, nome: gestora.nome, papel: 'gestor' };
relogio = em(INICIO, '09:00');
function pessoa(nome, papel, pin) {
  const e = uma('SELECT id FROM equipe WHERE lower(nome) = lower(?)', nome);
  return { id: e ? e.id : r.criarPessoa(G, { nome, perfis: [papel], pin }).id, nome, papel };
}
// PINs de teste, só para uso local (os mesmos do COMO_USAR.md).
const lia = pessoa('Lia', 'caixa', '6666');
const garcons = [pessoa('Ana', 'garcom', '2222'), pessoa('Bruno', 'garcom', '3333'), pessoa('Duda', 'garcom', '5555')];
const cozinheiros = [pessoa('Carlos', 'cozinha', '4444'), pessoa('Paula', 'cozinha', '7777')];
const SENHA_CLIENTE = 'cliente123';

// ---------- Dados da casa (só o que estiver vazio) ----------
const casa = { loja_razao: 'Kamarote Luna Restaurante (dados fictícios)', loja_documento: '00.000.000/0000-00', loja_telefone: '(11) 4000-0000', loja_email: 'contato@exemplo.com',
  loja_endereco: 'Rua Fictícia, 100', loja_cidade: 'São Paulo, SP', loja_cep: '00000-000', loja_horario: 'Terça a domingo, das 18h às 23h' };
const vazias = r.politicas().filter((p) => casa[p.chave] && !p.valor).map((p) => [p.chave, casa[p.chave]]);
if (vazias.length) r.salvarPoliticas(G, Object.fromEntries(vazias));

// ---------- Mesas ----------
for (const [identificador, lugares, ambiente] of [['09', 4, 'Varanda'], ['10', 4, 'Varanda'], ['11', 2, 'Varanda'], ['12', 2, 'Varanda'], ['13', 8, 'Reservado'], ['14', 10, 'Reservado']]) {
  if (!uma('SELECT 1 FROM mesas WHERE identificador = ?', identificador)) r.criarMesa(G, { identificador, lugares, ambiente });
}

// ---------- Fornecedores, insumos, produtos e fichas ----------
const forn = {};
for (const [k, nome, contato] of [['carnes', 'Frigorífico Boa Brasa', 'Sandro, (11) 90000-0101'], ['horti', 'Hortifruti Campo Claro', 'Neide, (11) 90000-0102'], ['bebidas', 'Distribuidora Três Rios', 'Wagner, (11) 90000-0103'],
  ['padaria', 'Padaria Trigo Manso', 'Cida, (11) 90000-0104'], ['mercado', 'Atacado Praça Nova', 'Televendas, (11) 90000-0105'], ['peixes', 'Pescados Maré Alta', 'Ivo, (11) 90000-0106']]) {
  forn[k] = r.salvarFornecedor(G, null, { nome, documento: '00.000.000/0000-00', contato }).id;
}
// nome: [unidade, fornecedor, custo por unidade em centavos, estoque desejado, mínimo]
const INS = {
  'Costela na brasa': ['un', 'carnes', 2350, 60, 15], 'Risoto de cogumelos': ['un', 'mercado', 1620, 55, 12], 'Brownie com sorvete': ['un', 'padaria', 520, 60, 15], 'Suco de laranja': ['un', 'horti', 410, 110, 25],
  'Refrigerante lata': ['un', 'bebidas', 285, 170, 40], 'Cerveja long neck': ['un', 'bebidas', 465, 190, 48], 'Água mineral 500 ml': ['un', 'bebidas', 125, 150, 36],
  'Pão brioche': ['un', 'padaria', 190, 110, 20], 'Blend bovino': ['g', 'carnes', 4.2, 18000, 4000], 'Queijo cheddar': ['g', 'mercado', 4.8, 4500, 800], Batata: ['g', 'horti', 0.7, 42000, 8000],
  'Filé mignon': ['g', 'carnes', 7.8, 16000, 4000], 'Muçarela': ['g', 'mercado', 4.4, 7000, 1500], 'Molho de tomate': ['g', 'mercado', 1.2, 9000, 2000], 'Massa penne': ['g', 'mercado', 1.1, 9000, 2000],
  Calabresa: ['g', 'carnes', 3.1, 11000, 2500], 'Tilápia em filé': ['g', 'peixes', 4.6, 9000, 2000], 'Tapioca granulada': ['g', 'mercado', 1.4, 5000, 1000], 'Pudim (fatia)': ['un', 'padaria', 430, 45, 10],
  'Chope pilsen': ['ml', 'bebidas', 1.3, 60000, 15000], 'Vinho tinto da casa': ['ml', 'bebidas', 4.2, 9000, 1500], 'Cachaça': ['ml', 'bebidas', 3.2, 5000, 1000], Gin: ['ml', 'bebidas', 8.5, 4000, 1000],
  'Água tônica lata': ['un', 'bebidas', 320, 70, 18], 'Limão': ['un', 'horti', 45, 160, 40],
};
const insumo = {};
for (const [nome, [unidade, , , , estoque_minimo]] of Object.entries(INS)) {
  const e = uma('SELECT id FROM insumos WHERE nome = ?', nome);
  insumo[nome] = e ? e.id : r.criarInsumo(G, { nome, unidade, estoque_minimo, estoque: 0 }).id;
}
const PROD = [
  ['Dadinho de tapioca', 'Porções', 'Com geleia de pimenta, 12 unidades.', 3200, 'cozinha', 12, { 'Tapioca granulada': 180 }, 6],
  ['Calabresa acebolada', 'Porções', 'Serve duas pessoas.', 3900, 'cozinha', 14, { Calabresa: 350 }, 8],
  ['Isca de tilápia', 'Porções', 'Empanada, com molho tártaro.', 4600, 'cozinha', 16, { 'Tilápia em filé': 300 }, 6],
  ['Filé à parmegiana', 'Pratos', 'Com arroz e batata frita.', 6200, 'cozinha', 22, { 'Filé mignon': 220, 'Muçarela': 90, 'Molho de tomate': 120, Batata: 200 }, 9],
  ['Penne ao sugo', 'Pratos', 'Molho da casa e manjericão.', 4200, 'cozinha', 14, { 'Massa penne': 160, 'Molho de tomate': 150 }, 5],
  ['Pudim de leite', 'Sobremesas', 'Fatia com calda de caramelo.', 1600, 'cozinha', 4, { 'Pudim (fatia)': 1 }, 6],
  ['Chope pilsen 300 ml', 'Bebidas', 'Tirado na hora.', 1200, 'salao', 0, { 'Chope pilsen': 330 }, 20],
  ['Caipirinha de limão', 'Bebidas', 'Cachaça, limão e açúcar.', 2200, 'salao', 0, { 'Cachaça': 60, 'Limão': 1 }, 9],
  ['Gin tônica', 'Bebidas', 'Com rodela de limão.', 2900, 'salao', 0, { Gin: 50, 'Água tônica lata': 1, 'Limão': 1 }, 7],
  ['Taça de vinho tinto', 'Bebidas', 'Vinho da casa, 150 ml.', 2400, 'salao', 0, { 'Vinho tinto da casa': 150 }, 6],
  ['Moqueca de peixe', 'Pratos', 'Só aos domingos.', 7400, 'cozinha', 28, { 'Tilápia em filé': 350 }, 0],
];
const PESO = { 'Costela na brasa': 11, 'Risoto de cogumelos': 8, 'Burger da casa': 16, 'Batata rústica': 13, 'Brownie com sorvete': 8, 'Suco de laranja': 12, 'Refrigerante lata': 18, 'Água sem gás': 14, 'Cerveja long neck': 16 };
const emLinhas = (ficha) => ({ linhas: Object.entries(ficha).map(([n, quantidade]) => ({ insumo_id: insumo[n], quantidade })) });
for (const [nome, categoria, descricao, preco, destino, tempo_preparo, ficha, peso] of PROD) {
  if (uma('SELECT 1 FROM produtos WHERE nome = ?', nome)) continue;
  const { id } = r.criarProduto(G, { nome, categoria, descricao, preco, destino, tempo_preparo, disponivel: peso > 0 });
  r.salvarFicha(G, id, emLinhas(ficha));
  PESO[nome] = peso;
}
// Produtos que já existiam sem controle de estoque ganham ficha técnica; preço e descrição não mudam.
for (const [nome, ficha] of Object.entries({ 'Burger da casa': { 'Pão brioche': 1, 'Blend bovino': 160, 'Queijo cheddar': 40 }, 'Batata rústica': { Batata: 350 }, 'Água sem gás': { 'Água mineral 500 ml': 1 } })) {
  const p = uma('SELECT id, estoque FROM produtos WHERE nome = ?', nome);
  if (p && p.estoque === null && !uma('SELECT 1 FROM ficha_tecnica WHERE produto_id = ?', p.id)) r.salvarFicha(G, p.id, emLinhas(ficha));
}

// ---------- Clientes com conta ----------
const clientes = [];
['Juliana Prado', 'Marcos Tavares', 'Renata Lobo', 'Felipe Antunes', 'Camila Duarte', 'Otávio Reis', 'Patrícia Nunes', 'Henrique Sales', 'Larissa Moura', 'Gustavo Peixoto', 'Beatriz Amaral', 'Rodrigo Falcão'].forEach((nome, i) => {
  quando(em(somaDia(INICIO, Math.floor(i * 1.4)), '17:20') + i * 7 * MIN, () => {
    const telefone = '1190000' + String(201 + i).padStart(4, '0');
    const email = nome.split(' ')[0].normalize('NFD').replace(/[^\x00-\x7f]/g, '').toLowerCase() + '@exemplo.com';
    const s = r.cadastrarCliente({ nome, telefone, email, senha: SENHA_CLIENTE });
    r.sair(s.token);
    clientes.push({ id: uma('SELECT id FROM clientes WHERE telefone = ?', telefone).id, nome, telefone });
  });
});
const AVULSOS = ['Sônia', 'Tiago', 'Vera', 'Caio', 'Helena', 'Igor', 'Lúcia', 'Murilo', 'Nádia', 'Paulo', 'Rita', 'Samuel', 'Tânia', 'Vitor'];
const telefoneAvulso = () => '1190000' + String(entre(300, 980)).padStart(4, '0');

// ---------- Compras, perdas e contas ----------
const nota = () => String(entre(10200, 98700));
const COMPROVANTE = 'Comprovante fictício';
function comprar(dia, so) {
  const porFornecedor = {};
  for (const [nome, [unidade, f, custo, desejado]] of Object.entries(INS)) {
    if (so && !so.includes(f)) continue;
    const atual = uma('SELECT estoque FROM insumos WHERE id = ?', insumo[nome]).estoque;
    if (atual > desejado * 0.6) continue;
    const lote = unidade === 'un' ? 5 : 500;
    const quantidade = Math.ceil((desejado - atual) / lote) * lote;
    (porFornecedor[f] ||= []).push({ insumo_id: insumo[nome], quantidade, custo_total: Math.round(quantidade * custo * (0.95 + sorte() * 0.12)) });
  }
  for (const [f, itens] of Object.entries(porFornecedor)) {
    const prazo = { carnes: 14, bebidas: 21, mercado: 15, horti: 7, padaria: 7, peixes: 7 }[f];
    const naHora = f === 'horti' && chance(0.5);
    const vencimento = somaDia(dia, naHora ? 0 : prazo);
    const c = r.registrarCompra(G, { fornecedor_id: forn[f], nota: nota(), data: dia, vencimento, itens, idem: chave(), ...(naHora ? { pagoAgora: { meio: 'pix' } } : {}) });
    if (!naHora && vencimento < hoje) quando(em(vencimento, '10:30') + entre(0, 90) * MIN, () => r.baixarConta(G, c.contaId, { meio: um(['boleto', 'transferencia', 'pix']), referencia: COMPROVANTE }));
    relogio += 4 * MIN;
  }
}
const conta = (criada, dados, pagaEm, meio = 'transferencia') => quando(em(D(criada), '09:40'), () => {
  const { id } = r.criarConta(G, { tipo: 'pagar', ...dados, vencimento: D(dados.vencimento) });
  if (pagaEm) quando(em(D(dados.vencimento), '11:10'), () => r.baixarConta(G, id, { meio, referencia: COMPROVANTE }));
});
conta(-20, { categoria: 'Aluguel', descricao: 'Aluguel do salão, dezembro', valor: 850000, vencimento: -11 }, true);
conta(-19, { categoria: 'Contabilidade', descricao: 'Honorários contábeis', valor: 98000, vencimento: -9 }, true, 'boleto');
conta(-18, { categoria: 'Equipe', descricao: 'Folha de pagamento, novembro', valor: 1865000, vencimento: -12 }, true);
conta(-15, { categoria: 'Serviços', descricao: 'Internet e telefone', valor: 24990, vencimento: -6 }, true, 'boleto');
conta(-12, { categoria: 'Serviços', descricao: 'Música ao vivo, noite de samba', valor: 90000, vencimento: -10 }, true, 'pix');
conta(-10, { categoria: 'Manutenção', descricao: 'Conserto da câmara fria', valor: 64000, vencimento: -2 });
conta(-9, { categoria: 'Consumo', descricao: 'Energia elétrica', valor: 218450, vencimento: 0 });
conta(-8, { categoria: 'Consumo', descricao: 'Gás de cozinha', valor: 76000, vencimento: 2 });
conta(-7, { categoria: 'Consumo', descricao: 'Água e esgoto', valor: 61230, vencimento: 5 });
conta(-6, { categoria: 'Equipe', descricao: '13º salário, segunda parcela', valor: 932500, vencimento: 4 });
conta(-5, { categoria: 'Marketing', descricao: 'Material da festa de réveillon', valor: 145000, vencimento: 9 });
conta(-14, { tipo: 'receber', categoria: 'Eventos', descricao: 'Aniversário de 50 anos, locação do reservado', valor: 120000, vencimento: -9 }, true, 'pix');
conta(-7, { tipo: 'receber', categoria: 'Eventos', descricao: 'Confraternização Grupo Aurora, reserva do espaço', valor: 180000, vencimento: 2 });
const perda = (n, hora, nome, qtd, motivo) => quando(em(D(n), hora), () => { const i = uma('SELECT estoque FROM insumos WHERE id = ?', insumo[nome]); if (i.estoque > qtd) r.ajustarEstoque(G, insumo[nome], { contado: i.estoque - qtd, motivo }); });
perda(-17, '15:30', 'Cerveja long neck', 3, 'Garrafas quebradas na descarga');
perda(-13, '16:00', 'Batata', 2400, 'Perda por validade');
perda(-8, '16:10', 'Pão brioche', 6, 'Inventário semanal');
perda(-4, '16:05', 'Filé mignon', 350, 'Inventário semanal');
quando(em(D(-9), '13:00'), () => {
  const c = r.registrarCompra(G, { fornecedor_id: forn.mercado, nota: nota(), data: D(-9), vencimento: D(6), itens: [{ insumo_id: insumo['Massa penne'], quantidade: 5000, custo_total: 5600 }], idem: chave() });
  daqui(25, () => r.cancelarCompra(G, c.id, { motivo: 'Entrega recusada, embalagem avariada' }));
});

// ---------- Salão ----------
const ocupada = new Set();
const aberta = (id) => !!uma('SELECT 1 FROM ocupacoes WHERE mesa_id = ? AND encerrada_em IS NULL', id);
const livre = (id) => !ocupada.has(id) && !aberta(id);
function escolherItens(rodada, pessoas) {
  const card = r.cardapio().filter((p) => p.podeVender && PESO[p.nome]);
  const de = (f) => card.filter(f).map((p) => [p, PESO[p.nome]]);
  const bebida = de((p) => p.categoria === 'Bebidas'), prato = de((p) => p.categoria === 'Pratos' || p.nome === 'Burger da casa');
  const porcao = de((p) => p.categoria === 'Porções' && p.nome !== 'Burger da casa'), doce = de((p) => p.categoria === 'Sobremesas');
  const itens = new Map();
  const por = (lista, n = 1) => {
    if (!lista.length) return;
    const p = pesado(lista), atual = itens.get(p.id), qtd = (atual?.qtd || 0) + n;
    if (p.estoque !== null && p.estoque < qtd + 3) return;
    let observacao = atual?.observacao || '';
    if (p.destino === 'cozinha' && !observacao && chance(0.14)) observacao = um(p.nome === 'Burger da casa' ? ['sem cebola', 'carne bem passada', 'sem queijo'] : ['sem pimenta', 'para dividir', 'molho à parte']);
    itens.set(p.id, { produto_id: p.id, qtd, observacao });
  };
  if (rodada === 1) {
    for (let i = 0; i < pessoas; i++) { por(bebida); if (chance(0.72)) por(prato); }
    if (chance(0.45)) por(porcao);
  } else if (chance(0.5)) { por(doce, entre(1, 2)); if (chance(0.4)) por(bebida); } else por(bebida, entre(1, Math.min(3, pessoas)));
  while (!itens.size) por(card.map((p) => [p, 1]));
  return [...itens.values()];
}
function pagar(p, garcom, sessao, token, depois) {
  const saldo = () => uma('SELECT p.total - (SELECT COALESCE(SUM(valor),0) FROM recebimentos WHERE pedido_id = p.id AND em_ajuste = 0) AS s FROM pedidos p WHERE p.id = ?', p).s;
  const meio = () => pesado([['pix', 42], ['cartao', 36], ['dinheiro', 22]]);
  function parte(valor, com, fim) {
    if (com === 'dinheiro') {
      const tudo = valor === saldo();
      const cedulas = chance(0.35) ? valor : Math.ceil(valor / 1000) * 1000 + (chance(0.3) ? 1000 : 0);
      const receber = () => { r.receberDinheiro(garcom, p, { entregue: tudo ? cedulas : valor, idem: chave() }); fim(); };
      if (!sessao) return daqui(1, receber);
      const c = r.chamarGarcom(sessao, token, { pedidoId: p, tipo: 'pagamento', nota: cedulas });
      return daqui(entre(1, 2), () => { r.assumirChamado(garcom, c.chamadoId); daqui(entre(1, 2), receber); });
    }
    if (sessao) {
      const cobrar = () => r.criarPix(sessao, token, p, { valor, meio: com, idem: chave() }).tentativa.referencia;
      const ref = cobrar();
      if (com === 'cartao' && chance(0.07)) return daqui(1, () => { r.recusarTeste(ref); daqui(1, () => { const outra = cobrar(); daqui(1, () => { r.confirmarPixTeste(outra); fim(); }); }); });
      return daqui(1, () => { r.confirmarPixTeste(ref); fim(); });
    }
    if (com === 'cartao') return daqui(1, () => { r.receberCartao(garcom, p, { valor, idem: chave() }); fim(); });
    const ref = r.criarPixGarcom(garcom, p, { valor, idem: chave() }).tentativa.referencia;
    daqui(1, () => { r.confirmarPixTeste(ref); fim(); });
  }
  const total = saldo();
  if (total > 9000 && chance(0.12)) parte(Math.round(total / 2), um(['pix', 'cartao']), () => parte(saldo(), meio(), depois));
  else parte(total, meio(), depois);
}
function preparar(p, garcom, depois) {
  const t = linhas('SELECT t.id, t.destino, pr.tempo_preparo AS tempo FROM tarefas t JOIN itens i ON i.id = t.item_id JOIN produtos pr ON pr.id = i.produto_id WHERE t.pedido_id = ? ORDER BY t.id', p);
  let falta = t.length;
  const fim = (n) => { falta -= n; if (!falta) depois(); };
  for (const x of t.filter((y) => y.destino === 'salao')) daqui(entre(2, 5), () => { r.atualizarTarefa(garcom, x.id, 'entregue'); fim(1); });
  const coz = t.filter((y) => y.destino === 'cozinha');
  if (!coz.length) return;
  const chef = um(cozinheiros), tempo = Math.max(3, Math.max(...coz.map((c) => c.tempo)) + entre(-4, 5));
  daqui(entre(2, 7), () => { r.atualizarPedidoCozinha(chef, p, 'em_preparo'); daqui(tempo, () => { r.atualizarPedidoCozinha(chef, p, 'pronto'); daqui(entre(1, 4), () => { for (const c of coz) r.atualizarTarefa(garcom, c.id, 'entregue'); fim(coz.length); }); }); });
}
function visita(mesas, pessoas, noite) {
  const mesa = uma('SELECT * FROM mesas WHERE id = ?', mesas[0]);
  const garcom = garcons[mesa.id % garcons.length];
  const pelaMesa = chance(0.62), sessao = pelaMesa ? 'aparelho-' + chave() : null;
  const cliente = pelaMesa && clientes.length && chance(0.22) ? um(clientes).id : null;
  for (const m of mesas) ocupada.add(m);
  const sair = () => daqui(entre(12, 28), () => { for (const m of mesas) { r.liberarMesa(garcom, m); ocupada.delete(m); } });
  function pedir(rodada) {
    const itens = escolherItens(rodada, pessoas);
    const observacao = chance(0.06) ? um(['Aniversário na mesa', 'Trazer tudo junto, por favor', 'Cliente com pressa']) : '';
    const { pedidoId } = pelaMesa ? r.criarPedido(sessao, mesa.token, { itens, observacao, idem: chave() }, cliente) : r.criarPedidoGarcom(garcom, mesa.id, { itens, observacao, idem: chave() });
    if (rodada === 1 && chance(0.03)) return daqui(2, () => { r.cancelarPedido(garcom, pedidoId); daqui(2, () => pedir(1)); });
    daqui(entre(1, 3), () => pagar(pedidoId, garcom, sessao, mesa.token, () => preparar(pedidoId, garcom, () => {
      if (noite.estornar && rodada === 1) { noite.estornar = false; daqui(3, () => r.estornarPedido(G, pedidoId, { motivo: 'Prato veio errado e o cliente desistiu', devolverEstoque: false, idem: chave() })); return sair(); }
      if (rodada < 3 && relogio < noite.ultimo + 25 * MIN && chance(rodada === 1 ? 0.5 : 0.25)) daqui(entre(8, 18), () => pedir(rodada + 1)); else sair();
    })));
  }
  daqui(entre(3, 7), () => pedir(1));
  if (pelaMesa && chance(0.12)) daqui(entre(15, 30), () => {
    if (!aberta(mesa.id)) return;
    const c = r.chamarGarcom(sessao, mesa.token, { tipo: 'ajuda' });
    daqui(entre(1, 3), () => { const x = uma('SELECT status FROM chamados WHERE id = ?', c.chamadoId); if (x.status !== 'aberto') return; r.assumirChamado(garcom, c.chamadoId); daqui(2, () => r.concluirChamado(garcom, c.chamadoId)); });
  });
}
function retirar(noBalcao) {
  const c = !noBalcao && chance(0.5) && clientes.length ? um(clientes) : null;
  const dados = { nome: c ? c.nome : um(AVULSOS) + ' ' + um(['Alves', 'Costa', 'Lima', 'Ramos']), telefone: c ? c.telefone : telefoneAvulso(), itens: escolherItens(1, entre(1, 2)), idem: chave() };
  const p = noBalcao ? r.criarRetiradaEquipe(lia, dados) : r.criarRetirada('aparelho-' + chave(), dados, null, c?.id ?? null);
  const chef = um(cozinheiros);
  const seguir = () => {
    const tempo = uma("SELECT MAX(pr.tempo_preparo) AS t FROM itens i JOIN produtos pr ON pr.id = i.produto_id WHERE i.pedido_id = ? AND i.destino = 'cozinha'", p.pedidoId).t;
    const entregar = () => daqui(entre(3, 12), () => r.entregarRetirada(lia, p.pedidoId, { codigo: p.codigo }));
    if (tempo == null) return entregar();
    daqui(entre(2, 6), () => { r.atualizarPedidoCozinha(chef, p.pedidoId, 'em_preparo'); daqui(Math.max(2, tempo + entre(-2, 4)), () => { r.atualizarPedidoCozinha(chef, p.pedidoId, 'pronto'); entregar(); }); });
  };
  if (noBalcao) return daqui(1, () => {
    const total = uma('SELECT total FROM pedidos WHERE id = ?', p.pedidoId).total;
    if (chance(0.6)) r.receberDinheiro(lia, p.pedidoId, { entregue: Math.ceil(total / 1000) * 1000, idem: chave() }); else r.receberCartao(lia, p.pedidoId, { valor: total, idem: chave() });
    seguir();
  });
  const ref = r.pixRetirada(p.codigo, { idem: chave(), meio: chance(0.7) ? 'pix' : 'cartao' }).tentativa.referencia;
  daqui(1, () => { r.confirmarPixTeste(ref); seguir(); });
}

// ---------- Reservas ----------
const noites = {};
const reservadasNoDia = (dia) => new Set(linhas("SELECT rm.mesa_id FROM reserva_mesas rm JOIN reservas x ON x.id = rm.reserva_id WHERE x.status IN ('confirmada','chegou') AND substr(x.inicio,1,10) = ?", dia).map((x) => x.mesa_id));
function reservar(dia, hora, pessoas, antecedencia, destino, observacao = '') {
  quando(Math.max(em(somaDia(dia, -antecedencia), '14:00') + entre(0, 160) * MIN, em(INICIO, '10:00')), () => {
    const c = chance(0.55) && clientes.length ? um(clientes) : null;
    const dados = { nome: c ? c.nome : um(AVULSOS) + ' ' + um(['Barros', 'Freitas', 'Leal', 'Vieira']), telefone: c ? c.telefone : telefoneAvulso(), pessoas, inicio: `${dia}T${hora}`, observacao, idem: chave() };
    const x = r.criarReserva(dados, chance(0.3) ? G : null, c?.id ?? null);
    if (destino === 'cancelar') return quando(Math.max(relogio + 60 * MIN, em(dia, '12:00') - entre(0, 20) * 60 * MIN), () => r.cancelarReservaCliente(x.codigo));
    if (dia >= hoje) return;
    const id = uma('SELECT id FROM reservas WHERE codigo = ?', x.codigo).id, mesas = x.mesas.map((m) => m.id);
    if (destino === 'faltar') return quando(em(dia, hora) + 35 * MIN, () => r.mudarReserva(garcons[0], id, 'nao_compareceu'));
    quando(em(dia, hora) + entre(-4, 10) * MIN, function chegar() {
      if (!mesas.every(livre)) return daqui(10, chegar);
      r.mudarReserva(garcons[1], id, 'chegou');
      visita(mesas, Math.min(pessoas, 8), noites[dia]);
    });
  });
}

// ---------- Turnos ----------
const FUNDOS = { [garcons[0].id]: 20000, [garcons[1].id]: 20000, [garcons[2].id]: 15000, [lia.id]: 30000 };
const MOVIMENTO = [18, 0, 9, 11, 14, 24, 28]; // domingo a sábado; segunda a casa não abre
function abrirCasa(dia, hora, fim, quantas) {
  const noite = noites[dia] = { ultimo: em(dia, fim), estornar: false };
  quando(em(dia, hora) - 25 * MIN, () => {
    r.abrirTurno(G, { fundos: FUNDOS });
    const reservadas = reservadasNoDia(dia), janela = (noite.ultimo - em(dia, hora)) / MIN;
    const mesas = linhas('SELECT id, lugares FROM mesas WHERE ativa = 1 AND evento_id IS NULL').filter((m) => !reservadas.has(m.id));
    for (let i = 0; i < quantas; i++) quando(em(dia, hora) + Math.floor((janela * (sorte() + sorte())) / 2) * MIN, function chegar() {
      const pessoas = pesado([[2, 45], [3, 20], [4, 24], [1, 6], [6, 5]]);
      const m = mesas.filter((x) => x.lugares >= pessoas && livre(x.id)).sort((a, b) => a.lugares - b.lugares);
      if (m.length) visita([um(m.filter((x) => x.lugares === m[0].lugares)).id], pessoas, noite); else if (relogio < noite.ultimo - 15 * MIN) daqui(15, chegar);
    });
    for (let i = 0; i < Math.max(1, Math.round(quantas / 6)); i++) quando(em(dia, hora) + entre(15, janela - 15) * MIN, () => retirar(false));
    for (let i = 0; i < Math.max(1, Math.round(quantas / 8)); i++) quando(em(dia, hora) + entre(20, janela - 10) * MIN, () => retirar(true));
  });
  return noite;
}
function fecharCasa(dia) {
  const pendente = uma('SELECT COUNT(*) AS n FROM ocupacoes WHERE encerrada_em IS NULL').n
    + uma("SELECT COUNT(*) AS n FROM pedidos WHERE status = 'aguardando_pagamento' OR (canal = 'retirada' AND status = 'pago' AND retirado_em IS NULL)").n;
  if (pendente) return daqui(5, () => fecharCasa(dia));
  const comDiferenca = chance(0.4) ? entre(0, 3) : -1;
  [...garcons, lia].forEach((g, i) => {
    if (g === lia && r.meuCaixa(g).dinheiro > 15000) r.movimentarCaixa(G, { garcomId: g.id, tipo: 'sangria', valor: 10000, motivo: 'Dinheiro guardado no cofre' });
    const diferenca = i === comDiferenca ? um([-500, -200, 200, 100]) : 0;
    relogio += 2 * MIN;
    r.contarCaixa(g, null, r.meuCaixa(g).esperado + diferenca);
    relogio += MIN;
    r.conferirCaixa(G, g.id, diferenca ? um(['Troco arredondado para o cliente', 'Diferença de moedas no troco']) : '');
  });
  relogio += 2 * MIN;
  r.fecharTurno(G);
}
for (let n = -22; n <= -1; n++) {
  const dia = D(n), semana = new Real(dia + 'T12:00').getDay();
  // Pela manhã: repasses dos dias anteriores e compras de terça e sexta.
  quando(em(dia, '09:15'), () => {
    for (const l of r.resumoFinanceiro().repasses.filter((x) => x.vencimento < dia)) r.registrarRepasse(G, { meio: l.meio, ids: l.ids, recebido: l.liquido - (n === -10 ? 350 : 0), referencia: 'EXTRATO-FICTICIO-' + entre(1000, 9999), data: dia });
  });
  if (n === -22 || semana === 2 || semana === 5) quando(em(dia, '10:00'), () => comprar(dia, n === -1 ? ['carnes', 'padaria'] : null));
  if (!MOVIMENTO[semana]) continue;
  const curta = n === -1;
  const noite = abrirCasa(dia, curta ? '17:30' : '18:15', curta ? '19:50' : '21:50', curta ? 8 : MOVIMENTO[semana]);
  noite.estornar = n === -12 || n === -3;
  quando(em(dia, curta ? '20:40' : '23:00'), () => fecharCasa(dia));
  const horas = curta ? ['18:00', '18:30'] : ['18:30', '19:00', '19:30', '20:00', '20:30'];
  for (let i = 0; i < (curta ? 2 : Math.round(MOVIMENTO[semana] / 6)); i++) {
    reservar(dia, um(horas), pesado([[2, 35], [4, 35], [6, 18], [9, 6], [12, 6]]), entre(1, 6), pesado([['vir', 82], ['faltar', 9], ['cancelar', 9]]), chance(0.2) ? um(['Aniversário', 'Cadeira para bebê', 'Perto da janela']) : '');
  }
  if (semana >= 5) quando(em(dia, '20:10'), () => r.movimentarCaixa(G, { garcomId: lia.id, tipo: 'suprimento', valor: 5000, motivo: 'Reforço de troco' }));
}
// Agenda daqui para a frente
for (const [n, hora, pessoas, antes, obs] of [[0, '19:00', 4, 3, 'Aniversário'], [0, '19:30', 2, 2, ''], [0, '19:30', 6, 4, ''], [0, '20:00', 12, 5, 'Confraternização, pode juntar mesas'], [0, '20:30', 4, 1, 'Cadeira para bebê'], [0, '21:00', 2, 1, ''],
  [1, '19:00', 2, 2, ''], [1, '20:00', 4, 3, ''], [1, '20:30', 8, 4, 'Jantar da equipe'], [2, '19:00', 4, 5, ''], [2, '19:30', 6, 3, ''], [2, '20:00', 2, 4, ''], [2, '20:30', 10, 6, 'Amigo secreto'], [3, '19:00', 4, 4, ''], [3, '20:00', 14, 7, 'Confraternização'], [3, '20:30', 2, 4, ''],
  [4, '19:00', 5, 6, ''], [6, '20:00', 4, 7, ''], [10, '19:30', 8, 12, 'Formatura'], [15, '20:30', 6, 17, 'Réveillon'], [15, '21:00', 10, 16, 'Réveillon']]) reservar(D(n), hora, pessoas, antes, 'vir', obs);
reservar(D(1), '19:30', 3, 4, 'cancelar');

// ---------- Eventos com mesas extras ----------
function evento(criado, nome, inicio, fim, mesas, encerrar) {
  quando(em(criado, '11:00'), () => {
    const { id } = r.criarEvento(G, { nome, inicio, fim });
    for (const [identificador, lugares] of mesas) r.mesaDeEvento(G, id, { identificador, lugares });
    if (encerrar) quando(em(encerrar, '10:00'), () => r.editarEvento(G, id, { ativo: false }));
  });
}
const sabado = [8, 9, 10, 11, 12, 13, 14].map((n) => D(-n)).find((d) => new Real(d + 'T12:00').getDay() === 6);
evento(D(-18), 'Noite de samba', `${sabado}T19:00`, `${sabado}T23:30`, [['Samba 1', 6], ['Samba 2', 6]], somaDia(sabado, 1));
evento(D(-7), 'Confraternização Grupo Aurora', `${D(2)}T19:00`, `${D(2)}T23:30`, [['Aurora 1', 10], ['Aurora 2', 10]]);
evento(D(-4), 'Réveillon Kamarote', `${D(15)}T20:00`, `${D(16)}T02:00`, [['Réveillon 1', 8], ['Réveillon 2', 8], ['Réveillon 3', 8]]);

// ---------- Roda a história e deixa o turno de agora em andamento ----------
const abertura = AGORA - 115 * MIN;
rodarAte(abertura - MIN);
if (uma('SELECT 1 FROM turnos WHERE fechado_em IS NULL')) { console.error('A noite anterior ainda não terminou na simulação. Rode mais tarde.'); process.exit(1); }
relogio = abertura;
r.abrirTurno(G, { fundos: FUNDOS });
const viva = { ultimo: AGORA, estornar: false };
// Ficam livres as mesas das primeiras reservas de hoje, para dar para sentar os clientes na demonstração.
const reservadasHoje = new Set(linhas("SELECT rm.mesa_id FROM reserva_mesas rm JOIN reservas x ON x.id = rm.reserva_id WHERE x.status = 'confirmada' AND substr(x.inicio,1,10) = ? AND substr(x.inicio,12) < '20:00'", hoje).map((x) => x.mesa_id));
const sentar = () => { const m = ocupaveis.filter((x) => livre(x.id)); if (m.length > 1) { const x = um(m); visita([x.id], Math.min(x.lugares, entre(2, 4)), viva); } };
const ocupaveis = linhas('SELECT id, lugares, identificador, token FROM mesas WHERE ativa = 1 AND evento_id IS NULL').filter((m) => !reservadasHoje.has(m.id));
for (let i = 0; i < 12; i++) quando(abertura + (6 + i * 6) * MIN, sentar);
for (const antes of [38, 33, 29, 25, 21, 18, 15, 12, 9]) quando(AGORA - antes * MIN, sentar);
for (const min of [14, 48, 79, 92, 105]) quando(abertura + min * MIN, () => retirar(false));
for (const min of [30, 66, 101]) quando(abertura + min * MIN, () => retirar(true));
// Um Pix que chegou depois do cancelamento fica em Ajustes, esperando a gestão.
quando(abertura + 40 * MIN, () => {
  const p = r.criarRetirada('aparelho-' + chave(), { nome: 'Vera Ramos', telefone: telefoneAvulso(), itens: escolherItens(1, 1), idem: chave() });
  const ref = r.pixRetirada(p.codigo, { idem: chave() }).tentativa.referencia;
  daqui(6, () => { r.cancelarPedido(lia, p.pedidoId); daqui(2, () => r.confirmarPixTeste(ref)); });
});
// Situações que precisam estar na tela: pagamento em dinheiro a receber e mesa pedindo ajuda.
quando(AGORA - 7 * MIN, () => {
  const m = ocupaveis.filter((x) => livre(x.id)).pop();
  if (m) {
    const s = 'aparelho-' + chave();
    ocupada.add(m.id);
    const { pedidoId } = r.criarPedido(s, m.token, { itens: escolherItens(1, 2), idem: chave() });
    daqui(2, () => r.chamarGarcom(s, m.token, { pedidoId, tipo: 'pagamento', nota: Math.ceil(uma('SELECT total FROM pedidos WHERE id = ?', pedidoId).total / 5000) * 5000 }));
  }
  const sentada = uma('SELECT o.mesa_id, m.token FROM ocupacoes o JOIN mesas m ON m.id = o.mesa_id WHERE o.encerrada_em IS NULL AND o.mesa_id <> ? ORDER BY o.id DESC', m?.id || 0);
  if (sentada) daqui(4, () => { if (aberta(sentada.mesa_id)) r.chamarGarcom('aparelho-' + chave(), sentada.token, { tipo: 'ajuda' }); });
});
rodarAte(AGORA);
const n = (t) => uma(`SELECT COUNT(*) AS n FROM ${t}`).n;
console.log(JSON.stringify(Object.fromEntries(['turnos', 'pedidos', 'recebimentos', 'reservas', 'clientes', 'equipe', 'mesas', 'produtos', 'insumos', 'fornecedores', 'compras', 'contas', 'repasses', 'eventos', 'estornos', 'ajustes'].map((t) => [t, n(t)]))));
db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
db.close();
