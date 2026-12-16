'use strict';
// Cardápio e carrinho do cliente, iguais na mesa e na retirada.
// opcoes: { chave, cardapio(): produtos, podePedir(): bool, aoMudar() }
KL.carrinho = ({ chave, cardapio, podePedir, aoMudar }) => {
  const { dinheiro, esc, aviso, id: novoId } = KL;
  const vazio = () => ({ linhas: [], obs: '', idem: novoId() });
  let c;
  try { c = JSON.parse(sessionStorage.getItem(chave)); } catch { /* recomeça */ }
  if (!Array.isArray(c?.linhas)) c = vazio();
  let categoria = '';
  const produto = (id) => cardapio().find((p) => p.id === Number(id));
  // Conteúdo diferente é outro pedido; repetir o mesmo envio nunca duplica.
  const salvar = () => { c.idem = novoId(); sessionStorage.setItem(chave, JSON.stringify(c)); };
  const qtd = () => c.linhas.reduce((a, l) => a + l.qtd, 0);
  const total = () => c.linhas.reduce((a, l) => a + (produto(l.produto_id)?.preco || 0) * l.qtd, 0);
  const doProduto = (id) => c.linhas.filter((l) => l.produto_id === id).reduce((a, l) => a + l.qtd, 0);

  function mudar(i, n) {
    const l = c.linhas[i], p = produto(l.produto_id);
    if (n > 0 && p.estoque !== null && doProduto(p.id) >= p.estoque) return aviso(`Restam ${p.estoque} de ${p.nome}.`);
    l.qtd += n;
    if (l.qtd < 1) c.linhas.splice(i, 1);
    salvar(); aoMudar();
  }
  const botoes = (p, n, menos, mais) => `<div class="qtd">${n ? `<button aria-label="Tirar um ${esc(p.nome)}" ${menos}>−</button><span aria-label="${n} no pedido">${n}</span>` : ''}<button aria-label="Adicionar ${esc(p.nome)}" ${mais} ${p.podeVender && podePedir() ? '' : 'disabled'}>+</button></div>`;

  return {
    qtd, total,
    vazio: () => !c.linhas.length,
    corpo: () => ({ itens: c.linhas, observacao: c.obs, idem: c.idem }),
    limpar() { c = vazio(); sessionStorage.removeItem(chave); },
    // Tira o que saiu do cardápio ou esgotou enquanto o cliente escolhia.
    conferir() {
      const antes = c.linhas.length;
      c.linhas = c.linhas.filter((l) => produto(l.produto_id)?.podeVender);
      if (c.linhas.length !== antes) { salvar(); aviso('Um item do seu pedido acabou e foi retirado.', true); }
    },
    rotulo: () => `Ver pedido (${qtd()}), ${dinheiro(total())}`,
    cardapio() {
      const cats = [...new Set(cardapio().map((p) => p.categoria))];
      if (!cats.length) return '<p class="vazio">O cardápio está sendo montado. Fale com a equipe.</p>';
      if (categoria && !cats.includes(categoria)) categoria = '';
      return `<div class="chips fixos" role="group" aria-label="Categorias">${['', ...cats].map((x) => `<button data-categoria="${esc(x)}" aria-pressed="${categoria === x}">${esc(x || 'Tudo')}</button>`).join('')}</div>`
        + cats.filter((x) => !categoria || x === categoria).map((x) => `<h2 class="categoria">${esc(x)}</h2>${cardapio().filter((p) => p.categoria === x).map((p) => `<div class="prod ${p.podeVender ? '' : 'fora'}"><div><b>${esc(p.nome)}</b><span class="sub">${esc(p.descricao)}</span><div class="num">${dinheiro(p.preco)}${p.esgotado ? ' <span class="selo erro">Esgotado</span>' : p.estoque !== null && p.estoque <= 5 ? ` <span class="selo alerta">Restam ${p.estoque}</span>` : ''}</div></div>
          ${botoes(p, doProduto(p.id), `data-tirar="${p.id}"`, `data-por="${p.id}"`)}</div>`).join('')}`).join('');
    },
    revisao: () => `<div class="comanda"><h2>Seu pedido</h2>${c.linhas.map((l, i) => {
      const p = produto(l.produto_id);
      return `<div class="item-revisao"><div class="linha-comanda"><div><b>${esc(p.nome)}</b><span class="sub num">${dinheiro(p.preco * l.qtd)}</span></div>${botoes(p, l.qtd, `data-linha="${i}" data-n="-1"`, `data-linha="${i}" data-n="1"`)}</div>
        <input data-obs="${i}" maxlength="140" value="${esc(l.observacao)}" placeholder="Alguma mudança? Ex.: sem cebola" aria-label="Observação de ${esc(p.nome)}"></div>`;
    }).join('')}
      <label>Recado para o pedido todo (opcional)<input data-obs="geral" maxlength="300" value="${esc(c.obs)}"></label>
      <div class="linha-comanda total"><b>Total</b><b class="num">${dinheiro(total())}</b></div></div>`,
    // Devolve true quando o clique era do cardápio ou do carrinho.
    clique(b) {
      if (b.dataset.categoria !== undefined) { categoria = b.dataset.categoria; aoMudar(); return true; }
      if (b.dataset.linha) { mudar(Number(b.dataset.linha), Number(b.dataset.n)); return true; }
      const id = Number(b.dataset.por || b.dataset.tirar);
      if (!id) return false;
      let i = c.linhas.findIndex((l) => l.produto_id === id && !l.observacao);
      if (i < 0) i = c.linhas.findIndex((l) => l.produto_id === id);
      if (b.dataset.por) {
        if (i < 0) { c.linhas.push({ produto_id: id, qtd: 0, observacao: '' }); i = c.linhas.length - 1; }
        mudar(i, 1);
      } else if (i >= 0) mudar(i, -1);
      document.querySelector(`[data-por="${id}"]`)?.focus({ preventScroll: true });
      return true;
    },
    digitou(el) {
      if (el.dataset.obs === undefined) return;
      if (el.dataset.obs === 'geral') c.obs = el.value; else c.linhas[el.dataset.obs].observacao = el.value;
      salvar();
    },
  };
};

// Cobrança de teste no celular: igual para Pix e cartão. A pessoa escolhe a resposta do banco de teste.
KL.cobranca = (t, cancelar) => {
  const { dinheiro, esc } = KL, cartao = t.meio === 'cartao';
  return `<div class="cobranca"><b>${cartao ? 'Cartão' : 'Pix'} de ${dinheiro(t.valor)}</b>
    ${cartao ? '<p class="sub">Em operação real, o checkout seguro do banco abre aqui. Este sistema nunca pede nem guarda o número do cartão.</p>' : `<p class="sub">Código copia e cola (teste)</p><div class="pix-codigo">${esc(t.referencia)}</div>`}
    <div class="opcoes-pag"><button class="primario" data-teste="confirmar" data-meio="${t.meio}" data-ref="${esc(t.referencia)}">Simular pagamento aprovado<small>Ambiente de teste. Nenhum valor é cobrado.</small></button>
      <button data-teste="recusar" data-meio="${t.meio}" data-ref="${esc(t.referencia)}">Simular recusa do banco</button>
      ${cartao ? '' : `<button data-copiar="${esc(t.referencia)}">Copiar código</button>`}
      <button class="link" ${cancelar}>Cancelar e escolher outra forma</button></div></div>`;
};
KL.recusa = (r) => (r ? `<p class="recusa" role="alert"><b>${r.meio === 'cartao' ? 'Cartão' : 'Pix'} recusado.</b> Nada foi cobrado. Tente de novo ou escolha outra forma.</p>` : '');
// Devolve true quando o clique era da cobrança de teste.
KL.cliqueCobranca = async (b, recarregar) => {
  if (b.dataset.copiar) { try { await navigator.clipboard.writeText(b.dataset.copiar); KL.aviso('Código copiado.'); } catch { KL.aviso('Não foi possível copiar. Selecione o código.'); } return true; }
  if (!b.dataset.teste) return false;
  b.disabled = true;
  try { await KL.api('POST', `/api/provedor-teste/${b.dataset.meio}/${encodeURIComponent(b.dataset.ref)}/${b.dataset.teste}`); if (b.dataset.teste === 'confirmar') KL.aviso('Pagamento de teste aprovado.'); } catch (e) { KL.aviso(e.message, true); }
  await recarregar();
  return true;
};
// Quem tem conta vê o próprio nome; quem não tem, o convite para entrar.
KL.linkConta = async () => {
  const a = document.querySelector('#linkConta');
  if (!a) return null;
  try { const { usuario: u } = await KL.api('GET', '/api/eu'); if (u) { a.textContent = u.nome.split(' ')[0]; a.href = '/conta'; } else a.href = '/entrar?voltar=' + encodeURIComponent(EnderecoDemo.pathname); return u; } catch { return null; }
};
