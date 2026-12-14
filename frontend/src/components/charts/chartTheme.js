import { useMemo } from 'react';
import { useTheme } from '../../contexts/theme/useTheme';

/** Lê as cores do design system (tokens.css) para usar nos gráficos SVG. */
export function useChartTheme() {
  // Relê as cores quando o tema muda
  const { theme } = useTheme();
  return useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const v = (name) => css.getPropertyValue(name).trim();
    return {
      receita: v('--receita'),
      despesa: v('--despesa'),
      ambar: v('--ambar'),
      cedula: v('--cedula'),
      cedula2: v('--cedula-2'),
      tinta: v('--tinta'),
      tinta3: v('--tinta-3'),
      linha: v('--linha'),
      papel2: v('--papel-2'),
      mono: v('--mono'),
      sans: v('--sans'),
      theme,
    };
  }, [theme]);
}

export const axisProps = (theme) => ({
  tickLine: false,
  axisLine: false,
  tick: { fill: theme.tinta3, fontSize: 12, fontFamily: theme.sans },
});
