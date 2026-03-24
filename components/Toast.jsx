import { useEffect } from 'react'

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export default function Toast({ data, onClose }) {
  useEffect(() => {
    if (data.status === 'done') {
      const t = setTimeout(() => onClose(), 12000)
      return () => clearTimeout(t)
    }
  }, [data, onClose])

  function copy() {
    navigator.clipboard.writeText(data.content || '')
  }

  return (
    <div className={`toast ${data.status || ''}`}>
      <div className="toast-header">
        <strong>{data.language || 'text'}</strong>
        <div className="toast-actions">
          <button onClick={copy}>Copy</button>
          <button onClick={() => downloadText(`${data.language || 'resp'}.txt`, data.content || '')}>Download</button>
          <button onClick={onClose}>✕</button>
        </div>
      </div>

      <div className="toast-body">
        <pre className={`language-${data.language || 'text'}`}>
          <code>{data.content}</code>
        </pre>
      </div>
    </div>
  )
}
