'use strict';
// Banco compartilhado (SQLite embutido no Node 22+). Valores em centavos.
const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS config (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS equipe (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('gestor','garcom','cozinha')),
  pin_hash TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sessoes (
  token TEXT PRIMARY KEY,
  tipo TEXT NOT NULL CHECK (tipo IN ('equipe','cliente')),
  equipe_id INTEGER REFERENCES equipe(id),
  criada_em TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  revogada INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS mesas (
  id INTEGER PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  lugares INTEGER NOT NULL DEFAULT 4
);

CREATE TABLE IF NOT EXISTS ocupacoes (
  id INTEGER PRIMARY KEY,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  aberta_em TEXT NOT NULL,
  encerrada_em TEXT,
  encerrada_por INTEGER REFERENCES equipe(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ocupacao_aberta_unica ON ocupacoes(mesa_id) WHERE encerrada_em IS NULL;

CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  categoria TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  preco INTEGER NOT NULL CHECK (preco > 0),
  destino TEXT NOT NULL CHECK (destino IN ('cozinha','salao')),
  disponivel INTEGER NOT NULL DEFAULT 1,
  estoque INTEGER CHECK (estoque IS NULL OR estoque >= 0),
  atualizado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS turnos (
  id INTEGER PRIMARY KEY,
  aberto_em TEXT NOT NULL,
  aberto_por INTEGER NOT NULL REFERENCES equipe(id),
  fechado_em TEXT,
  fechado_por INTEGER REFERENCES equipe(id),
  resumo TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS turno_aberto_unico ON turnos((1)) WHERE fechado_em IS NULL;

CREATE TABLE IF NOT EXISTS caixas (
  id INTEGER PRIMARY KEY,
  turno_id INTEGER NOT NULL REFERENCES turnos(id),
  garcom_id INTEGER NOT NULL REFERENCES equipe(id),
  fundo INTEGER NOT NULL DEFAULT 0 CHECK (fundo >= 0),
  UNIQUE (turno_id, garcom_id)
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY,
  ocupacao_id INTEGER NOT NULL REFERENCES ocupacoes(id),
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  turno_id INTEGER NOT NULL REFERENCES turnos(id),
  sessao_cliente TEXT NOT NULL,
  idem TEXT NOT NULL,
  total INTEGER NOT NULL CHECK (total > 0),
  status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento','pago','cancelado')),
  observacao TEXT NOT NULL DEFAULT '',
  criado_em TEXT NOT NULL,
  quitado_em TEXT,
  cancelado_por INTEGER REFERENCES equipe(id),
  UNIQUE (sessao_cliente, idem)
);

CREATE TABLE IF NOT EXISTS itens (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  nome TEXT NOT NULL,
  preco INTEGER NOT NULL,
  qtd INTEGER NOT NULL CHECK (qtd > 0),
  destino TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tentativas (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  meio TEXT NOT NULL CHECK (meio IN ('pix')),
  valor INTEGER NOT NULL CHECK (valor > 0),
  referencia TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('pendente','confirmada','expirada')),
  idem TEXT NOT NULL,
  criada_em TEXT NOT NULL,
  confirmada_em TEXT,
  UNIQUE (pedido_id, idem)
);

CREATE TABLE IF NOT EXISTS recebimentos (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  turno_id INTEGER NOT NULL REFERENCES turnos(id),
  meio TEXT NOT NULL CHECK (meio IN ('pix','dinheiro')),
  valor INTEGER NOT NULL CHECK (valor > 0),
  entregue INTEGER,
  troco INTEGER,
  garcom_id INTEGER REFERENCES equipe(id),
  tentativa_id INTEGER UNIQUE REFERENCES tentativas(id),
  referencia TEXT NOT NULL UNIQUE,
  idem TEXT UNIQUE,
  criado_em TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tarefas (
  id INTEGER PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  item_id INTEGER NOT NULL UNIQUE REFERENCES itens(id),
  destino TEXT NOT NULL CHECK (destino IN ('cozinha','salao')),
  status TEXT NOT NULL CHECK (status IN ('na_fila','em_preparo','pronto','entregue')),
  liberada_em TEXT NOT NULL,
  atualizada_em TEXT NOT NULL,
  atualizada_por INTEGER REFERENCES equipe(id)
);

CREATE TABLE IF NOT EXISTS chamados (
  id INTEGER PRIMARY KEY,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  ocupacao_id INTEGER NOT NULL REFERENCES ocupacoes(id),
  pedido_id INTEGER REFERENCES pedidos(id),
  sessao_cliente TEXT,
  tipo TEXT NOT NULL CHECK (tipo IN ('pagamento','ajuda')),
  nota INTEGER,
  status TEXT NOT NULL CHECK (status IN ('aberto','assumido','concluido')),
  assumido_por INTEGER REFERENCES equipe(id),
  criado_em TEXT NOT NULL,
  assumido_em TEXT,
  concluido_em TEXT
);

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY,
  quando TEXT NOT NULL,
  quem TEXT NOT NULL,
  acao TEXT NOT NULL,
  objeto TEXT NOT NULL,
  detalhe TEXT NOT NULL DEFAULT ''
);
`;

function hashPin(pin, salt = crypto.randomBytes(16).toString('hex')) {
  const h = crypto.scryptSync(String(pin), salt, 32).toString('hex');
  return salt + ':' + h;
}
function confereHash(pin, guardado) {
  const [salt, h] = String(guardado).split(':');
  const calc = crypto.scryptSync(String(pin), salt, 32);
  const esperado = Buffer.from(h, 'hex');
  return esperado.length === calc.length && crypto.timingSafeEqual(esperado, calc);
}

// "João da Silva" vira "joao.da.silva"; recebe um número se já existir.
const normalizarLogin = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, '.').replace(/[^a-z0-9._-]/g, '');
function loginLivre(nome, existe) {
  const base = normalizarLogin(nome).slice(0, 30) || 'pessoa';
  let l = base;
  for (let n = 2; existe(l); n++) l = base + n;
  return l;
}

// Dados fictícios de partida. PINs de teste documentados em COMO_USAR.md.
const EQUIPE_INICIAL = [
  ['Marta', 'gestor', '1234'],
  ['Ana', 'garcom', '2222'],
  ['Bruno', 'garcom', '3333'],
  ['Carlos', 'cozinha', '4444'],
  ['Lia', 'caixa', '6666'],
];
const PRODUTOS_INICIAIS = [
  ['Costela na brasa', 'Pratos', 'Com mandioca cozida e vinagrete.', 6800, 'cozinha', 20],
  ['Risoto de cogumelos', 'Pratos', 'Arroz arbóreo, shiitake e parmesão.', 5400, 'cozinha', 15],
  ['Burger da casa', 'Pratos', 'Pão brioche, blend 160 g e cheddar.', 3900, 'cozinha', null],
  ['Batata rústica', 'Porções', 'Com alecrim e maionese da casa.', 2400, 'cozinha', null],
  ['Brownie com sorvete', 'Sobremesas', 'Brownie morno e sorvete de creme.', 1800, 'cozinha', 12],
  ['Suco de laranja', 'Bebidas', 'Garrafa 300 ml, da geladeira.', 1200, 'salao', 30],
  ['Refrigerante lata', 'Bebidas', 'Lata 350 ml.', 800, 'salao', 40],
  ['Água sem gás', 'Bebidas', 'Garrafa 500 ml.', 500, 'salao', null],
  ['Cerveja long neck', 'Bebidas', 'Garrafa 355 ml.', 1100, 'salao', 24],
];

// Migrações: cada passo leva o banco da versão N-1 para N sem perder dados.
// Antes de migrar um banco que já tem dados, uma cópia é gravada em dados/copias/.
// Estoque simples dos produtos vira insumo com ficha 1:1, preservando o saldo.
const CONVERTER_ESTOQUE = `
  INSERT OR IGNORE INTO insumos (nome, unidade, estoque, criado_em) SELECT nome, 'un', estoque, COALESCE(atualizado_em, datetime('now')) FROM produtos WHERE estoque IS NOT NULL;
  INSERT OR IGNORE INTO ficha_tecnica (produto_id, insumo_id, quantidade) SELECT p.id, i.id, 1 FROM produtos p JOIN insumos i ON i.nome = p.nome WHERE p.estoque IS NOT NULL;
  INSERT INTO estoque_movimentos (insumo_id, tipo, quantidade, saldo_apos, motivo, quando, por) SELECT id, 'inicial', estoque, estoque, 'Saldo do estoque simples na migração', criado_em, 'sistema' FROM insumos WHERE id NOT IN (SELECT insumo_id FROM estoque_movimentos);
  UPDATE produtos SET estoque = NULL WHERE id IN (SELECT produto_id FROM ficha_tecnica);
`;

const MIGRACOES = [
  null, // versão 1 = SCHEMA acima
  // 2 · Etapa 1 do sistema completo: mesas e equipe dinâmicas, pedido do garçom,
  // cartão de teste, ajustes de Pix tardio, estornos e contagem do caixa.
  `
  ALTER TABLE mesas ADD COLUMN identificador TEXT;
  ALTER TABLE mesas ADD COLUMN ativa INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE mesas ADD COLUMN pode_unir INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE mesas ADD COLUMN evento_id INTEGER;
  ALTER TABLE mesas ADD COLUMN criada_em TEXT;
  UPDATE mesas SET identificador = printf('%02d', id) WHERE identificador IS NULL;
  CREATE UNIQUE INDEX mesa_identificador_unico ON mesas(identificador);
  ALTER TABLE equipe ADD COLUMN criado_em TEXT;
  ALTER TABLE pedidos ADD COLUMN origem TEXT NOT NULL DEFAULT 'cliente';
  ALTER TABLE pedidos ADD COLUMN garcom_id INTEGER REFERENCES equipe(id);
  CREATE TABLE recebimentos_v2 (
    id INTEGER PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    turno_id INTEGER NOT NULL REFERENCES turnos(id),
    meio TEXT NOT NULL CHECK (meio IN ('pix','dinheiro','cartao')),
    valor INTEGER NOT NULL CHECK (valor > 0),
    entregue INTEGER,
    troco INTEGER,
    garcom_id INTEGER REFERENCES equipe(id),
    tentativa_id INTEGER UNIQUE REFERENCES tentativas(id),
    referencia TEXT NOT NULL UNIQUE,
    idem TEXT UNIQUE,
    criado_em TEXT NOT NULL,
    em_ajuste INTEGER NOT NULL DEFAULT 0
  );
  INSERT INTO recebimentos_v2 (id, pedido_id, turno_id, meio, valor, entregue, troco, garcom_id, tentativa_id, referencia, idem, criado_em)
    SELECT id, pedido_id, turno_id, meio, valor, entregue, troco, garcom_id, tentativa_id, referencia, idem, criado_em FROM recebimentos;
  DROP TABLE recebimentos;
  ALTER TABLE recebimentos_v2 RENAME TO recebimentos;
  CREATE TABLE ajustes (
    id INTEGER PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    recebimento_id INTEGER REFERENCES recebimentos(id),
    turno_id INTEGER REFERENCES turnos(id),
    motivo TEXT NOT NULL CHECK (motivo IN ('pix_tardio_cancelado','pix_tardio_turno_fechado','excedente')),
    valor INTEGER NOT NULL CHECK (valor > 0),
    status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','resolvido')),
    tratamento TEXT CHECK (tratamento IN ('estornar','manter')),
    justificativa TEXT,
    criado_em TEXT NOT NULL,
    resolvido_por INTEGER REFERENCES equipe(id),
    resolvido_em TEXT
  );
  CREATE TABLE estornos (
    id INTEGER PRIMARY KEY,
    recebimento_id INTEGER NOT NULL REFERENCES recebimentos(id),
    ajuste_id INTEGER REFERENCES ajustes(id),
    turno_id INTEGER REFERENCES turnos(id),
    valor INTEGER NOT NULL CHECK (valor > 0),
    referencia TEXT NOT NULL UNIQUE,
    motivo TEXT NOT NULL,
    por INTEGER NOT NULL REFERENCES equipe(id),
    criado_em TEXT NOT NULL
  );
  CREATE TABLE caixa_movimentos (
    id INTEGER PRIMARY KEY,
    caixa_id INTEGER NOT NULL REFERENCES caixas(id),
    tipo TEXT NOT NULL CHECK (tipo IN ('suprimento','sangria')),
    valor INTEGER NOT NULL CHECK (valor > 0),
    motivo TEXT NOT NULL,
    por INTEGER NOT NULL REFERENCES equipe(id),
    criado_em TEXT NOT NULL
  );
  ALTER TABLE caixas ADD COLUMN contado INTEGER;
  ALTER TABLE caixas ADD COLUMN contado_em TEXT;
  ALTER TABLE caixas ADD COLUMN contado_por INTEGER REFERENCES equipe(id);
  ALTER TABLE caixas ADD COLUMN justificativa TEXT;
  ALTER TABLE caixas ADD COLUMN conferido_por INTEGER REFERENCES equipe(id);
  ALTER TABLE caixas ADD COLUMN conferido_em TEXT;
  `,
  // 3 · Etapa 2: reservas, eventos com mesas temporárias, retirada com previsão e políticas configuráveis.
  `
  ALTER TABLE produtos ADD COLUMN tempo_preparo INTEGER NOT NULL DEFAULT 0;
  UPDATE produtos SET tempo_preparo = CASE WHEN destino = 'cozinha' THEN 15 ELSE 0 END;
  CREATE TABLE eventos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL,
    inicio TEXT NOT NULL,
    fim TEXT NOT NULL,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE reservas (
    id INTEGER PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    nome TEXT NOT NULL,
    telefone TEXT NOT NULL DEFAULT '',
    pessoas INTEGER NOT NULL CHECK (pessoas > 0),
    inicio TEXT NOT NULL,
    fim TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('confirmada','chegou','nao_compareceu','cancelada','concluida')),
    observacao TEXT NOT NULL DEFAULT '',
    origem TEXT NOT NULL DEFAULT 'cliente',
    mesas_adicionais INTEGER NOT NULL DEFAULT 0,
    valor_adicional INTEGER NOT NULL DEFAULT 0,
    idem TEXT UNIQUE,
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id),
    atualizado_em TEXT,
    atualizado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE reserva_mesas (
    reserva_id INTEGER NOT NULL REFERENCES reservas(id),
    mesa_id INTEGER NOT NULL REFERENCES mesas(id),
    PRIMARY KEY (reserva_id, mesa_id)
  );
  CREATE TABLE pedidos_v3 (
    id INTEGER PRIMARY KEY,
    canal TEXT NOT NULL DEFAULT 'mesa' CHECK (canal IN ('mesa','retirada')),
    ocupacao_id INTEGER REFERENCES ocupacoes(id),
    mesa_id INTEGER REFERENCES mesas(id),
    turno_id INTEGER NOT NULL REFERENCES turnos(id),
    sessao_cliente TEXT NOT NULL,
    idem TEXT NOT NULL,
    total INTEGER NOT NULL CHECK (total > 0),
    status TEXT NOT NULL CHECK (status IN ('aguardando_pagamento','pago','cancelado')),
    observacao TEXT NOT NULL DEFAULT '',
    criado_em TEXT NOT NULL,
    quitado_em TEXT,
    cancelado_por INTEGER REFERENCES equipe(id),
    origem TEXT NOT NULL DEFAULT 'cliente',
    garcom_id INTEGER REFERENCES equipe(id),
    codigo TEXT UNIQUE,
    nome_cliente TEXT,
    telefone TEXT,
    previsao_em TEXT,
    retirado_em TEXT,
    retirado_por INTEGER REFERENCES equipe(id),
    UNIQUE (sessao_cliente, idem),
    CHECK (canal = 'retirada' OR (mesa_id IS NOT NULL AND ocupacao_id IS NOT NULL))
  );
  INSERT INTO pedidos_v3 (id, canal, ocupacao_id, mesa_id, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, quitado_em, cancelado_por, origem, garcom_id)
    SELECT id, 'mesa', ocupacao_id, mesa_id, turno_id, sessao_cliente, idem, total, status, observacao, criado_em, quitado_em, cancelado_por, origem, garcom_id FROM pedidos;
  DROP TABLE pedidos;
  ALTER TABLE pedidos_v3 RENAME TO pedidos;
  CREATE TABLE retirada_historico (
    id INTEGER PRIMARY KEY,
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
    etapa TEXT NOT NULL,
    previsao_em TEXT,
    nota TEXT NOT NULL DEFAULT '',
    quando TEXT NOT NULL,
    por TEXT NOT NULL
  );
  INSERT OR IGNORE INTO config (chave, valor) VALUES
    ('reserva_duracao_min', '120'), ('reserva_abertura', '18:00'), ('reserva_ultimo_horario', '22:30'),
    ('reserva_tolerancia_min', '15'), ('reserva_max_mesas_unidas', '4'), ('reserva_valor_mesa_adicional', '0'),
    ('reserva_sinal', '0'), ('retirada_ativa', '1'), ('retirada_minutos_base', '5'), ('retirada_minutos_por_item_na_fila', '2');
  `,
  // 4 · Etapa 3: insumos, ficha técnica, movimentos de estoque, fornecedores, compras, contas a pagar e receber, repasses.
  `
  CREATE TABLE insumos (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
    unidade TEXT NOT NULL CHECK (unidade IN ('un','g','ml')),
    estoque INTEGER NOT NULL DEFAULT 0,
    estoque_minimo INTEGER NOT NULL DEFAULT 0,
    custo_medio REAL NOT NULL DEFAULT 0,
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL
  );
  CREATE TABLE ficha_tecnica (
    produto_id INTEGER NOT NULL REFERENCES produtos(id),
    insumo_id INTEGER NOT NULL REFERENCES insumos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    PRIMARY KEY (produto_id, insumo_id)
  );
  CREATE TABLE fornecedores (
    id INTEGER PRIMARY KEY,
    nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
    documento TEXT NOT NULL DEFAULT '',
    contato TEXT NOT NULL DEFAULT '',
    ativo INTEGER NOT NULL DEFAULT 1,
    criado_em TEXT NOT NULL
  );
  CREATE TABLE compras (
    id INTEGER PRIMARY KEY,
    fornecedor_id INTEGER NOT NULL REFERENCES fornecedores(id),
    nota TEXT NOT NULL DEFAULT '',
    data TEXT NOT NULL,
    total INTEGER NOT NULL CHECK (total > 0),
    status TEXT NOT NULL DEFAULT 'registrada' CHECK (status IN ('registrada','cancelada')),
    idem TEXT UNIQUE,
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE compra_itens (
    id INTEGER PRIMARY KEY,
    compra_id INTEGER NOT NULL REFERENCES compras(id),
    insumo_id INTEGER NOT NULL REFERENCES insumos(id),
    quantidade INTEGER NOT NULL CHECK (quantidade > 0),
    custo_total INTEGER NOT NULL CHECK (custo_total >= 0)
  );
  CREATE TABLE estoque_movimentos (
    id INTEGER PRIMARY KEY,
    insumo_id INTEGER NOT NULL REFERENCES insumos(id),
    tipo TEXT NOT NULL CHECK (tipo IN ('compra','venda','cancelamento','ajuste','inicial')),
    quantidade INTEGER NOT NULL,
    saldo_apos INTEGER NOT NULL,
    custo_unit REAL NOT NULL DEFAULT 0,
    compra_id INTEGER REFERENCES compras(id),
    pedido_id INTEGER REFERENCES pedidos(id),
    item_id INTEGER REFERENCES itens(id),
    motivo TEXT NOT NULL DEFAULT '',
    quando TEXT NOT NULL,
    por TEXT NOT NULL
  );
  CREATE INDEX estoque_mov_insumo ON estoque_movimentos(insumo_id, id);
  CREATE INDEX estoque_mov_pedido ON estoque_movimentos(pedido_id);
  CREATE TABLE repasses (
    id INTEGER PRIMARY KEY,
    meio TEXT NOT NULL,
    data TEXT NOT NULL,
    bruto INTEGER NOT NULL,
    taxas INTEGER NOT NULL,
    liquido_previsto INTEGER NOT NULL,
    recebido INTEGER NOT NULL,
    diferenca INTEGER NOT NULL,
    referencia TEXT NOT NULL DEFAULT '',
    criado_em TEXT NOT NULL,
    criado_por INTEGER REFERENCES equipe(id)
  );
  CREATE TABLE contas (
    id INTEGER PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('pagar','receber')),
    categoria TEXT NOT NULL DEFAULT '',
    descricao TEXT NOT NULL,
    valor INTEGER NOT NULL CHECK (valor > 0),
    taxa INTEGER NOT NULL DEFAULT 0,
    liquido INTEGER NOT NULL,
    vencimento TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','baixada','cancelada')),
    fornecedor_id INTEGER REFERENCES fornecedores(id),
    compra_id INTEGER REFERENCES compras(id),
    recebimento_id INTEGER UNIQUE REFERENCES recebimentos(id),
    repasse_id INTEGER REFERENCES repasses(id),
    meio TEXT,
    baixa_valor INTEGER,
    baixa_meio TEXT,
    baixa_referencia TEXT,
    baixado_em TEXT,
    baixado_por INTEGER REFERENCES equipe(id),
    criado_em TEXT NOT NULL,
    criado_por TEXT NOT NULL
  );
  CREATE INDEX contas_tipo_status ON contas(tipo, status, vencimento);
  ${CONVERTER_ESTOQUE}
  INSERT OR IGNORE INTO config (chave, valor) VALUES
    ('taxa_pix_bp', '99'), ('prazo_pix_dias', '0'), ('taxa_cartao_bp', '299'), ('prazo_cartao_dias', '30');
  `,
  // 5 · Login único: usuário por pessoa, vários perfis, caixa, contas de cliente, sessões por aparelho.
  // Também: observação por item, ambiente da mesa e cobrança de cartão de teste no celular.
  (db) => {
    db.exec(`
    CREATE TABLE equipe_v5 (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      login TEXT NOT NULL DEFAULT '',
      papel TEXT NOT NULL CHECK (papel IN ('gestor','garcom','cozinha','caixa')),
      pin_hash TEXT NOT NULL,
      trocar_senha INTEGER NOT NULL DEFAULT 0,
      ativo INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT
    );
    INSERT INTO equipe_v5 (id, nome, papel, pin_hash, ativo, criado_em) SELECT id, nome, papel, pin_hash, ativo, criado_em FROM equipe;
    DROP TABLE equipe;
    ALTER TABLE equipe_v5 RENAME TO equipe;
    CREATE TABLE equipe_perfis (
      equipe_id INTEGER NOT NULL REFERENCES equipe(id),
      papel TEXT NOT NULL CHECK (papel IN ('gestor','garcom','cozinha','caixa')),
      PRIMARY KEY (equipe_id, papel)
    );
    INSERT INTO equipe_perfis (equipe_id, papel) SELECT id, papel FROM equipe;
    CREATE TABLE clientes (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      telefone TEXT UNIQUE,
      email TEXT UNIQUE,
      senha_hash TEXT NOT NULL,
      trocar_senha INTEGER NOT NULL DEFAULT 0,
      ativo INTEGER NOT NULL DEFAULT 1,
      criado_em TEXT NOT NULL
    );
    ALTER TABLE sessoes ADD COLUMN cliente_id INTEGER REFERENCES clientes(id);
    ALTER TABLE sessoes ADD COLUMN aparelho TEXT NOT NULL DEFAULT '';
    ALTER TABLE sessoes ADD COLUMN ultimo_uso TEXT;
    UPDATE sessoes SET revogada = 1 WHERE tipo = 'equipe';
    CREATE TABLE acesso_falhas (id INTEGER PRIMARY KEY, login TEXT NOT NULL, ip TEXT NOT NULL, quando TEXT NOT NULL);
    CREATE INDEX acesso_falhas_ip ON acesso_falhas(ip, quando);
    ALTER TABLE pedidos ADD COLUMN cliente_id INTEGER REFERENCES clientes(id);
    ALTER TABLE reservas ADD COLUMN cliente_id INTEGER REFERENCES clientes(id);
    ALTER TABLE itens ADD COLUMN observacao TEXT NOT NULL DEFAULT '';
    ALTER TABLE mesas ADD COLUMN ambiente TEXT NOT NULL DEFAULT 'Salão';
    CREATE TABLE tentativas_v5 (
      id INTEGER PRIMARY KEY,
      pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
      meio TEXT NOT NULL CHECK (meio IN ('pix','cartao')),
      valor INTEGER NOT NULL CHECK (valor > 0),
      referencia TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL CHECK (status IN ('pendente','confirmada','expirada','recusada')),
      idem TEXT NOT NULL,
      criada_em TEXT NOT NULL,
      confirmada_em TEXT,
      UNIQUE (pedido_id, idem)
    );
    INSERT INTO tentativas_v5 SELECT id, pedido_id, meio, valor, referencia, status, idem, criada_em, confirmada_em FROM tentativas;
    DROP TABLE tentativas;
    ALTER TABLE tentativas_v5 RENAME TO tentativas;
    INSERT OR IGNORE INTO config (chave, valor) VALUES ('caixa_pode_conferir', '0');
    `);
    const usados = new Set();
    for (const e of db.prepare('SELECT id, nome FROM equipe ORDER BY id').all()) {
      const login = loginLivre(e.nome, (l) => usados.has(l));
      usados.add(login);
      db.prepare('UPDATE equipe SET login = ? WHERE id = ?').run(login, e.id);
    }
    db.exec('CREATE UNIQUE INDEX equipe_login_unico ON equipe(login)');
  },
];
const VERSAO_ATUAL = MIGRACOES.length;

function migrar(db, arquivo, ate = VERSAO_ATUAL) {
  const linha = db.prepare("SELECT valor FROM config WHERE chave = 'versao_esquema'").get();
  let versao = linha ? Number(linha.valor) : 1;
  if (versao >= VERSAO_ATUAL) return;
  const temDados = db.prepare('SELECT COUNT(*) AS n FROM turnos').get().n + db.prepare('SELECT COUNT(*) AS n FROM pedidos').get().n > 0;
  if (arquivo !== ':memory:' && linha && (temDados || versao < VERSAO_ATUAL)) {
    const pasta = path.join(path.dirname(arquivo), 'copias');
    fs.mkdirSync(pasta, { recursive: true });
    const destino = path.join(pasta, `${path.basename(arquivo, '.db')}-v${versao}-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
    db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
  }
  db.exec('PRAGMA foreign_keys = OFF');
  while (versao < ate) {
    versao++;
    db.exec('BEGIN');
    try {
      const passo = MIGRACOES[versao - 1];
      if (typeof passo === 'function') passo(db); else db.exec(passo);
      const solto = db.prepare('PRAGMA foreign_key_check').get();
      if (solto) throw new Error(`vínculo perdido em ${solto.table}`);
      db.prepare("INSERT INTO config (chave, valor) VALUES ('versao_esquema', ?) ON CONFLICT (chave) DO UPDATE SET valor = excluded.valor").run(String(versao));
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`Falha ao migrar o banco para a versão ${versao}: ${e.message}`);
    }
  }
  db.exec('PRAGMA foreign_keys = ON');
}

function abrir(arquivo) {
  if (arquivo !== ':memory:') fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  const db = new DatabaseSync(arquivo);
  db.exec(SCHEMA);
  migrar(db, arquivo);
  const agora = new Date().toISOString();
  const temEquipe = db.prepare('SELECT COUNT(*) AS n FROM equipe').get().n;
  if (!temEquipe) {
    const insE = db.prepare('INSERT INTO equipe (nome, login, papel, pin_hash, criado_em) VALUES (?,?,?,?,?)');
    for (const [nome, papel, pin] of EQUIPE_INICIAL) {
      const r = insE.run(nome, normalizarLogin(nome), papel, hashPin(pin), agora);
      db.prepare('INSERT INTO equipe_perfis (equipe_id, papel) VALUES (?,?)').run(r.lastInsertRowid, papel);
    }
    const insM = db.prepare('INSERT INTO mesas (id, token, lugares, identificador, criada_em) VALUES (?,?,?,?,?)');
    for (let i = 1; i <= 8; i++) insM.run(i, crypto.randomBytes(9).toString('base64url'), i % 3 === 0 ? 6 : 4, String(i).padStart(2, '0'), agora);
    const insP = db.prepare('INSERT INTO produtos (nome, categoria, descricao, preco, destino, estoque, atualizado_em) VALUES (?,?,?,?,?,?,?)');
    for (const p of PRODUTOS_INICIAIS) insP.run(...p, agora);
    // Tempos de preparo fictícios até a equipe informar os reais.
    const tempos = { 'Costela na brasa': 25, 'Risoto de cogumelos': 20, 'Burger da casa': 15, 'Batata rústica': 12, 'Brownie com sorvete': 8 };
    for (const [n, t] of Object.entries(tempos)) db.prepare('UPDATE produtos SET tempo_preparo = ? WHERE nome = ?').run(t, n);
    db.exec(CONVERTER_ESTOQUE);
    db.prepare("INSERT INTO auditoria (quando, quem, acao, objeto) VALUES (?, 'sistema', 'dados_iniciais', 'banco')").run(agora);
  }
  return db;
}

module.exports = { SCHEMA, migrar, abrir, hashPin, confereHash, normalizarLogin, loginLivre, VERSAO_ATUAL };
