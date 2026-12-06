import { rgbToLab } from './dmc'

export const DEFAULT_BG_TOLERANCE = 14
export const MAX_BG_TOLERANCE = 60

const ALPHA_CUTOFF = 128
// If more than this share of the image is transparent, trust transparency alone.
const TRANSPARENT_SHARE = 0.02
// An edge color counts as "background" if it covers this share of the opaque border.
const MIN_EDGE_SHARE = 0.15
const MAX_EDGE_REFS = 3

const deltaE = (a, b) => {
  const dl = a[0] - b[0]
  const da = a[1] - b[1]
  const db = a[2] - b[2]
  return Math.sqrt(dl * dl + da * da + db * db)
}

// Border cell indices (each once).
const borderIndices = (width, height) => {
  const out = []
  for (let x = 0; x < width; x += 1) {
    out.push(x)
    if (height > 1) out.push((height - 1) * width + x)
  }
  for (let y = 1; y < height - 1; y += 1) {
    out.push(y * width)
    if (width > 1) out.push(y * width + width - 1)
  }
  return out
}

/**
 * Detect background cells.
 *
 * `rgba` is Uint8ClampedArray (RGBA, un-premultiplied) at grid resolution.
 * Returns { mask: Uint8Array (1 = background), usedTransparency, count }.
 *
 * - Cells with alpha < 128 are always background.
 * - If the image has meaningful transparency, that is all we use.
 * - Otherwise: find the dominant edge color(s), then flood-fill inward from the
 *   edges through cells within `tolerance` (CIE76 delta E) of one of them. Interior
 *   areas of a similar color that the fill cannot reach stay.
 */
export function detectBackground(rgba, width, height, tolerance) {
  const total = width * height
  const mask = new Uint8Array(total)
  let transparentCount = 0
  for (let i = 0; i < total; i += 1) {
    if (rgba[i * 4 + 3] < ALPHA_CUTOFF) {
      mask[i] = 1
      transparentCount += 1
    }
  }

  if (transparentCount / total > TRANSPARENT_SHARE) {
    return { mask, usedTransparency: true, count: transparentCount }
  }

  // Dominant opaque edge colors, bucketed to 4 bits per channel.
  const border = borderIndices(width, height).filter((i) => !mask[i])
  if (border.length === 0) {
    return { mask, usedTransparency: transparentCount > 0, count: transparentCount }
  }
  const buckets = new Map()
  for (const i of border) {
    const r = rgba[i * 4]
    const g = rgba[i * 4 + 1]
    const b = rgba[i * 4 + 2]
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const entry = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 }
    entry.n += 1
    entry.r += r
    entry.g += g
    entry.b += b
    buckets.set(key, entry)
  }
  const refs = [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .filter((entry, index) => index === 0 || entry.n / border.length >= MIN_EDGE_SHARE)
    .slice(0, MAX_EDGE_REFS)
    .map((entry) => rgbToLab(entry.r / entry.n, entry.g / entry.n, entry.b / entry.n))

  const matches = (i) => {
    const lab = rgbToLab(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2])
    for (const ref of refs) if (deltaE(lab, ref) <= tolerance) return true
    return false
  }

  // Memoize per-cell match results.
  const state = new Int8Array(total) // 0 unknown, 1 match, -1 no match
  const isMatch = (i) => {
    if (state[i] === 0) state[i] = matches(i) ? 1 : -1
    return state[i] === 1
  }

  const filled = new Uint8Array(total)
  const queue = []
  const push = (i) => {
    if (filled[i]) return
    filled[i] = 1
    mask[i] = 1
    queue.push(i)
  }
  for (const i of borderIndices(width, height)) {
    if (mask[i] || isMatch(i)) push(i)
  }
  for (let i = 0; i < total; i += 1) if (mask[i] && !filled[i]) {
    filled[i] = 1
    queue.push(i)
  }

  while (queue.length) {
    const i = queue.pop()
    const x = i % width
    const y = (i - x) / width
    const neighbors = []
    if (x > 0) neighbors.push(i - 1)
    if (x < width - 1) neighbors.push(i + 1)
    if (y > 0) neighbors.push(i - width)
    if (y < height - 1) neighbors.push(i + width)
    for (const n of neighbors) {
      if (!filled[n] && isMatch(n)) push(n)
    }
  }

  let count = 0
  for (let i = 0; i < total; i += 1) count += mask[i]
  return { mask, usedTransparency: transparentCount > 0, count }
}
