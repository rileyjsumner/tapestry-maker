import StitchSymbol from './StitchSymbol'
import { SYMBOLS } from '../utils/stitchSymbols'

function SymbolPickerModal({ title, currentId, takenIds, onPick, onCancel }) {
  return (
    <div className="merge-modal-overlay" onClick={onCancel}>
      <div className="merge-modal symbol-picker" onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        <div className="symbol-picker-grid">
          {SYMBOLS.map((symbol) => {
            const taken = takenIds.has(symbol.id) && symbol.id !== currentId
            return (
              <button
                key={symbol.id}
                type="button"
                className={`symbol-picker-btn${symbol.id === currentId ? ' is-active' : ''}`}
                disabled={taken}
                title={taken ? 'Already used by another color' : symbol.id}
                onClick={() => onPick(symbol.id)}
              >
                <StitchSymbol id={symbol.id} size="70%" />
              </button>
            )
          })}
        </div>
        <div className="merge-modal-actions" style={{ gridTemplateColumns: '1fr' }}>
          <button type="button" className="merge-cancel-btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

export default SymbolPickerModal
