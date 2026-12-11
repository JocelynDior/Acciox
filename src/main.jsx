// src/main.jsx (Phase 2, ONCE)
import './styles/viewport' // measures the real screen before first paint
import './styles/theme.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { ThemeProvider, applyInitialTheme } from './context/ThemeContext' // Phase 2
import { I18nProvider } from './i18n' // Phase 2
import { AuthProvider } from './context/AuthContext' // Phase 5
import { CompanyProvider } from './context/CompanyContext' // Phase 5
import App from './App'

applyInitialTheme() // sets <html data-theme> before React renders, so there is no flash of the wrong mode

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <CompanyProvider>
            <App />
          </CompanyProvider>
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  </React.StrictMode>,
)
