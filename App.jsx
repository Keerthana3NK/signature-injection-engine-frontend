import React, { useState, useEffect } from 'react'
import PdfEditor from './components/PdfEditor'
import './styles.css'

function App() {
  const [isMobileView, setIsMobileView] = useState(false)

  useEffect(() => {
    const handleResize = () => {
      setIsMobileView(window.innerWidth <= 768)
    }
    
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return (
    <div className={`app ${isMobileView ? 'mobile-view' : ''}`}>
      <header className="header">
        <h1>✍️ Signature Injection Engine</h1>
        <p className="subtitle">Precision PDF Field Placement & Signing</p>
        <div className="viewport-indicator">
          {isMobileView ? '📱 Mobile View' : '🖥️ Desktop View'}
        </div>
      </header>
      
      <main className="main-content">
        <PdfEditor />
      </main>
      
      <footer className="footer">
        <p>BoloForms Prototype | Reliable Document Signing</p>
      </footer>
    </div>
  )
}

export default App