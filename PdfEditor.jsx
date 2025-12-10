import React, { useState, useRef, useEffect } from 'react'
import { Worker, Viewer, SpecialZoomLevel } from '@react-pdf-viewer/core'
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout'
import Draggable from 'react-draggable'
import axios from 'axios'
import '@react-pdf-viewer/core/lib/styles/index.css'
import '@react-pdf-viewer/default-layout/lib/styles/index.css'

const FIELD_TYPES = [
  { id: 'signature', label: 'Signature', icon: '🖋️', defaultSize: { width: 200, height: 100 } },
  { id: 'text', label: 'Text Box', icon: '📝', defaultSize: { width: 180, height: 40 } },
  { id: 'date', label: 'Date', icon: '📅', defaultSize: { width: 120, height: 40 } },
  { id: 'radio', label: 'Radio', icon: '🔘', defaultSize: { width: 40, height: 40 } },
  { id: 'image', label: 'Image', icon: '🖼️', defaultSize: { width: 150, height: 150 } }
]

const PdfEditor = () => {
  const [fields, setFields] = useState([])
  const [selectedField, setSelectedField] = useState(null)
  const [pdfScale, setPdfScale] = useState(1)
  const [pdfDimensions, setPdfDimensions] = useState({ width: 0, height: 0, displayedWidth: 0, displayedHeight: 0 })
  const [signatureImage, setSignatureImage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState('')
  
  const pdfContainerRef = useRef(null)
  const fileInputRef = useRef(null)

  const defaultLayoutPluginInstance = defaultLayoutPlugin()

  const pdfUrl = 'http://localhost:5001/pdfs/sample.pdf'

  // Calculate coordinates function
  const calculatePdfCoordinates = (field) => {
    if (!pdfContainerRef.current) return null
    const rect = pdfContainerRef.current.getBoundingClientRect()
    const PDF_WIDTH_POINTS = 595.28
    const PDF_HEIGHT_POINTS = 841.89
    const scaleX = PDF_WIDTH_POINTS / rect.width
    const scaleY = PDF_HEIGHT_POINTS / rect.height
    const x = Math.max(0, (field.x - rect.left) * scaleX)
    const y = Math.max(0, PDF_HEIGHT_POINTS - ((field.y - rect.top + field.height) * scaleY))
    return { x: Math.round(x*100)/100, y: Math.round(y*100)/100, width: Math.round(field.width*scaleX*100)/100, height: Math.round(field.height*scaleY*100)/100, page: 1 }
  }

  const addField = (type) => {
    const defaultSize = FIELD_TYPES.find(t => t.id === type)?.defaultSize || { width: 100, height: 50 }
    const newField = { id: `${type}_${Date.now()}`, type, x: 100, y: 100, width: defaultSize.width, height: defaultSize.height, value: '', pdfCoordinates: null }
    setFields([...fields, newField])
    setSelectedField(newField.id)
  }

  const handleFieldDrag = (e, data, id) => {
    setFields(fields.map(f => f.id === id ? { ...f, x: data.x, y: data.y, pdfCoordinates: calculatePdfCoordinates({ ...f, x: data.x, y: data.y }) } : f))
  }

  const handleResize = (id, newSize) => {
    setFields(fields.map(f => f.id === id ? { ...f, width: newSize.width, height: newSize.height, pdfCoordinates: calculatePdfCoordinates({ ...f, ...newSize }) } : f))
  }

  const handleSignatureUpload = (e) => {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onload = (event) => {
        setSignatureImage(event.target.result)
        setFields(fields.map(f => f.type === 'signature' ? { ...f, value: event.target.result } : f))
      }
      reader.readAsDataURL(file)
    }
  }

  const deleteField = (id) => setFields(fields.filter(f => f.id !== id))

  const handleDemoSign = () => {
    const coords = fields.map(f => ({ type: f.type, pdfCoordinates: calculatePdfCoordinates(f) }))
    const blob = new Blob([JSON.stringify(coords, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'coordinates-demo.json'
    link.click()
    URL.revokeObjectURL(url)
    alert('✅ Demo coordinates downloaded!')
  }

  return (
    <div className="pdf-editor">
      <div className="editor-toolbar">
        <div className="field-palette">
          {FIELD_TYPES.map(ft => (
            <button key={ft.id} onClick={() => addField(ft.id)}>
              {ft.icon} {ft.label}
            </button>
          ))}
        </div>

        <div className="action-buttons">
          <button onClick={() => fileInputRef.current?.click()}>{signatureImage ? '✅ Signature Uploaded' : '📸 Upload Signature'}</button>
          <input type="file" ref={fileInputRef} accept="image/*" onChange={handleSignatureUpload} style={{ display: 'none' }} />
          <button onClick={handleDemoSign} disabled={fields.length===0}>🧪 Test Coordinates</button>
        </div>
      </div>

      {apiError && <div className="api-error">⚠️ API Error: {apiError}</div>}

      <div className="editor-content" style={{ display: 'flex', flex: 1 }}>
        <div className="pdf-container" ref={pdfContainerRef} style={{ flex: 1 }}>
          <Worker workerUrl="https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js">
            <Viewer fileUrl={pdfUrl} plugins={[defaultLayoutPluginInstance]} defaultScale={SpecialZoomLevel.PageWidth} />
          </Worker>

          {fields.map(f => (
            <Draggable key={f.id} position={{ x: f.x, y: f.y }} onDrag={(e, d)=>handleFieldDrag(e,d,f.id)}>
              <div className="field selected" style={{ width: f.width, height: f.height }} onClick={() => setSelectedField(f.id)}>
                {f.type==='signature' && f.value ? <img src={f.value} alt="signature"/> : <span>{FIELD_TYPES.find(t=>t.id===f.type)?.icon} {f.type}</span>}
                <div className="resize-handle" onMouseDown={(e)=>{
                  e.preventDefault()
                  const startX = e.clientX, startY = e.clientY
                  const startWidth = f.width, startHeight = f.height
                  const move = me => {
                    handleResize(f.id, { width: Math.max(50,startWidth+me.clientX-startX), height: Math.max(30,startHeight+me.clientY-startY) })
                  }
                  const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up) }
                  document.addEventListener('mousemove', move)
                  document.addEventListener('mouseup', up)
                }} />
                <button className="delete-field-btn" onClick={(e)=>{e.stopPropagation(); deleteField(f.id)}}>×</button>
              </div>
            </Draggable>
          ))}
        </div>
      </div>
    </div>
  )
}

export default PdfEditor
