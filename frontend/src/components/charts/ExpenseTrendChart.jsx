import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartTooltip from '../ChartTooltip/ChartTooltip';
import { formatCompact, formatPeriodKey } from '../../utils/format/format';
import { axisProps, useChartTheme } from './chartTheme';

/**
 * Gráfico 4: despesas mês a mês.
 * Linha cheia = pagas; tracejada = pagas + pendentes (RN077: realizado x previsto).
 */
export default function ExpenseTrendChart({ data, height = 240 }) {
  const theme = useChartTheme();
  // Começa no primeiro mês com algum lançamento (sem uma linha reta no zero antes disso)
  const first = data.findIndex((d) => d.expense || d.expensePending);
  const visible = first === -1 ? data : data.slice(Math.min(first, data.length - 2));
  const rows = visible.map((d) => ({ key: d.key, expense: d.expense, forecast: Math.round((d.expense + d.expensePending) * 100) / 100 }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={rows} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={theme.linha} strokeDasharray="3 4" />
        <XAxis dataKey="key" {...axisProps(theme)} tickFormatter={(k) => formatPeriodKey(k)} tickMargin={8} interval="preserveStartEnd" />
        <YAxis {...axisProps(theme)} tickFormatter={formatCompact} width={64} />
        <Tooltip
          cursor={{ stroke: theme.tinta3, strokeDasharray: '3 3' }}
          content={<ChartTooltip labelFormatter={(k) => formatPeriodKey(k, { withYear: true })} names={{ expense: 'Pagas', forecast: 'Previsto (com pendentes)' }} />}
        />
        <Line type="monotone" dataKey="forecast" stroke={theme.ambar} strokeWidth={2} strokeDasharray="5 5" dot={false} animationDuration={1100} />
        <Line
          type="monotone"
          dataKey="expense"
          stroke={theme.despesa}
          strokeWidth={2.5}
          dot={{ r: 3, fill: theme.despesa, strokeWidth: 0 }}
          activeDot={{ r: 6, fill: theme.despesa, stroke: '#fff', strokeWidth: 2 }}
          animationDuration={1100}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
