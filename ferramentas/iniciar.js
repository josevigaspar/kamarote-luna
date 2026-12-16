'use strict';
// Início com um clique: liga o sistema, abre o navegador e mostra o endereço e o QR para o celular.
// Usado por "Iniciar Kamarote.cmd". O sistema só atende este computador e a rede local.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { iniciar } = require('../src/server');
const { gerarQR, qrSVG } = require('../src/qr');

const PORTA = Number(process.env.PORT || 3000);
const ARQUIVO = process.env.KL_DB || path.join(__dirname, '..', 'dados', 'kamarote.db');
const FOLHA = path.join(__dirname, '..', '..', 'Acesso pelo celular.html');
const DESCARTAR = /vethernet|virtualbox|vmware|wsl|docker|hyper-v|bluetooth|loopback|tailscale|zerotier|hamachi|vpn/i;

// Endereços que um celular na mesma rede consegue abrir; o Wi-Fi vem primeiro.
function enderecos() {
  return Object.entries(os.networkInterfaces())
    .flatMap(([nome, lista]) => (lista || []).map((i) => ({ nome, ...i })))
    .filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.') && !DESCARTAR.test(i.nome))
    .sort((a, b) => /wi-?fi|wlan|sem fio|wireless/i.test(b.nome) - /wi-?fi|wlan|sem fio|wireless/i.test(a.nome))
    .map((i) => `http://${i.address}:${PORTA}`);
}
function qrNoTerminal(texto) {
  const m = gerarQR(texto).modulos, n = m.length, cor = (y, x) => (m[y]?.[x] ? 0 : 255);
  let saida = '';
  for (let y = -2; y < n + 2; y += 2) {
    saida += '   ';
    for (let x = -2; x < n + 2; x++) { const c = cor(y, x), b = cor(y + 1, x); saida += `\x1b[38;2;${c};${c};${c};48;2;${b};${b};${b}m▀`; }
    saida += '\x1b[0m\n';
  }
  return saida;
}
function gravarFolha(lista) {
  const cartoes = lista.map((e) => `<section>${qrSVG(e, { escala: 8 })}<p><b>${e}</b></p></section>`).join('');
  fs.writeFileSync(FOLHA, `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Acesso pelo celular · Kamarote Luna</title>
<style>body{font:18px/1.5 "Segoe UI",sans-serif;color:#141414;text-align:center;margin:40px}section{display:inline-block;margin:16px}svg{width:280px;height:280px}</style>
<h1>Kamarote Luna no celular</h1><p>Conecte o celular na mesma rede Wi-Fi do computador e aponte a câmera.</p>${cartoes || '<p>Este computador está sem rede. Conecte ao Wi-Fi e inicie o sistema de novo.</p>'}
<p>Atualizado em ${new Date().toLocaleString('pt-BR')}. O endereço pode mudar quando o computador troca de rede.</p></html>`);
}
function abrirNavegador(url) { if (process.platform === 'win32' && !process.env.KL_SEM_NAVEGADOR) execFile('explorer.exe', [url], () => {}); }

(async () => {
  const local = `http://localhost:${PORTA}`;
  const info = await fetch(`${local}/api/info`, { signal: AbortSignal.timeout(1500) }).then((r) => r.json()).catch(() => null);
  if (info?.loja) { console.log('\n  O Kamarote Luna já está aberto neste computador.\n'); abrirNavegador(local + '/entrar'); return; }
  process.on('uncaughtException', (e) => {
    console.error(e.code === 'EADDRINUSE' ? `\n  A porta ${PORTA} está em uso por outro programa. Feche o programa e tente de novo.\n` : `\n  Não foi possível iniciar: ${e.message}\n`);
    process.exit(1);
  });
  await iniciar({ porta: PORTA, arquivo: ARQUIVO, silencioso: true });
  const lista = enderecos();
  let folha = true;
  try { gravarFolha(lista); } catch { folha = false; }
  console.log('\n  KAMAROTE LUNA ESTÁ LIGADO. Pagamentos de teste, nada é cobrado.\n');
  console.log(`  Neste computador:  ${local}`);
  if (lista.length) {
    for (const e of lista) console.log(`  No celular:        ${e}`);
    console.log('\n  Celular na mesma rede Wi-Fi? Aponte a câmera para o código:\n');
    console.log(qrNoTerminal(lista[0]));
    if (folha) console.log('  O mesmo código está no arquivo "Acesso pelo celular.html".');
    console.log('  Se o celular não abrir, execute "Liberar celular.cmd" uma vez.');
  } else console.log('  Sem rede agora. Conecte ao Wi-Fi e inicie de novo para usar o celular.');
  console.log('\n  Deixe esta janela aberta. Fechar a janela desliga o sistema.\n');
  abrirNavegador(local + '/entrar');
})();
