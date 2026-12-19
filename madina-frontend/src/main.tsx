import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import '@fontsource-variable/manrope'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import './styles/base.css'
import './styles/landing.css'
import './styles/workspace.css'
import { AppProvider } from './context/AppContext'
import { Landing } from './pages/Landing'
import { Workspace } from './pages/Workspace'

function App() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash])

  return <Routes>
    <Route path="/" element={<Landing/>}/>
    <Route path="/dashboard/*" element={<Workspace/>}/>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><AppProvider><App/></AppProvider></BrowserRouter></StrictMode>,
)
