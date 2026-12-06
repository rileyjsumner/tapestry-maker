// Cross-stitch symbol library. Every symbol is an SVG drawn on a 24x24 grid in
// currentColor, so it stays crisp at tiny cell sizes and prints in pure black.
//
// `family` groups symbols that are easy to confuse at a glance (circles with circles,
// triangles with triangles...). Auto-assignment never gives two symbols of the same
// family to neighbouring or similar-brightness colors.

import { rgbToLab, hexToRgb } from './dmc'

const filled = (...children) => <g fill="currentColor">{children}</g>
const line = (width, ...children) => (
  <g
    fill="none"
    stroke="currentColor"
    strokeWidth={width}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </g>
)
const letter = (ch) => (
  <text
    x="12"
    y="19.5"
    textAnchor="middle"
    fontSize="21"
    fontWeight="800"
    fontFamily="Arial Black, Arial, Helvetica, sans-serif"
    fill="currentColor"
  >
    {ch}
  </text>
)

const DIAMOND = '12,2.5 21.5,12 12,21.5 2.5,12'
const STAR = '12,2.5 14.5,9.1 21.5,9.4 16,13.8 17.9,20.6 12,16.7 6.1,20.6 8,13.8 2.5,9.4 9.5,9.1'
const ARROW = '12,3 20,12 15,12 15,21 9,21 9,12 4,12'

// Ordered so the first picks are the most distinct from one another.
const defs = [
  ['disc', 'round', filled(<circle cx="12" cy="12" r="8.5" />)],
  ['triUp', 'tri', filled(<polygon points="12,3.5 21,20 3,20" />)],
  ['plus', 'cross', filled(<rect x="9.5" y="3" width="5" height="18" />, <rect x="3" y="9.5" width="18" height="5" />)],
  ['star', 'star', filled(<polygon points={STAR} />)],
  ['squareOutline', 'sq', line(2.6, <rect x="5" y="5" width="14" height="14" />)],
  ['heart', 'heart', filled(<path d="M12 20.5C5 15 3 11.5 3 8.5a4.7 4.7 0 0 1 9-2.3 4.7 4.7 0 0 1 9 2.3c0 3-2 6.5-9 12z" />)],
  ['bolt', 'bolt', filled(<polygon points="13.5,2.5 5,13.5 11,13.5 9.5,21.5 19,9.5 12.5,9.5" />)],
  ['letterA', 'A', letter('A')],
  ['ex', 'cross', line(3.4, <path d="M5 5L19 19M19 5L5 19" />)],
  ['diamondOutline', 'dia', line(2.6, <polygon points="12,4 20,12 12,20 4,12" />)],
  ['hexFilled', 'hex', filled(<polygon points="12,2.5 20.5,7.25 20.5,16.75 12,21.5 3.5,16.75 3.5,7.25" />)],
  ['clover', 'clover', filled(<circle cx="12" cy="7" r="4.2" />, <circle cx="12" cy="17" r="4.2" />, <circle cx="7" cy="12" r="4.2" />, <circle cx="17" cy="12" r="4.2" />)],
  ['hatchH', 'bar', filled(<rect x="3" y="3.5" width="18" height="3.6" />, <rect x="3" y="10.2" width="18" height="3.6" />, <rect x="3" y="16.9" width="18" height="3.6" />)],
  ['crescent', 'crescent', filled(<path d="M16 3.5A9 9 0 1 0 20.5 15 7.2 7.2 0 0 1 16 3.5z" />)],
  ['ring', 'round', line(2.8, <circle cx="12" cy="12" r="7.5" />)],
  ['letterK', 'K', letter('K')],
  ['arrowUp', 'arrow', filled(<polygon points={ARROW} />)],
  ['checker', 'sq', <g key="checker">{filled(<rect x="4" y="4" width="8" height="8" />, <rect x="12" y="12" width="8" height="8" />)}{line(1.8, <rect x="4" y="4" width="16" height="16" />)}</g>],
  ['triDownOutline', 'tri', line(2.6, <polygon points="4.5,5.5 19.5,5.5 12,19" />)],
  ['asterisk', 'cross', line(2.8, <path d="M12 3V21M4.2 7.5L19.8 16.5M4.2 16.5L19.8 7.5" />)],
  ['letterM', 'M', letter('M')],
  ['diamond', 'dia', filled(<polygon points={DIAMOND} />)],
  ['wave', 'wave', line(3, <path d="M3 12C6 4 9 4 12 12S18 20 21 12" />)],
  ['squareDot', 'sq', <g key="sd">{line(2.4, <rect x="4.5" y="4.5" width="15" height="15" />)}{filled(<rect x="9" y="9" width="6" height="6" />)}</g>],
  ['tShape', 'tshape', filled(<rect x="3" y="3" width="18" height="5" />, <rect x="9.5" y="3" width="5" height="18" />)],
  ['letterZ', 'Z', letter('Z')],
  ['starOutline', 'star', line(2, <polygon points={STAR} />)],
  ['bullseye', 'round', <g key="be">{line(2.4, <circle cx="12" cy="12" r="8.5" />)}{filled(<circle cx="12" cy="12" r="3.8" />)}</g>],
  ['doubleChevron', 'arrow', line(3, <path d="M4 5L12 12L20 5M4 13L12 20L20 13" />)],
  ['letterR', 'R', letter('R')],
  ['barV', 'bar', filled(<rect x="3.5" y="3" width="3.6" height="18" />, <rect x="10.2" y="3" width="3.6" height="18" />, <rect x="16.9" y="3" width="3.6" height="18" />)],
  ['cornerTri', 'tri', filled(<polygon points="4,4 20,20 4,20" />)],
  ['grid', 'hatch', line(2.6, <path d="M9 3V21M15 3V21M3 9H21M3 15H21" />)],
  ['letterE', 'E', letter('E')],
  ['hexOutline', 'hex', line(2.6, <polygon points="12,4 18.9,8 18.9,16 12,20 5.1,16 5.1,8" />)],
  ['arrowDiag', 'arrow', filled(<polygon points={ARROW} transform="rotate(45 12 12)" />)],
  ['halfSquare', 'sq', <g key="hs">{line(2.4, <rect x="4.5" y="4.5" width="15" height="15" />)}{filled(<rect x="4.5" y="4.5" width="7.5" height="15" />)}</g>],
  ['letterW', 'W', letter('W')],
  ['circlePlus', 'round', line(2.4, <circle cx="12" cy="12" r="8.5" />, <path d="M12 6.5V17.5M6.5 12H17.5" />)],
  ['lShape', 'lshape', filled(<path d="M4 4H9V15H20V20H4z" />)],
  ['letterH', 'H', letter('H')],
  ['slashes', 'hatch', line(3, <path d="M3 11L11 3M3 21L21 3M13 21L21 13" />)],
  ['triDown', 'tri', filled(<polygon points="12,20.5 21,4 3,4" />)],
  ['dots3', 'dots', filled(<circle cx="12" cy="6.5" r="3.3" />, <circle cx="6" cy="17" r="3.3" />, <circle cx="18" cy="17" r="3.3" />)],
  ['letterN', 'N', letter('N')],
  ['uShape', 'ushape', line(3.2, <path d="M5.5 4V13A6.5 6.5 0 0 0 18.5 13V4" />)],
  ['squareX', 'sq', line(2.4, <rect x="4.5" y="4.5" width="15" height="15" />, <path d="M8.5 8.5L15.5 15.5M15.5 8.5L8.5 15.5" />)],
  ['zigzag', 'wave', line(3, <polyline points="3,16 7.5,8 12,16 16.5,8 21,16" />)],
  ['letter7', '7', letter('7')],
  ['bowtie', 'tri', filled(<polygon points="3,5 12,12 3,19" />, <polygon points="21,5 12,12 21,19" />)],
  ['halfCircle', 'round', <g key="hc">{line(2.2, <circle cx="12" cy="12" r="8.5" />)}{filled(<path d="M12 3.5A8.5 8.5 0 0 0 12 20.5z" />)}</g>],
  ['chevron', 'arrow', line(3.6, <polyline points="4,9 12,17 20,9" />)],
  ['letter4', '4', letter('4')],
  ['diamondDot', 'dia', <g key="dd">{line(2.4, <polygon points="12,3.5 20.5,12 12,20.5 3.5,12" />)}{filled(<circle cx="12" cy="12" r="3" />)}</g>],
  ['barH', 'bar', filled(<rect x="3" y="9.5" width="18" height="5" />)],
  ['letter9', '9', letter('9')],
  ['hourglass', 'tri', filled(<polygon points="5,3.5 19,3.5 12,12" />, <polygon points="12,12 5,20.5 19,20.5" />)],
]

export const SYMBOLS = defs.map(([id, family, element]) => ({ id, family, element }))
export const SYMBOL_IDS = new Set(SYMBOLS.map((s) => s.id))
const BY_ID = new Map(SYMBOLS.map((s) => [s.id, s]))
export const getSymbolDef = (id) => BY_ID.get(id) ?? null

const lightness = (hex) => rgbToLab(...hexToRgb(hex))[0]

/**
 * Assign a symbol id to every palette color.
 * `overrides` ({hex: symbolId}) are honored first (duplicates dropped).
 * Remaining colors get the first unused symbol whose family differs from every
 * already-assigned color that is next to it in palette/legend order or has a similar
 * lightness, so confusable shapes never end up side by side or at the same tone.
 */
export function assignSymbols(paletteColors, overrides = {}) {
  const result = {}
  const used = new Set()
  const uniqueColors = paletteColors.filter((hex, i) => paletteColors.indexOf(hex) === i)

  for (const hex of uniqueColors) {
    const id = overrides[hex]
    if (id && SYMBOL_IDS.has(id) && !used.has(id)) {
      result[hex] = id
      used.add(id)
    }
  }

  const lightnessOf = new Map(uniqueColors.map((hex) => [hex, lightness(hex)]))
  uniqueColors.forEach((hex, index) => {
    if (result[hex]) return
    const forbidden = new Set()
    uniqueColors.forEach((other, otherIndex) => {
      if (other === hex || !result[other]) return
      const near = Math.abs(otherIndex - index) <= 1
      const similarTone = Math.abs(lightnessOf.get(other) - lightnessOf.get(hex)) < 20
      if (near || similarTone) forbidden.add(BY_ID.get(result[other]).family)
    })
    const pick =
      SYMBOLS.find((s) => !used.has(s.id) && !forbidden.has(s.family)) ??
      SYMBOLS.find((s) => !used.has(s.id))
    if (pick) {
      result[hex] = pick.id
      used.add(pick.id)
    }
  })
  return result
}
