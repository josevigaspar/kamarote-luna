'use strict';
// Primeira visita: prepara a demonstração neste navegador e recarrega o endereço pedido.
(async () => {
  const base = new URL('.', document.currentScript.src).pathname;
  const aviso = document.querySelector('#aviso');
  const falhar = (t) => { aviso.textContent = t; };
  if (!('serviceWorker' in navigator)) return falhar('Este navegador não permite abrir a demonstração. Tente no Chrome, Edge ou Safari, fora da janela anônima.');
  try {
    const tentativas = Number(sessionStorage.getItem('kl-abrir') || 0);
    if (tentativas > 3) { sessionStorage.removeItem('kl-abrir'); return falhar('Não foi possível abrir a demonstração. Recarregue a página para tentar de novo.'); }
    const registro = await navigator.serviceWorker.register(base + 'sw.js', { scope: base });
    const sw = registro.installing || registro.waiting || registro.active;
    if (sw.state !== 'activated') await new Promise((ok, erro) => sw.addEventListener('statechange', () => { if (sw.state === 'activated') ok(); if (sw.state === 'redundant') erro(new Error('a preparação foi interrompida')); }));
    sessionStorage.setItem('kl-abrir', tentativas + 1);
    location.reload();
  } catch (e) { falhar('Não foi possível abrir a demonstração: ' + e.message); }
})();
