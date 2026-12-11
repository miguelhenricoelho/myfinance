import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  CreditCard,
  LayoutGrid,
  ListTree,
  PiggyBank,
  Target,
  Wallet,
} from 'lucide-react';

// "part" indica em qual entrega a tela passa a funcionar
export const navigation = [
  {
    label: null,
    items: [
      { to: '/app', label: 'Visão geral', icon: LayoutGrid, end: true },
      { to: '/app/contas', label: 'Contas', icon: Wallet, part: 2, description: 'Cadastre suas contas e acompanhe o saldo de cada uma.' },
      { to: '/app/lancamentos', label: 'Lançamentos', icon: ArrowUpRight, part: 2, description: 'Receitas e despesas, com pagamento, recebimento e filtros.' },
      { to: '/app/categorias', label: 'Categorias', icon: ListTree, part: 2, description: 'Organize seus gastos com categorias padrão ou suas próprias.' },
      { to: '/app/transferencias', label: 'Transferências', icon: ArrowLeftRight, part: 3, description: 'Mova dinheiro entre suas contas sem contar como receita ou despesa.' },
    ],
  },
  {
    label: 'Planejamento',
    items: [
      { to: '/app/cartoes', label: 'Cartões', icon: CreditCard, part: 3, description: 'Faturas, limite disponível e compras parceladas.' },
      { to: '/app/metas', label: 'Metas', icon: Target, part: 3, description: 'Objetivos financeiros com aportes e progresso.' },
      { to: '/app/orcamentos', label: 'Orçamentos', icon: PiggyBank, part: 3, description: 'Limites por categoria com alerta ao chegar em 80%.' },
      { to: '/app/relatorios', label: 'Relatórios', icon: BarChart3, part: 2, description: 'Receitas, despesas e fluxo de caixa com filtros e exportação.' },
    ],
  },
];
