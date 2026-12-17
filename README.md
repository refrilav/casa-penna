# Casa Penna · Gestão

Sistema de gestão da Casa Penna Trajes Típicos: vendas, financeiro e marketing.

- **App:** página estática (HTML + JS em módulos), publicada pelo GitHub Pages. Não precisa de instalação nem de build.
- **Dados:** Supabase, projeto `Casa Penna` (`vzanntholxwbheajtpzd`, região São Paulo).
- **Acesso:** só e-mails cadastrados em `membros`. Papéis: `admin` (vê tudo) e `vendedora` (lança e vê só as próprias vendas, sem custos nem financeiro).

## Fases

1. **Vendas** (pronta): clientes, produtos sem estoque, desconto ligado a uma ação, formas de pagamento com taxas, vendas com saldo em aberto.
2. **Financeiro:** entradas já são geradas pelos pagamentos (tabela `lancamentos`); falta a tela de contas a pagar e relatórios.
3. **Marketing:** ações (tabela `acoes`) com tarefas, calendário de posts, orçamento e fornecedores.

## Regras técnicas

- Datas sempre como texto `AAAA-MM-DD`; nunca `new Date(texto)`.
- Consultas de lista sempre com `.range(0, 9999)`.
- A venda é gravada inteira pela função `registrar_venda(p jsonb)` (uma transação só).
- Totais, taxas, custos e entradas no financeiro são calculados por gatilhos no banco, não no app.
- Custo do produto fica em `produto_custos` e `venda_item_custos`, que só administradoras leem.
