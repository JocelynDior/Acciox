// src/components/ReportCharts.jsx (Phase 15, ONCE)
// Charts in theme colours. They also work without colour: names in a legend, a dashed line and value labels.
//   <IncomeExpenseChart data={[{ label: '2026-01', income, expenses }]} currency="ZAR" />
//   <BreakdownChart data={[{ label: 'Rent', value }]} currency="ZAR" />
import React from 'react'
import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useI18n } from '../i18n'
import { formatMoney } from './accounting/TransactionTable'
import { ui } from '../styles/ui'

export const SERIES = ['var(--pink)', 'var(--purple)', 'var(--fg-muted)']

function useFormat(currency) {
  const { t, lang } = useI18n()
  const short = new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 })
  return { t, money: (n) => formatMoney(lang, n, currency), short: (n) => short.format(n) }
}

const tooltip = { background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--fg)' }
const axis = { stroke: 'var(--fg-muted)', tick: { fontSize: 12 } }

export function IncomeExpenseChart({ data = [], currency = 'ZAR' }) {
  const { t, money, short } = useFormat(currency)
  if (!data.length) return <p style={ui.muted}>{t('common.no_data')}</p>
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data}>
        <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
        <XAxis dataKey="label" {...axis} />
        <YAxis tickFormatter={short} width={48} {...axis} />
        <Tooltip formatter={money} contentStyle={tooltip} />
        <Legend />
        <Line name={t('reports.income')} dataKey="income" stroke={SERIES[0]} strokeWidth={2} />
        <Line name={t('reports.expenses')} dataKey="expenses" stroke={SERIES[1]} strokeWidth={2} strokeDasharray="6 4" />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function BreakdownChart({ data = [], currency = 'ZAR' }) {
  const { t, money, short } = useFormat(currency)
  if (!data.length) return <p style={ui.muted}>{t('common.no_data')}</p>
  const top = [...data].sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 8)
  return (
    <ResponsiveContainer width="100%" height={Math.max(160, top.length * 44)}>
      <BarChart data={top} layout="vertical" margin={{ right: 48 }}>
        <XAxis type="number" hide />
        <YAxis type="category" dataKey="label" width={100} {...axis} />
        <Tooltip formatter={money} contentStyle={tooltip} />
        <Bar dataKey="value" name={t('common.amount')} fill={SERIES[1]}>
          <LabelList dataKey="value" position="right" formatter={short} fill="var(--fg)" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
