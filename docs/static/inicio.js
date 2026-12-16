'use strict';
KL.faixaAmbiente();
KL.api('GET', '/api/info').then(({ loja }) => {
  document.querySelector('#lojaNome').textContent = loja.nome;
  document.querySelector('#lojaHorario').textContent = loja.horario;
  document.querySelector('#lojaContato').innerHTML = [['Endereço', loja.endereco], ['Telefone', loja.telefone]].filter(([, v]) => v).map(([t, v]) => `<dt>${t}</dt><dd>${KL.esc(v)}</dd>`).join('');
}).catch(() => {});
