import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { notificationsApi } from '../../services/notifications/notifications';

const REFRESH_MS = 5 * 60 * 1000;
const storageKey = (userId) => `myfinance:notifications:read:${userId}`;

const readSet = (userId) => {
  try {
    return new Set(JSON.parse(localStorage.getItem(storageKey(userId)) || '[]'));
  } catch {
    return new Set();
  }
};

/**
 * Avisos do sininho. A API calcula os avisos; o "já li" fica no navegador,
 * guardado pelo id do aviso (que muda quando a situação muda, e aí o aviso volta como novo).
 */
export function useNotifications(userId) {
  const { pathname } = useLocation();
  const [items, setItems] = useState([]);
  const [read, setRead] = useState(() => readSet(userId));

  const refresh = useCallback(() => {
    notificationsApi
      .list()
      .then(setItems)
      .catch(() => {});
  }, []);

  // Atualiza ao trocar de tela (algo pode ter sido pago) e a cada 5 minutos
  useEffect(() => {
    refresh();
  }, [refresh, pathname]);

  useEffect(() => {
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const save = useCallback(
    (next) => {
      // Guarda só os ids que ainda existem, para a lista não crescer para sempre
      const alive = new Set(items.map((i) => i.id));
      const kept = [...next].filter((id) => alive.has(id));
      try {
        localStorage.setItem(storageKey(userId), JSON.stringify(kept));
      } catch {
        /* navegador sem armazenamento: o "lido" vale só nesta visita */
      }
      setRead(new Set(kept));
    },
    [items, userId],
  );

  const markRead = useCallback((id) => save(new Set([...read, id])), [read, save]);
  const markAllRead = useCallback(() => save(new Set(items.map((i) => i.id))), [items, save]);

  const unread = useMemo(() => items.filter((i) => !read.has(i.id)).length, [items, read]);

  return { items, read, unread, markRead, markAllRead };
}
