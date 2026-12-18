// src/pages/Calculator.jsx (Phase 12, ONCE)
// The financial calculator. /calculator, open to every approved account.
// One tab per calculator; only the open tab is built. Every formula comes from shared/finance.js,
// the same file the AI's calculate tool uses, so the AI and this page always give the same numbers.
import React, { useState } from 'react'
import { useI18n } from '../i18n'
import PageShell from '../components/layout/PageShell'
import Card from '../components/shared/Card'
import Tabs from '../components/shared/Tabs'
import LoanCalculator from '../components/calculator/LoanCalculator'
import InterestCalculator from '../components/calculator/InterestCalculator'
import NpvIrrCalculator from '../components/calculator/NpvIrrCalculator'
import VatCalculator from '../components/calculator/VatCalculator'
import MarginBreakEven from '../components/calculator/MarginBreakEven'
import DepreciationCalculator from '../components/calculator/DepreciationCalculator'

const TABS = [
  { key: 'loan', word: 'tab_loan', Component: LoanCalculator },
  { key: 'interest', word: 'tab_interest', Component: InterestCalculator },
  { key: 'npv', word: 'tab_npv', Component: NpvIrrCalculator },
  { key: 'vat', word: 'tab_vat', Component: VatCalculator },
  { key: 'margin', word: 'tab_margin', Component: MarginBreakEven },
  { key: 'depreciation', word: 'tab_depreciation', Component: DepreciationCalculator },
]

export default function Calculator() {
  const { t } = useI18n()
  const [tab, setTab] = useState('loan')
  const active = TABS.find((x) => x.key === tab) ?? TABS[0]
  const { Component } = active

  return (
    <PageShell title={t('calculator.title')}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <p style={{ margin: 0, color: 'var(--fg-muted)' }}>{t('calculator.intro')}</p>
        <Tabs label={t('calculator.title')} tabs={TABS.map((x) => ({ key: x.key, label: t(`calculator.${x.word}`) }))} value={active.key} onChange={setTab} />
        {/* key makes a tab start clean: leaving a tab and coming back clears its boxes */}
        <Card key={active.key} role="tabpanel" aria-label={t(`calculator.${active.word}`)}>
          <Component />
        </Card>
      </div>
    </PageShell>
  )
}
