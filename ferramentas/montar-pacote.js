'use strict';
// Monta a pasta portátil para outro computador Windows 64 bits: sistema, dados atuais e o Node.js junto.
// Uso: npm run pacote. Pode rodar com o sistema ligado. Nada é enviado pela internet.
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { conferir } = require('../src/copias');

if (process.platform !== 'win32' || process.arch !== 'x64') { console.error('Rode em um Windows de 64 bits.'); process.exit(1); }
const RAIZ = path.join(__dirname, '..');
const carimbo = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const destino = path.join(RAIZ, '..', 'entrega', carimbo, 'Kamarote Luna');
const sis = path.join(destino, 'sistema');
fs.mkdirSync(path.join(sis, 'dados'), { recursive: true });
for (const p of ['public', 'src', 'ferramentas', 'test', 'package.json', 'COMO_USAR.md']) fs.cpSync(path.join(RAIZ, p), path.join(sis, p), { recursive: true });

// Cópia consistente do banco, mesmo com o sistema em uso. Os acessos abertos neste computador não vão junto.
const banco = path.join(sis, 'dados', 'kamarote.db');
const origem = new DatabaseSync(path.join(RAIZ, 'dados', 'kamarote.db'));
origem.exec(`VACUUM INTO '${banco.replace(/'/g, "''")}'`);
origem.close();
const copia = new DatabaseSync(banco);
copia.exec('DELETE FROM sessoes; VACUUM');
copia.close();

fs.mkdirSync(path.join(destino, 'programa'));
fs.copyFileSync(process.execPath, path.join(destino, 'programa', 'node.exe'));
fs.writeFileSync(path.join(destino, 'programa', 'LICENCA.txt'), `Node.js ${process.version}, distribuído sob a licença MIT. Copyright Node.js contributors.\r\nTexto completo: https://github.com/nodejs/node/blob/${process.version}/LICENSE\r\n`);

const cmd = (nome, linhas) => fs.writeFileSync(path.join(destino, nome), ['@echo off', 'chcp 65001 >nul', 'cd /d "%~dp0"', ...linhas, ''].join('\r\n'));
const CONFERE = 'if not exist "programa\\node.exe" (echo Extraia a pasta inteira do arquivo ZIP antes de abrir. & pause & exit /b 1)';
cmd('Iniciar Kamarote.cmd', ['title Kamarote Luna', CONFERE, '"programa\\node.exe" --no-warnings "sistema\\ferramentas\\iniciar.js"', 'echo.', 'pause']);
cmd('Atualizar demonstracao.cmd', ['title Kamarote Luna', CONFERE, '"programa\\node.exe" --no-warnings "sistema\\ferramentas\\trazer-turno.js"', 'echo.', 'pause']);
cmd('Liberar celular.cmd', ['title Kamarote Luna', CONFERE,
  'set "KL_ARQUIVO=%~f0"', 'net session >nul 2>&1',
  'if not errorlevel 1 goto liberar', 'echo O Windows vai pedir autorizacao.', 'powershell -NoProfile -Command "Start-Process -FilePath $env:KL_ARQUIVO -Verb RunAs"', 'exit /b', ':liberar',
  'netsh advfirewall firewall delete rule name=all dir=in program="%~dp0programa\\node.exe" >nul 2>&1',
  'netsh advfirewall firewall add rule name="Kamarote Luna (rede local)" dir=in action=allow protocol=TCP localport=3000 remoteip=localsubnet program="%~dp0programa\\node.exe"',
  'echo Pronto. Celulares na mesma rede podem abrir o sistema.', 'pause']);
fs.writeFileSync(path.join(destino, 'LEIA-ME.txt'), '﻿' + `KAMAROTE LUNA - COMO USAR EM OUTRO COMPUTADOR

Precisa de Windows 10 ou 11 de 64 bits. Não precisa instalar nada nem ter internet.

1. Copie o arquivo ZIP para o outro computador, clique nele com o botão direito e escolha "Extrair tudo".
   Use uma pasta comum, como Documentos. Não abra de dentro do ZIP.
2. Abra "Iniciar Kamarote.cmd". Se o Windows avisar que o arquivo veio de outro computador,
   clique em "Mais informações" e em "Executar assim mesmo".
3. Se o Windows perguntar sobre a rede, marque redes privadas e públicas e permita o acesso.
4. O navegador abre na tela de entrada. Gestão: usuário marta, PIN 1234.
   Os outros acessos estão em sistema\\COMO_USAR.md.

NO CELULAR
1. Conecte o celular na mesma rede Wi-Fi do computador.
2. Aponte a câmera para o código da janela preta, ou abra "Acesso pelo celular.html" no computador.
3. Se não abrir, execute "Liberar celular.cmd" uma vez e aceite a autorização.
   Redes de visitantes costumam bloquear a conversa entre aparelhos. Nesse caso, use outra rede.

BOM SABER
- Deixe a janela preta aberta. Fechar a janela desliga o sistema.
- Antes de demonstrar, execute "Atualizar demonstracao.cmd" e recarregue as telas.
  Isso traz o turno aberto para a hora atual.
- Cada computador tem o seu próprio banco. O que for feito em um não aparece no outro.
- Os dados ficam em sistema\\dados. Para guardar ou mudar de computador, copie a pasta inteira com o sistema desligado.
- Os pagamentos são de teste. Nada é cobrado e nada é publicado na internet.
- Os PINs são simples, para teste. Use só em rede de confiança.
`.replace(/\n/g, '\r\n'));
console.log(JSON.stringify({ destino, banco: conferir(banco) }));
