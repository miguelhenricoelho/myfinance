import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, CornerDownLeft, CreditCard, ListTree, Repeat, Search, Target, Wallet } from 'lucide-react';
import { searchApi } from '../../services/search/search';
import { formatDay, formatMoney } from '../../utils/format/format';
import styles from './CommandPalette.module.css';

const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/**
 * Busca rápida (Ctrl + K): pula para qualquer tela ou acha lançamentos, contas, metas e cartões.
 * "pages" vem do menu, para nunca ficar desatualizado.
 */
export default function CommandPalette({ open, onClose, pages }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Ao abrir, começa limpo
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    setTimeout(() => inputRef.current?.focus(), 0);
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      setQuery('');
      setResults(null);
      setActive(0);
      previous?.focus?.();
    };
  }, [open]);

  // Busca na API com um pequeno atraso; cancela a anterior se a pessoa continuar digitando
  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      searchApi
        .search(text, controller.signal)
        .then((data) => setResults(data))
        .catch(() => {})
        .finally(() => setSearching(false));
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const items = useMemo(() => {
    const text = normalize(query.trim());
    const go = (to, state) => () => navigate(to, state ? { state } : undefined);

    const pageItems = pages
      .filter((p) => !text || normalize(p.label).includes(text))
      .map((p) => ({ key: `page-${p.to}`, group: 'Telas', icon: p.icon, title: p.label, run: go(p.to) }));

    if (text.length < 2 || !results) return pageItems;

    return [
      ...pageItems,
      ...results.transactions.map((t) => ({
        key: `t-${t.id}`,
        group: 'Lançamentos',
        icon: t.type === 'income' ? ArrowDownLeft : ArrowUpRight,
        title: t.description,
        meta: `${formatDay(t.competenceDate)} · ${t.category?.name || ''}`,
        value: `${t.type === 'income' ? '+' : '−'} ${formatMoney(t.amount)}`,
        tone: t.type,
        run: go('/app/lancamentos', { q: t.description }),
      })),
      ...results.accounts.map((a) => ({ key: `a-${a.id}`, group: 'Contas', icon: Wallet, title: a.name, meta: a.institution, run: go('/app/contas') })),
      ...results.creditCards.map((c) => ({ key: `c-${c.id}`, group: 'Cartões', icon: CreditCard, title: c.name, run: go(`/app/cartoes/${c.id}`) })),
      ...results.goals.map((g) => ({ key: `g-${g.id}`, group: 'Metas', icon: Target, title: g.name, run: go('/app/metas') })),
      ...results.recurrences.map((r) => ({
        key: `r-${r.id}`,
        group: 'Recorrências',
        icon: Repeat,
        title: r.description,
        value: formatMoney(r.amount),
        run: go('/app/recorrencias'),
      })),
      ...results.categories.map((c) => ({ key: `k-${c.id}`, group: 'Categorias', icon: ListTree, title: c.name, run: go('/app/categorias') })),
    ];
  }, [query, results, pages, navigate]);

  // Mantém a seleção dentro da lista quando os resultados mudam
  const current = Math.min(active, Math.max(0, items.length - 1));

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  if (!open) return null;

  const choose = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((current + 1) % Math.max(1, items.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((current - 1 + items.length) % Math.max(1, items.length));
    } else if (e.key === 'Enter' && items[current]) {
      e.preventDefault();
      choose(items[current]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return createPortal(
    <div className={styles.scrim} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.panel} role="dialog" aria-modal="true" aria-label="Busca rápida" onKeyDown={onKeyDown}>
        <label className={styles.field}>
          <Search size={19} strokeWidth={1.8} aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            placeholder="Buscar lançamentos, contas, cartões ou telas"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[current] ? `palette-${items[current].key}` : undefined}
          />
          {searching && <span className={styles.spinner} aria-hidden="true" />}
          <kbd>Esc</kbd>
        </label>

        <ul className={styles.list} id="palette-list" role="listbox" ref={listRef}>
          {items.length === 0 && <li className={styles.empty}>{query.trim().length < 2 ? 'Digite para buscar.' : `Nada encontrado para “${query.trim()}”.`}</li>}
          {items.map((item, index) => {
            const header = item.group !== items[index - 1]?.group ? item.group : null;
            const Icon = item.icon;
            return (
              <li key={item.key} role="presentation">
                {header && <p className={styles.group}>{header}</p>}
                <button
                  type="button"
                  id={`palette-${item.key}`}
                  role="option"
                  aria-selected={index === current}
                  className={styles.item}
                  onMouseMove={() => index !== current && setActive(index)}
                  onClick={() => choose(item)}
                >
                  <span className={`${styles.icon} ${item.tone ? styles[item.tone] : ''}`}>
                    <Icon size={16} strokeWidth={1.8} />
                  </span>
                  <span className={styles.text}>
                    <strong>{item.title}</strong>
                    {item.meta && <small>{item.meta}</small>}
                  </span>
                  {item.value && <b className={`num ${item.tone === 'income' ? styles.income : ''}`}>{item.value}</b>}
                  {index === current && <CornerDownLeft size={14} strokeWidth={1.8} className={styles.enter} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
        </ul>

        <footer className={styles.footer}>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> navegar
          </span>
          <span>
            <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Ctrl</kbd>
            <kbd>K</kbd> abrir e fechar
          </span>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
