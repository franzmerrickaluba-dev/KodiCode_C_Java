import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const API_BASE = import.meta.env.VITE_API_BASE_URL || ''
const origFetch = window.fetch.bind(window)
window.fetch = (input, init) => {
  if (typeof input === 'string') {
    let url = input
    if (API_BASE && url.startsWith('http://localhost:8000/')) {
      url = API_BASE.replace(/\/$/, '') + url.replace('http://localhost:8000', '')
      return origFetch(url, init)
    }
    if (API_BASE && url.startsWith('/api/')) {
      url = API_BASE.replace(/\/$/, '') + url
      return origFetch(url, init)
    }
    return origFetch(input, init)
  }
  return origFetch(input, init)
}

// Normalize cached user avatar URL away from localhost at startup
try {
  const raw = localStorage.getItem('user')
  if (raw) {
    const u = JSON.parse(raw)
    const url = u?.avatarUrl
    if (typeof url === 'string' && url.startsWith('http://localhost:8000') && API_BASE) {
      const normalized = API_BASE.replace(/\/$/, '') + url.replace('http://localhost:8000', '')
      u.avatarUrl = normalized
      localStorage.setItem('user', JSON.stringify(u))
    }
  }
} catch {}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
