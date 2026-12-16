'use strict';
// Só na demonstração: o sistema fica em /nome-do-repositorio/, e as telas foram escritas para a raiz do site.
// EnderecoDemo traduz os endereços. As telas continuam vendo "/gestor", "/entrar" e assim por diante.
const EnderecoDemo = (() => {
  const base = new URL('..', document.currentScript.src).pathname.slice(0, -1);
  const por = (u) => (typeof u === 'string' && /^\/(?!\/)/.test(u) && !u.startsWith(base + '/') ? base + u : u);
  const buscar = window.fetch.bind(window);
  window.fetch = (u, op) => buscar(por(u), op);
  const canal = new BroadcastChannel('kl-demonstracao');
  window.EventSource = class {
    constructor() {
      this.readyState = 1;
      this.ouvir = (e) => this.onmessage?.({ data: e.data });
      canal.addEventListener('message', this.ouvir);
      setTimeout(() => this.readyState === 1 && this.onopen?.(), 0);
    }
    close() { this.readyState = 2; canal.removeEventListener('message', this.ouvir); }
  };
  const ATRIBUTOS = ['href', 'src', 'action'];
  const acertar = (el) => { for (const a of ATRIBUTOS) { const v = el.getAttribute(a); if (v && por(v) !== v) el.setAttribute(a, por(v)); } };
  const todos = (el) => { if (el.nodeType !== 1) return; acertar(el); el.querySelectorAll('[href^="/"],[src^="/"],[action^="/"]').forEach(acertar); };
  new MutationObserver((l) => { for (const m of l) { if (m.type === 'attributes') acertar(m.target); else m.addedNodes.forEach(todos); } })
    .observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ATRIBUTOS });
  return {
    get pathname() { return location.pathname.slice(base.length) || '/'; },
    get origin() { return location.origin + base; },
    get search() { return location.search; },
    get href() { return location.href; },
    set href(u) { location.href = por(u); },
    replace: (u) => location.replace(por(u)),
    reload: () => location.reload(),
  };
})();
