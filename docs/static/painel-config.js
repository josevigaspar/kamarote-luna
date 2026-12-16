'use strict';
// Configurações: dados do restaurante, regras da operação, pagamentos, cópias e informações do sistema.
(() => {
  if (KLP.papel !== 'gestor') return;
  const { esc, api, aviso, paraCampo, centavos, dataHora } = KL;
  const P = KLP;
  const SECOES = [['loja', 'Dados do restaurante'], ['reservas', 'Reservas'], ['retirada', 'Retirada'], ['caixa', 'Caixa'], ['pagamentos', 'Pagamentos e taxas'], ['acesso', 'Usuários e permissões'], ['copias', 'Cópias de segurança'], ['sistema', 'Sobre o sistema']];
  const TEXTO = {
    loja: 'Identificam a casa no sistema. Nome, endereço, telefone e horário aparecem para o cliente.',
    reservas: 'Valem para as próximas reservas. As já confirmadas não mudam.',
    retirada: 'A previsão mostrada ao cliente soma o tempo de balcão, o tempo do prato e a fila da cozinha.',
    caixa: 'Quem confere as gavetas no fim do turno.',
  };
  const LARGOS = ['loja_endereco', 'loja_horario', 'loja_razao'];

  function campo(p) {
    if (p.tipo === 'bool') return `<label class="check campo-largo"><input type="checkbox" name="${p.chave}" ${p.valor === '1' ? 'checked' : ''}> ${esc(p.rotulo)}</label>`;
    const tipo = p.tipo === 'hora' ? 'type="time"' : p.formato === 'dinheiro' ? 'inputmode="decimal"' : p.tipo === 'int' ? `type="number" min="${p.min}" max="${p.max}"` : `maxlength="${p.max}"`;
    return `<label class="${LARGOS.includes(p.chave) ? 'campo-largo' : ''}">${esc(p.rotulo)}<input name="${p.chave}" value="${esc(p.formato === 'dinheiro' ? paraCampo(Number(p.valor || 0)) : p.valor)}" ${tipo}>${p.dica ? `<span class="dica">${esc(p.dica)}</span>` : ''}</label>`;
  }
  const bloco = (titulo, texto, miolo) => `<section class="painel"><h2>${titulo}</h2>${texto ? `<p class="dica">${texto}</p>` : ''}${miolo}</section>`;
  const formulario = (grupo) => `<form data-form="politicas" data-grupo="${grupo}"><div class="politicas">${P.dados.politicas.filter((p) => p.grupo === grupo).map(campo).join('')}</div><div class="rodape-form"><button class="primario" type="submit">Salvar alterações</button><span class="dica">Fica registrado no histórico com seu nome.</span></div></form>`;

  const PERMISSOES = [['Receber pagamentos e cuidar da própria gaveta', 1, 1, 1, 0], ['Atender mesas, lançar rodadas e entregar', 1, 0, 1, 0], ['Vender no balcão e entregar retiradas', 1, 1, 1, 0], ['Iniciar e concluir preparo', 1, 0, 0, 1], ['Abrir e fechar turno, conferir gavetas', 1, 0, 0, 0], ['Estoque, compras, financeiro e relatórios', 1, 0, 0, 0], ['Cadastros, configurações e histórico', 1, 0, 0, 0]];
  const telas = {
    pagamentos() {
      const d = P.carregarAba('financeiro', '/api/gestor/financeiro?tipo=pagar&status=aberta');
      if (!d) return '<p class="vazio">Carregando…</p>';
      const t = d.resumo.taxas, pc = (v) => (v / 100).toFixed(2).replace('.', ',');
      return bloco('Formas de pagamento', '', `<div class="rolagem" style="margin-top:10px"><table class="tabela"><thead><tr><th>Forma</th><th>Situação</th><th>Como funciona hoje</th></tr></thead><tbody>
          <tr><td><b>Dinheiro</b></td><td><span class="selo ok">Ativo</span></td><td>Entra na gaveta de quem recebe, com troco calculado.</td></tr>
          <tr><td><b>Pix</b></td><td><span class="selo alerta">Em teste</span></td><td>Código simulado. Nada é cobrado até contratar o fornecedor.</td></tr>
          <tr><td><b>Cartão</b></td><td><span class="selo alerta">Em teste</span></td><td>Registro manual do valor aprovado na maquininha.</td></tr></tbody></table></div>`)
        + bloco('Taxas e prazos de repasse', 'Valores fictícios até a escolha do fornecedor. Valem para os próximos recebimentos.', `<form data-form="taxas"><div class="politicas">
          <label>Taxa do Pix (%)<input name="taxa_pix_bp" inputmode="decimal" value="${pc(t.pix)}"></label><label>Prazo do Pix (dias)<input name="prazo_pix_dias" type="number" min="0" value="${t.prazoPix}"></label>
          <label>Taxa do cartão (%)<input name="taxa_cartao_bp" inputmode="decimal" value="${pc(t.cartao)}"></label><label>Prazo do cartão (dias)<input name="prazo_cartao_dias" type="number" min="0" value="${t.prazoCartao}"></label></div>
          <div class="rodape-form"><button class="primario" type="submit">Salvar alterações</button></div></form>`);
    },
    acesso: () => bloco('O que cada perfil pode fazer', 'Uma pessoa pode ter mais de um perfil. Em Minha conta, cada uma troca a própria senha e encerra aparelhos.', `<div class="rolagem" style="margin-top:10px"><table class="tabela"><thead><tr><th>Permissão</th><th>Gestão</th><th>Caixa</th><th>Garçom</th><th>Cozinha</th></tr></thead><tbody>
      ${PERMISSOES.map(([t, ...v]) => `<tr><td>${t}</td>${v.map((x) => `<td>${x ? '<b>Sim</b>' : '<span class="sub">Não</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="acoes" style="margin-top:28px"><button class="primario" data-aba="equipe">Abrir usuários</button></div>`),
    copias: () => P.vistas.seguranca(),
    sistema() {
      const i = P.carregarAba('info', '/api/info');
      if (!i) return '<p class="vazio">Carregando…</p>';
      const t = P.dados.turno;
      return bloco('Sobre o sistema', '', `<dl class="ficha-dados" style="margin-top:8px"><dt>Versão</dt><dd>${esc(i.versao)}</dd><dt>Ambiente</dt><dd>${i.ambiente === 'ensaio' ? 'Ensaio' : 'Principal'}</dd><dt>Pagamentos</dt><dd>De teste, sem cobrança real</dd>
        <dt>Endereço deste acesso</dt><dd>${esc(EnderecoDemo.origin)}</dd><dt>Turno</dt><dd>${t ? `${t.turno.id}, aberto em ${dataHora(t.turno.aberto_em)}` : 'Fechado'}</dd><dt>Emissão fiscal</dt><dd>Não configurada. Depende do contador.</dd><dt>Entregas (delivery)</dt><dd>Não configuradas. Aguardam decisão.</dd></dl>`);
    },
  };
  P.vistas.config = () => {
    const s = P.estado.secao || 'loja';
    return `<div class="config"><nav class="config-menu" aria-label="Configurações">${SECOES.map(([k, t]) => `<button data-acao="config-secao" data-secao="${k}" aria-pressed="${k === s}">${t}</button>`).join('')}</nav>
      <div>${telas[s] ? telas[s]() : bloco(SECOES.find(([k]) => k === s)[1], TEXTO[s], formulario(s))}</div></div>`;
  };
  P.acoes['config-secao'] = (b) => { P.estado = { secao: b.dataset.secao }; P.desenhar(); };
  P.formularios.politicas = (form) => {
    const corpo = {};
    for (const p of P.dados.politicas) {
      const el = form.elements[p.chave];
      if (!el) continue;
      corpo[p.chave] = p.tipo === 'bool' ? el.checked : p.formato === 'dinheiro' ? centavos(el.value || '0') : p.tipo === 'int' ? Number(el.value) : el.value;
    }
    P.executar(async () => { const r = await api('PATCH', '/api/gestor/politicas', corpo); if (corpo.loja_nome) document.querySelector('#casa').textContent = corpo.loja_nome; return r; }, 'Configurações salvas.');
  };
  P.formularios.taxas = (form) => {
    const v = (k) => form.elements[k].value, bp = (k) => centavos(v(k));
    if (!(bp('taxa_pix_bp') >= 0) || !(bp('taxa_cartao_bp') >= 0)) return aviso('Informe a taxa em porcentagem, como 0,99.', true);
    const corpo = { taxa_pix_bp: bp('taxa_pix_bp'), prazo_pix_dias: Number(v('prazo_pix_dias')), taxa_cartao_bp: bp('taxa_cartao_bp'), prazo_cartao_dias: Number(v('prazo_cartao_dias')) };
    P.limpar('financeiro');
    P.executar(() => api('PATCH', '/api/gestor/taxas', corpo), 'Taxas salvas. Valem para os próximos recebimentos.');
  };
})();
