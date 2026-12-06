import { useEffect, useMemo, useRef, useState } from 'react'

import { buildImageImport } from '../utils/buildImageImport'
import { DEFAULT_BG_TOLERANCE, MAX_BG_TOLERANCE } from '../utils/removeBackground'

const PREVIEW_MAX_PX = 320

function ImageImportModal({ rgba, width, height, colorCount, isCrossStitch, onConfirm, onCancel }) {
  const [removeBg, setRemoveBg] = useState(false)
  const [tolerance, setTolerance] = useState(DEFAULT_BG_TOLERANCE)
  const canvasRef = useRef(null)

  const result = useMemo(
    () => buildImageImport({ rgba, width, height, colorCount, isCrossStitch, removeBg, tolerance }),
    [rgba, width, height, colorCount, isCrossStitch, removeBg, tolerance],
  )

  const cell = Math.max(1, Math.floor(PREVIEW_MAX_PX / Math.max(width, height)))

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < result.pixelColors.length; i += 1) {
      const x = (i % width) * cell
      const y = Math.floor(i / width) * cell
      if (result.bgMask[i]) {
        // checkerboard = removed
        const half = Math.max(1, cell / 2)
        for (let dy = 0; dy < 2; dy += 1) {
          for (let dx = 0; dx < 2; dx += 1) {
            ctx.fillStyle = (dx + dy) % 2 === 0 ? '#e9e2d6' : '#fbf8f2'
            ctx.fillRect(x + dx * half, y + dy * half, half, half)
          }
        }
      } else {
        ctx.fillStyle = result.pixelColors[i]
        ctx.fillRect(x, y, cell, cell)
      }
    }
  }, [result, width, cell])

  const empty = result.paletteColors.length === 0

  return (
    <div className="merge-modal-overlay">
      <div className="merge-modal import-modal">
        <h2>Import Image</h2>

        <div className="import-preview">
          <canvas ref={canvasRef} width={width * cell} height={height * cell} />
        </div>

        <label className="import-check">
          <input
            type="checkbox"
            checked={removeBg}
            onChange={(event) => setRemoveBg(event.target.checked)}
          />
          Remove background
        </label>

        {removeBg && (
          <div className="import-tolerance">
            {result.usedTransparency ? (
              <p className="import-note">Transparent background found, using it.</p>
            ) : (
              <>
                <label htmlFor="bgTolerance">Tolerance: {tolerance}</label>
                <input
                  id="bgTolerance"
                  type="range"
                  min="1"
                  max={MAX_BG_TOLERANCE}
                  value={tolerance}
                  onChange={(event) => setTolerance(Number(event.target.value))}
                />
              </>
            )}
            <p className="import-note">
              {result.bgCount} of {width * height} cells removed (checkerboard). They become{' '}
              {isCrossStitch ? 'no stitch' : 'blank white cells'}.
            </p>
          </div>
        )}

        {empty && <p className="error-message">Everything was removed. Lower the tolerance.</p>}

        <div className="merge-modal-actions">
          <button
            type="button"
            className="merge-confirm-btn"
            disabled={empty}
            onClick={() => onConfirm(result)}
          >
            Import
          </button>
          <button type="button" className="merge-cancel-btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default ImageImportModal
