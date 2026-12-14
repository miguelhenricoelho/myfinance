import { useCallback, useEffect, useMemo, useState } from 'react';
import { ThemeContext, THEME_KEY } from './themeContext';

const media = () => window.matchMedia('(prefers-color-scheme: dark)');

// Aplica o tema no <html> já na renderização: assim os gráficos, que leem as cores do CSS, pegam o tema novo
const syncThemeAttribute = (theme) => {
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
};

const readMode = () => {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return ['light', 'dark', 'auto'].includes(saved) ? saved : 'auto';
  } catch {
    return 'auto';
  }
};

/**
 * Tema claro, escuro ou automático (segue o sistema).
 * A escolha fica salva no navegador; o index.html aplica antes de o React carregar, para não piscar.
 */
export function ThemeProvider({ children }) {
  const [mode, setModeState] = useState(readMode);
  const [systemDark, setSystemDark] = useState(() => media().matches);

  useEffect(() => {
    const list = media();
    const onChange = (e) => setSystemDark(e.matches);
    list.addEventListener('change', onChange);
    return () => list.removeEventListener('change', onChange);
  }, []);

  const theme = mode === 'auto' ? (systemDark ? 'dark' : 'light') : mode;

  syncThemeAttribute(theme);

  useEffect(() => {
    const root = document.documentElement;
    // Só as cores fazem a transição, e só durante a troca
    root.classList.add('theme-switching');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0f1311' : '#f3efe6');
    const timer = setTimeout(() => root.classList.remove('theme-switching'), 300);
    return () => clearTimeout(timer);
  }, [theme]);

  const setMode = useCallback((next) => {
    setModeState(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* sem armazenamento: vale só nesta aba */
    }
  }, []);

  const value = useMemo(() => ({ mode, theme, setMode }), [mode, theme, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
