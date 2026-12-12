import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import ChartTooltip from '../ChartTooltip/ChartTooltip';
import { formatCompact, formatPeriodKey } from '../../utils/format/format';
import { axisProps, useChartTheme } from './chartTheme';

/** Fluxo de caixa: entradas e saídas em barras, saldo acumulado em linha. */
export default function CashFlowChart({ data, height = 280 }) {
  const theme = useChartTheme();
  const rows = data.map((d) => ({ ...d, outflowsNeg: -d.outflows }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={rows} stackOffset="sign" margin={{ top: 10, right: 8, left: -4, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={theme.linha} strokeDasharray="3 4" />
        <XAxis dataKey="key" {...axisProps(theme)} tickFormatter={(k) => formatPeriodKey(k)} tickMargin={8} interval="preserveStartEnd" />
        <YAxis yAxisId="flow" {...axisProps(theme)} tickFormatter={formatCompact} width={64} />
        <YAxis yAxisId="balance" orientation="right" hide domain={['auto', 'auto']} />
        <Tooltip
          cursor={{ fill: theme.papel2, opacity: 0.6 }}
          content={
            <ChartTooltip
              labelFormatter={(k) => formatPeriodKey(k, { withYear: true })}
              names={{ inflows: 'Entradas', outflowsNeg: 'Saídas', balance: 'Saldo' }}
            />
          }
        />
        <Bar yAxisId="flow" dataKey="inflows" stackId="f" fill={theme.receita} radius={[5, 5, 0, 0]} maxBarSize={26} />
        <Bar yAxisId="flow" dataKey="outflowsNeg" stackId="f" fill={theme.despesa} radius={[5, 5, 0, 0]} maxBarSize={26} />
        <Line yAxisId="balance" type="monotone" dataKey="balance" stroke={theme.cedula2} strokeWidth={2.5} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
