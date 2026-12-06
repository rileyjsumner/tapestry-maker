import { getSymbolDef } from '../utils/stitchSymbols'

function StitchSymbol({ id, size = '78%' }) {
  const def = getSymbolDef(id)
  if (!def) return null
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block', pointerEvents: 'none' }}
    >
      {def.element}
    </svg>
  )
}

export default StitchSymbol
