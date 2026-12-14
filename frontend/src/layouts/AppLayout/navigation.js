import {
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  CreditCard,
  LayoutGrid,
  ListTree,
  PiggyBank,
  Repeat,
  ShieldCheck,
  Target,
  UserRound,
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
      { to: '/app/cartoes', label: 'Cartões', icon: CreditCard },
      { to: '/app/recorrencias', label: 'Recorrências', icon: Repeat },
      { to: '/app/metas', label: 'Metas', icon: Target },
      { to: '/app/orcamentos', label: 'Orçamentos', icon: PiggyBank },
      { to: '/app/relatorios', label: 'Relatórios', icon: BarChart3 },
    ],
  },
];

// Só aparece para o perfil administrador
export const adminNavigation = {
  label: 'Administração',
  items: [{ to: '/app/admin', label: 'Painel admin', icon: ShieldCheck }],
};

// Telas extras que a busca rápida também encontra
export const extraPages = [{ to: '/app/perfil', label: 'Meu perfil', icon: UserRound }];
