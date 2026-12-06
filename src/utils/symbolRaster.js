import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

import { getSymbolDef } from './stitchSymbols'

// Render one stitch symbol to a transparent PNG data URL in the given color.
export function rasterizeSymbol(id, color = '#000000', px = 160) {
  const def = getSymbolDef(id)
  if (!def) return Promise.resolve(null)
  const svg = renderToStaticMarkup(
    createElement(
      'svg',
      { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', width: px, height: px, color },
      def.element,
    ),
  )
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = px
      canvas.height = px
      canvas.getContext('2d').drawImage(img, 0, 0, px, px)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => reject(new Error(`Could not render symbol ${id}`))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}
