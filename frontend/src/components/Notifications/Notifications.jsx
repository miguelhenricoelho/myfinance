import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  CalendarClock,
  CheckCheck,
  CreditCard,
  PartyPopper,
  PieChart,
} from "lucide-react";
import { formatDay, formatMoney } from "../../utils/format/format";
import { useNotifications } from "./useNotifications";
import styles from "./Notifications.module.css";

const ICONS = {
  expense: CalendarClock,
  invoice: CreditCard,
  budget: PieChart,
  goal: PartyPopper,
};

/** Sininho com os avisos: contas vencendo, faturas, orçamento perto do limite e metas concluídas. */
export default function Notifications({
  userId,
  tone = "sidebar",
  onNavigate,
}) {
  const navigate = useNavigate();
  const { items, read, unread, markRead, markAllRead } =
    useNotifications(userId);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const panelRef = useRef(null);

  // Fecha com Esc ou clicando fora
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const onClick = (e) =>
      !rootRef.current?.contains(e.target) &&
      !panelRef.current?.contains(e.target) &&
      setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onClick);
    };
  }, [open]);

  const go = (item) => {
    markRead(item.id);
    setOpen(false);
    onNavigate?.();
    navigate(item.link);
  };

  return (
    <div ref={rootRef} className={`${styles.root} ${styles[tone]}`}>
      <button
        type="button"
        className={styles.bell}
        aria-label={unread ? `Avisos: ${unread} novos` : "Avisos"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Bell size={tone === "sidebar" ? 17 : 20} strokeWidth={1.7} />
        {unread > 0 && (
          <span className={styles.badge}>{unread > 9 ? "9+" : unread}</span>
        )}
      </button>

      {/* O painel vai para o body: assim fica por cima de todo o conteúdo da página */}
      {open &&
        createPortal(
          <section ref={panelRef} className={styles.panel} aria-label="Avisos">
            <header className={styles.head}>
              <h2>Avisos</h2>
              {unread > 0 && (
                <button type="button" onClick={markAllRead}>
                  <CheckCheck size={15} strokeWidth={1.8} aria-hidden="true" />{" "}
                  Marcar como lidos
                </button>
              )}
            </header>

            {items.length === 0 ? (
              <div className={styles.empty}>
                <span aria-hidden="true">
                  <Bell size={20} strokeWidth={1.5} />
                </span>
                <strong>Tudo em dia</strong>
                <p>Nenhuma conta vencendo, nenhum orçamento no limite.</p>
              </div>
            ) : (
              <ul className={styles.list}>
                {items.map((item) => {
                  const Icon = ICONS[item.kind] || Bell;
                  const isNew = !read.has(item.id);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`${styles.item} ${styles[item.tone]} ${isNew ? styles.isNew : ""}`}
                        onClick={() => go(item)}
                      >
                        <span className={styles.icon} aria-hidden="true">
                          <Icon size={16} strokeWidth={1.7} />
                        </span>
                        <span className={styles.text}>
                          <strong>{item.title}</strong>
                          <span>{item.body}</span>
                        </span>
                        <span className={styles.meta}>
                          <b className="num">{formatMoney(item.amount)}</b>
                          <small>{formatDay(item.date)}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>,
          document.body,
        )}
    </div>
  );
}
