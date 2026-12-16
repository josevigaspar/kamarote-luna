# Kamarote Luna

Sistema de gestão do restaurante Kamarote Luna: mesa com QR, pedidos, cozinha, caixa, reservas, retirada, estoque, financeiro e relatórios.

**Demonstração:** https://josevigaspar.github.io/kamarote-luna/

Todos os dados são fictícios e todos os pagamentos são de teste.

## O que a demonstração faz

O GitHub Pages só hospeda arquivos prontos, sem servidor nem banco compartilhado. Por isso a demonstração roda o sistema inteiro dentro do navegador de quem visita, com as mesmas telas e as mesmas regras de `src/`.

- Cada navegador tem o próprio banco. O que é feito em um aparelho **não aparece em outro**.
- Depois de 12 horas sem uso, ou ao abrir `/reiniciar`, os dados fictícios voltam ao começo.
- As cópias de segurança aparecem na lista, mas não geram arquivo.
- Precisa de um navegador atual, fora da janela anônima.

| Usuário | Senha | Área |
|---|---|---|
| `marta` | 1234 | Gestão e todas as outras |
| `ana` | 2222 | Garçom |
| `lia` | 6666 | Caixa |
| `carlos` | 4444 | Cozinha |
| `juliana@exemplo.com` | cliente123 | Cliente |

Essas senhas são só de teste. Troque todas antes de usar o sistema de verdade.

## Rodar no computador

Requer Node.js 22.13 ou mais novo. Não há pacotes para instalar.

```
npm start
npm test
```

O endereço é http://localhost:3000. O banco fica em `dados/`, que não é enviado ao GitHub.

## Atualizar a demonstração

```
npm run pages
```

O comando refaz a pasta `docs/`, com um banco fictício novo. Depois é só enviar ao GitHub.
