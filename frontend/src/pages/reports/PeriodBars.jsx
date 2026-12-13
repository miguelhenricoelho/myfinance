import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartTooltip from '../../components/ChartTooltip/ChartTooltip';
import { axisProps, useChartTheme } from '../../components/charts/chartTheme';
import { formatCompact, formatPeriodKey } from '../../utils/format/format';

/** Realizado e previsto empilhados por dia ou por mês (RN077). */
export default function PeriodBars({ data, tone, names }) {
  const theme = useChartTheme();

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={theme.linha} strokeDasharray="3 4" />
        <XAxis dataKey="key" {...axisProps(theme)} tickFormatter={(k) => formatPeriodKey(k)} tickMargin={8} interval="preserveStartEnd" />
        <YAxis {...axisProps(theme)} tickFormatter={formatCompact} width={64} />
        <Tooltip
          cursor={{ fill: theme.papel2, opacity: 0.6 }}
          content={<ChartTooltip labelFormatter={(k) => formatPeriodKey(k, { withYear: k.length === 7 })} names={names} />}
        />
        <Bar dataKey="realized" stackId="a" fill={theme[tone]} maxBarSize={34} />
        <Bar dataKey="pending" stackId="a" fill={theme.ambar} radius={[6, 6, 0, 0]} maxBarSize={34} />
      </BarChart>
    </ResponsiveContainer>
  );
}
