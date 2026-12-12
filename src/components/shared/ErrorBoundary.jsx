// src/components/shared/ErrorBoundary.jsx (Phase 6, ONCE) - replaces src/components/ErrorBoundary.jsx
// Wraps the whole app (App.jsx). If a screen crashes, the person sees a calm message and a button instead of a blank page.
// The technical detail goes to the browser console for us, not onto the screen.
import React from 'react'
import Card from './Card'
import Button from './Button'
import { useT } from '../../i18n'

function Fallback() {
  const t = useT()
  return (
    <div
      role="alert"
      style={{
        minHeight: 'var(--app-height)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--sp-4)',
        background: 'var(--bg)',
        color: 'var(--fg)',
      }}
    >
      <Card gradient padding="lg" style={{ maxWidth: '28rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>
        <p style={{ margin: 0, fontSize: 'var(--fs-lg)' }}>{t('common.something_went_wrong')}</p>
        <div>
          <Button onClick={() => window.location.reload()}>{t('common.retry')}</Button>
        </div>
      </Card>
    </div>
  )
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught:', error, info)
  }

  render() {
    if (this.state.hasError) return <Fallback />
    return this.props.children
  }
}
