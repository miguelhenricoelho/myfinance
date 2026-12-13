import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartTooltip from '../ChartTooltip/ChartTooltip';
import { formatCompact, formatPeriodKey } from '../../utils/format/format';
import { axisProps, useChartTheme } from './chartTheme';

/** Gráfico 3: saldo total no fim de cada mês. */
export default function BalanceChart({ data, height = 240 }) {
  const theme = useChartTheme();

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
        <defs>
          <linearGradient id="balanceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme.cedula2} stopOpacity={0.28} />
            <stop offset="100%" stopColor={theme.cedula2} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={theme.linha} strokeDasharray="3 4" />
        <XAxis dataKey="key" {...axisProps(theme)} tickFormatter={(k) => formatPeriodKey(k)} tickMargin={8} />
        <YAxis {...axisProps(theme)} tickFormatter={formatCompact} width={64} domain={['auto', 'auto']} />
        <Tooltip
          cursor={{ stroke: theme.tinta3, strokeDasharray: '3 3' }}
          content={<ChartTooltip labelFormatter={(k) => formatPeriodKey(k, { withYear: true })} names={{ balance: 'Saldo no fim do mês' }} />}
        />
        <Area
          type="monotone"
          dataKey="balance"
          stroke={theme.cedula2}
          strokeWidth={2.5}
          fill="url(#balanceFill)"
          dot={{ r: 3.5, fill: theme.cedula2, strokeWidth: 0 }}
          activeDot={{ r: 6, fill: theme.cedula2, stroke: '#fff', strokeWidth: 2 }}
          animationDuration={1100}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
