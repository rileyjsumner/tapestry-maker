import quantizeLab from './quantizeLab'
import { nearestDmc } from './dmc'
import { EMPTY_COLOR } from './crossStitch'
import { detectBackground } from './removeBackground'

const toHex = (r, g, b) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`

/**
 * Turn grid-resolution RGBA into palette + per-cell colors.
 * Background removal runs first, so background cells never reach the quantizer
 * (they don't consume palette slots or DMC colors). Background cells become
 * EMPTY_COLOR, the editor's "no stitch" value in both crafts.
 */
export function buildImageImport({
  rgba,
  width,
  height,
  colorCount,
  isCrossStitch,
  removeBg,
  tolerance,
}) {
  const total = width * height
  const bg = removeBg
    ? detectBackground(rgba, width, height, tolerance)
    : { mask: new Uint8Array(total), usedTransparency: false, count: 0 }

  // Composite over white (matches previous behavior for translucent pixels).
  const pixels = []
  const cellOfPixel = []
  for (let i = 0; i < total; i += 1) {
    if (bg.mask[i]) continue
    const a = rgba[i * 4 + 3] / 255
    const mix = (c) => Math.round(c * a + 255 * (1 - a))
    pixels.push([mix(rgba[i * 4]), mix(rgba[i * 4 + 1]), mix(rgba[i * 4 + 2])])
    cellOfPixel.push(i)
  }

  const pixelColors = new Array(total).fill(EMPTY_COLOR)
  if (pixels.length === 0) {
    return { paletteColors: [], pixelColors, bgMask: bg.mask, bgCount: bg.count, usedTransparency: bg.usedTransparency }
  }

  const quantized = quantizeLab(pixels, colorCount)
  let { indexMap } = quantized
  let paletteColors = quantized.palette.map((c) => toHex(c.r, c.g, c.b))
  if (isCrossStitch) {
    // Snap to the closest DMC thread, merging colors that land on the same one.
    const snapped = quantized.palette.map((c) => nearestDmc(c.r, c.g, c.b).hex)
    paletteColors = snapped.filter((hex, i) => snapped.indexOf(hex) === i)
    const remap = snapped.map((hex) => paletteColors.indexOf(hex))
    indexMap = indexMap.map((p) => remap[p])
  }
  indexMap.forEach((p, k) => {
    pixelColors[cellOfPixel[k]] = paletteColors[Math.max(0, Math.min(paletteColors.length - 1, p))]
  })

  return {
    paletteColors,
    pixelColors,
    bgMask: bg.mask,
    bgCount: bg.count,
    usedTransparency: bg.usedTransparency,
  }
}
