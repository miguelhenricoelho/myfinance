import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartTooltip from '../ChartTooltip/ChartTooltip';
import { formatCompact, formatPeriodKey } from '../../utils/format/format';
import { axisProps, useChartTheme } from './chartTheme';

/** Gráfico 1: receitas recebidas x despesas pagas por mês. */
export default function IncomeExpenseChart({ data, height = 260 }) {
  const theme = useChartTheme();
  const lastKey = data.at(-1)?.key;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} barGap={4} barCategoryGap="28%" margin={{ top: 8, right: 4, left: -4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={theme.linha} strokeDasharray="3 4" />
        <XAxis
          dataKey="key"
          {...axisProps(theme)}
          tickFormatter={(k) => formatPeriodKey(k)}
          tick={({ x, y, payload }) => (
            <text x={x} y={y + 14} textAnchor="middle" fontSize={12.5} fontFamily={theme.sans} fill={payload.value === lastKey ? theme.tinta : theme.tinta3} fontWeight={payload.value === lastKey ? 500 : 400}>
              {formatPeriodKey(payload.value)}
            </text>
          )}
        />
        <YAxis {...axisProps(theme)} tickFormatter={formatCompact} width={64} />
        <Tooltip
          cursor={{ fill: theme.papel2, opacity: 0.6 }}
          content={<ChartTooltip labelFormatter={(k) => formatPeriodKey(k, { withYear: true })} names={{ income: 'Receitas', expense: 'Despesas' }} />}
        />
        <Bar dataKey="income" name="Receitas" fill={theme.receita} radius={[6, 6, 0, 0]} maxBarSize={30} animationDuration={900} />
        <Bar dataKey="expense" name="Despesas" fill={theme.despesa} radius={[6, 6, 0, 0]} maxBarSize={30} animationDuration={900} animationBegin={120} />
      </BarChart>
    </ResponsiveContainer>
  );
}
