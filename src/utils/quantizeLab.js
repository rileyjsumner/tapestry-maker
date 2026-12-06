// Palette picking in CIE Lab: histogram -> distinct-color seeding -> weighted k-means.
//
// Median cut splits by pixel volume, so a big flat area (e.g. navy) eats most of the
// palette as shades while small but clearly different colors (a gold crescent) get
// averaged away. Here seeds are chosen to be perceptually far apart, with a weight that
// only mildly favors popular colors, then k-means refines them.
//
// Same contract as quantizeMedianCut: pixels = [[r,g,b]...] -> { palette:[{r,g,b}], indexMap }.

import { rgbToLab } from './dmc'

const labToRgb = (l, a, b) => {
  const fy = (l + 16) / 116
  const fx = fy + a / 500
  const fz = fy - b / 200
  const inv = (t) => (t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27))
  const x = inv(fx) * 0.95047
  const y = inv(fy)
  const z = inv(fz) * 1.08883
  const lin = [
    x * 3.2404542 + y * -1.5371385 + z * -0.4985314,
    x * -0.969266 + y * 1.8760108 + z * 0.041556,
    x * 0.0556434 + y * -0.2040259 + z * 1.0572252,
  ]
  const gamma = (c) => {
    const v = Math.max(0, Math.min(1, c))
    return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))
  }
  return { r: gamma(lin[0]), g: gamma(lin[1]), b: gamma(lin[2]) }
}

const dist2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2

export default function quantizeLab(pixels, colorCount) {
  const k = Math.max(1, Math.min(256, Math.floor(colorCount || 1)))
  if (!pixels || pixels.length === 0) return { palette: [], indexMap: [] }

  // Histogram on 5-bit RGB bins; each bin keeps its mean Lab and count.
  const bins = new Map()
  const binOf = new Array(pixels.length)
  for (let i = 0; i < pixels.length; i += 1) {
    const [r, g, b] = pixels[i]
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    binOf[i] = key
    const bin = bins.get(key)
    if (bin) {
      bin.n += 1
      bin.r += r
      bin.g += g
      bin.b += b
    } else {
      bins.set(key, { n: 1, r, g, b })
    }
  }
  const items = [...bins.entries()].map(([key, bin]) => ({
    key,
    n: bin.n,
    rgb: [bin.r / bin.n, bin.g / bin.n, bin.b / bin.n],
    lab: rgbToLab(bin.r / bin.n, bin.g / bin.n, bin.b / bin.n),
  }))

  const target = Math.min(k, items.length)

  // Seeding: most popular first, then repeatedly the item maximizing
  // (distance to nearest seed) * sqrt(count). Lone antialiasing pixels carry little
  // weight; a small coherent region of a new hue wins.
  const centers = []
  const first = items.reduce((best, item) => (item.n > best.n ? item : best), items[0])
  centers.push(first.lab.slice())
  const minD = items.map((item) => dist2(item.lab, centers[0]))
  while (centers.length < target) {
    let bestIdx = -1
    let bestScore = -1
    for (let i = 0; i < items.length; i += 1) {
      const score = Math.sqrt(minD[i]) * Math.sqrt(items[i].n)
      if (score > bestScore) {
        bestScore = score
        bestIdx = i
      }
    }
    if (bestIdx === -1 || bestScore <= 0) break
    centers.push(items[bestIdx].lab.slice())
    for (let i = 0; i < items.length; i += 1) {
      minD[i] = Math.min(minD[i], dist2(items[i].lab, centers[centers.length - 1]))
    }
  }

  // Weighted k-means refinement (few iterations; centers stay near their seeds).
  const assign = new Array(items.length).fill(0)
  for (let iter = 0; iter < 8; iter += 1) {
    for (let i = 0; i < items.length; i += 1) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < centers.length; c += 1) {
        const d = dist2(items[i].lab, centers[c])
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      assign[i] = best
    }
    const sums = centers.map(() => [0, 0, 0, 0])
    for (let i = 0; i < items.length; i += 1) {
      const s = sums[assign[i]]
      s[0] += items[i].lab[0] * items[i].n
      s[1] += items[i].lab[1] * items[i].n
      s[2] += items[i].lab[2] * items[i].n
      s[3] += items[i].n
    }
    sums.forEach((s, c) => {
      if (s[3] > 0) centers[c] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]
    })
  }

  // Final color = weighted mean of the cluster members close to the cluster's most
  // common color. Keeps thin features (gold trim) from being dulled by blending in
  // the antialiased pixels around them.
  const NEAR_MODE_SQ = 15 * 15
  const finalCenters = centers.map((center, c) => {
    let mode = null
    for (let i = 0; i < items.length; i += 1) {
      if (assign[i] === c && (!mode || items[i].n > mode.n)) mode = items[i]
    }
    if (!mode) return center
    const sum = [0, 0, 0, 0]
    for (let i = 0; i < items.length; i += 1) {
      if (assign[i] !== c || dist2(items[i].lab, mode.lab) > NEAR_MODE_SQ) continue
      sum[0] += items[i].lab[0] * items[i].n
      sum[1] += items[i].lab[1] * items[i].n
      sum[2] += items[i].lab[2] * items[i].n
      sum[3] += items[i].n
    }
    return [sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3]]
  })

  const palette = finalCenters.map((c) => labToRgb(c[0], c[1], c[2]))
  const indexOfBin = new Map(items.map((item, i) => [item.key, assign[i]]))
  return { palette, indexMap: binOf.map((key) => indexOfBin.get(key)) }
}
