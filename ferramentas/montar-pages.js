'use strict';
// Monta em docs/ a demonstração publicada no GitHub Pages. Uso: npm run pages
// O banco da demonstração é criado do zero, só com dados fictícios. A pasta dados/ não é lida.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');

const RAIZ = path.join(__dirname, '..');
const AQUI = path.join(__dirname, 'pages');
const DOCS = path.join(RAIZ, 'docs');
const ler = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const gravar = (nome, texto) => { const d = path.join(DOCS, nome); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.writeFileSync(d, texto); };
function trocar(texto, de, para, onde) { if (!texto.includes(de)) throw new Error(`Não achei em ${onde}: ${de}`); return texto.replaceAll(de, para); }

fs.rmSync(DOCS, { recursive: true, force: true });
fs.mkdirSync(DOCS);

// ---------- Banco fictício novo ----------
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-pages-'));
try {
  const arquivo = path.join(pasta, 'demonstracao.db');
  require('../src/db').abrir(arquivo).close();
  execFileSync(process.execPath, ['--no-warnings', path.join(__dirname, 'dados-ficticios.js'), arquivo], { stdio: 'inherit' });
  const db = new DatabaseSync(arquivo);
  db.exec('PRAGMA journal_mode = DELETE; VACUUM');
  db.close();
  fs.copyFileSync(arquivo, path.join(DOCS, 'demonstracao.db'));
} finally { fs.rmSync(pasta, { recursive: true, force: true }); }

// ---------- Telas ----------
// Os arquivos de public/ não mudam: só os endereços e os textos que dizem onde a pessoa está.
const PUB = path.join(RAIZ, 'public');
for (const nome of fs.readdirSync(PUB)) {
  if (nome.endsWith('.html')) {
    gravar('telas/' + nome, ler(PUB, nome).replace(/(href|src)="\/static\//g, '$1="@BASE@static/').replace('<link rel="stylesheet"', '<script src="@BASE@static/endereco.js"></script><link rel="stylesheet"'));
  } else if (nome.endsWith('.js')) {
    let t = ler(PUB, nome).replace(/\blocation\./g, 'EnderecoDemo.');
    if (nome === 'comum.js') t = trocar(t, 'Pagamentos de teste: nenhum valor é cobrado', 'Demonstração: pedidos, reservas e pagamentos não são reais e ficam só neste navegador', nome);
    if (nome === 'entrar.js') t = trocar(t, 'Principal, com pagamentos de teste', 'Demonstração, com pagamentos de teste', nome);
    gravar('static/' + nome, t);
  } else { fs.mkdirSync(path.join(DOCS, 'static'), { recursive: true }); fs.copyFileSync(path.join(PUB, nome), path.join(DOCS, 'static', nome)); }
}
gravar('static/endereco.js', ler(AQUI, 'endereco.js'));

// ---------- Página que prepara a primeira visita (também atende endereços diretos, pelo 404) ----------
const nomeRepo = process.env.KL_REPO || 'kamarote-luna';
const base = `/${nomeRepo}/`;
for (const nome of fs.readdirSync(path.join(DOCS, 'telas'))) gravar('telas/' + nome, ler(DOCS, 'telas', nome).replaceAll('@BASE@', base));
const abertura = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Kamarote Luna</title><link rel="stylesheet" href="${base}static/estilo.css"></head>
<body><main style="min-height:100vh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;text-align:center">
<img src="${base}static/kamarote-luna.png" alt="" width="120" height="120"><p id="aviso" role="status">Preparando a demonstração…</p></main>
<script src="${base}abrir.js"></script></body></html>
`;
gravar('index.html', abertura); gravar('404.html', abertura);
gravar('abrir.js', ler(AQUI, 'abrir.js'));
gravar('.nojekyll', '\n');

// ---------- Um arquivo só com o sistema inteiro ----------
const LIB = path.join(AQUI, 'bibliotecas');
const modulos = {};
const juntar = (id, codigo) => { modulos[id] = codigo; };
for (const n of fs.readdirSync(LIB)) if (/^noble-.*\.js$/.test(n)) juntar('noble/' + n.slice(6, -3), ler(LIB, n).replace(/require\("(?:\.\/|@noble\/hashes\/)([\w]+?)(?:\.js)?"\)/g, 'require("noble/$1")'));
juntar('node-no-navegador', ler(AQUI, 'node-no-navegador.js'));
juntar('servidor-no-navegador', ler(AQUI, 'servidor-no-navegador.js'));
for (const n of ['server', 'db', 'regras', 'qr', 'copias']) juntar(`/src/${n}`, ler(RAIZ, 'src', n + '.js'));
for (const n of fs.readdirSync(path.join(RAIZ, 'src', 'modulos'))) juntar('/src/modulos/' + n.slice(0, -3), ler(RAIZ, 'src', 'modulos', n));
juntar('/ferramentas/trazer-turno', ler(RAIZ, 'ferramentas', 'trazer-turno.js'));
juntar('/package.json', 'module.exports = ' + JSON.stringify({ version: require('../package.json').version }) + ';');
gravar('sw.js', `// Gerado por ferramentas/montar-pages.js. Não edite aqui: mude src/ e rode "npm run pages".
// Inclui sql.js 1.13.0 (MIT) e @noble/hashes 1.8.0 (MIT). Licenças em ferramentas/pages/bibliotecas.
${ler(LIB, 'sql-wasm.js')}
;(() => {
const SAIDA = { saida: true };
const processo = { argv: ['', ''], env: {}, exit() { throw SAIDA; }, SAIDA };
const prontos = { processo: { exports: processo } };
let node = null;
const codigo = {
${Object.entries(modulos).map(([id, c]) => `${JSON.stringify(id)}(module, exports, require, __dirname, process, Buffer) {\n${c}\n}`).join(',\n')}
};
function carregar(id, de) {
  if (id.startsWith('node:')) return node.modulos[id];
  if (id[0] === '.') { const p = de.split('/').slice(0, -1); for (const x of id.split('/')) { if (x === '..') p.pop(); else if (x !== '.') p.push(x); } id = '/' + p.filter(Boolean).join('/'); }
  if (prontos[id]) return prontos[id].exports;
  if (!codigo[id]) throw new Error('Módulo ausente: ' + id);
  const m = prontos[id] = { exports: {} };
  const exigir = (x) => carregar(x, id);
  exigir.main = null;
  try { codigo[id](m, m.exports, exigir, id.split('/').slice(0, -1).join('/') || '/', processo, node && node.Buffer); } catch (e) { delete prontos[id]; throw e; }
  return m.exports;
}
node = carregar('node-no-navegador', '');
carregar('servidor-no-navegador', '');
})();
`);
fs.copyFileSync(path.join(LIB, 'sql-wasm.wasm'), path.join(DOCS, 'sql-wasm.wasm'));
console.log(`Pronto: docs/ montada para ${base}`);
