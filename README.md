# Casa Penna · Gestão

Sistema de gestão da Casa Penna Trajes Típicos: vendas, financeiro e marketing.

- **App:** página estática (HTML + JS em módulos), publicada pelo GitHub Pages. Não precisa de instalação nem de build.
- **Dados:** Supabase, projeto `Casa Penna` (`vzanntholxwbheajtpzd`, região São Paulo).
- **Acesso:** só e-mails cadastrados em `membros`. Papéis: `admin` (vê tudo) e `vendedora` (lança e vê só as próprias vendas, sem custos nem financeiro).

## Fases

1. **Vendas** (pronta): clientes, produtos sem estoque, desconto ligado a uma ação, formas de pagamento com taxas, vendas com saldo em aberto.
2. **Financeiro** (pronta): entradas geradas pelos pagamentos das vendas, despesas e outras entradas (parceladas ou mensais), contas a pagar, relatórios do ano (meta × realizado, margem das vendas, fluxo de caixa, despesas por categoria, resultado por ação).
3. **Marketing** (pronta): ações com plano (objetivo, público, mensagem), resultados de vendas, tarefas, posts (referências, roteiro, legenda, CTA, links), orçamento e contratações (lançáveis no financeiro), calendário de posts, fornecedores. Carregado com o conteúdo dos planos estratégico e de comunicação 2027.

## Regras técnicas

- Datas sempre como texto `AAAA-MM-DD`; nunca `new Date(texto)`.
- Consultas de lista sempre com `.range(0, 9999)`.
- A venda é gravada inteira pela função `registrar_venda(p jsonb)` (uma transação só).
- Totais, taxas, custos e entradas no financeiro são calculados por gatilhos no banco, não no app.
- Custo do produto fica em `produto_custos` e `venda_item_custos`, que só administradoras leem.
