import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './a_remaster/entries/popup/App.tsx'
import { MultitaskingProvider } from './context/MultitaskingContext.tsx'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MultitaskingProvider>
      <App />
    </MultitaskingProvider>
  </React.StrictMode>,
)