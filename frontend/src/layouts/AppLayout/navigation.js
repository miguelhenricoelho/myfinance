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
      { to: '/app/contas', label: 'Contas', icon: Wallet },
      { to: '/app/lancamentos', label: 'Lançamentos', icon: ArrowUpRight },
      { to: '/app/categorias', label: 'Categorias', icon: ListTree },
      { to: '/app/transferencias', label: 'Transferências', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'Planejamento',
    items: [
      { to: '/app/cartoes', label: 'Cartões', icon: CreditCard, part: 'futuro', description: 'Faturas, limite disponível e compras parceladas.' },
      { to: '/app/metas', label: 'Metas', icon: Target },
      { to: '/app/orcamentos', label: 'Orçamentos', icon: PiggyBank },
      { to: '/app/relatorios', label: 'Relatórios', icon: BarChart3 },
    ],
  },
];
