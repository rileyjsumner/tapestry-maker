import { useState } from 'react'

function ExportPdfModal({ onExport, onCancel }) {
  const [mode, setMode] = useState('both')
  const [pageSize, setPageSize] = useState('letter')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleExport = async () => {
    setBusy(true)
    setError('')
    try {
      await onExport({ mode, pageSize })
    } catch (err) {
      setError(err?.message ?? 'Export failed.')
      setBusy(false)
    }
  }

  return (
    <div className="merge-modal-overlay">
      <div className="merge-modal import-modal">
        <h2>Export PDF</h2>
        <p className="import-note">
          Cover page, thread list, a one-page overview, and zoomed sections you can print and
          piece together.
        </p>

        <div className="merge-modal-section">
          <span className="merge-modal-label">Version</span>
          {[
            ['both', 'Color and black & white'],
            ['color', 'Color only'],
            ['bw', 'Black & white only (symbols)'],
          ].map(([value, label]) => (
            <label key={value} className="import-check">
              <input
                type="radio"
                name="exportMode"
                checked={mode === value}
                onChange={() => setMode(value)}
              />
              {label}
            </label>
          ))}
        </div>

        <div className="merge-modal-section">
          <label className="merge-modal-label" htmlFor="exportPageSize">Page size</label>
          <select
            id="exportPageSize"
            value={pageSize}
            onChange={(event) => setPageSize(event.target.value)}
          >
            <option value="letter">Letter (8.5 x 11 in)</option>
            <option value="a4">A4</option>
          </select>
        </div>

        {error && <p className="error-message">{error}</p>}

        <div className="merge-modal-actions">
          <button type="button" className="merge-confirm-btn" onClick={handleExport} disabled={busy}>
            {busy ? 'Building PDF...' : 'Export'}
          </button>
          <button type="button" className="merge-cancel-btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default ExportPdfModal
