import { jsPDF } from 'jspdf'

import { HOOP_SIZES, EMPTY_COLOR, contrastColor } from './crossStitch'
import { hexToRgb } from './dmc'
import { rasterizeSymbol } from './symbolRaster'

const PAGE_SIZES = {
  letter: { w: 215.9, h: 279.4, label: 'Letter' },
  a4: { w: 210, h: 297, label: 'A4' },
}

const INK = '#3b2f2f'
const SOFT = '#6e5d55'
const ACCENT = '#c8553d'
const PAPER_SUNKEN = '#efe5d3'
const PINK = '#ebc9c0'

const MARGIN = 12
const OVERLAP = 2
const SECTION_CELL = 3.6 // mm, starting size used to decide how many sections are needed

const fmtIn = (v) => `${v.toFixed(1)}"`
const fmtCm = (v) => `${(v * 2.54).toFixed(1)}`

const skeinText = (stitches, aida) => {
  // ~3.4/aida inches of strand per stitch, 2 strands, 6 strands x 8 m per skein.
  const skeins = (stitches * 3.4 * 2) / aida / (6 * 315)
  const q = Math.max(1, Math.ceil(skeins * 4))
  const whole = Math.floor(q / 4)
  const frac = ['', '1/4', '1/2', '3/4'][q % 4]
  return [whole || '', frac].filter(Boolean).join(' ') || '1/4'
}

const axisSections = (total, cap) => {
  if (total <= cap) return [{ start: 0, len: total }]
  const n = Math.ceil((total - OVERLAP) / (cap - OVERLAP))
  const span = Math.ceil((total + (n - 1) * OVERLAP) / n)
  return Array.from({ length: n }, (_, k) => {
    const start = k * (span - OVERLAP)
    return { start, len: Math.min(span, total - start) }
  })
}

const setFill = (doc, hex) => {
  const [r, g, b] = hexToRgb(hex)
  doc.setFillColor(r, g, b)
}
const setStroke = (doc, hex) => {
  const [r, g, b] = hexToRgb(hex)
  doc.setDrawColor(r, g, b)
}
const setText = (doc, hex) => {
  const [r, g, b] = hexToRgb(hex)
  doc.setTextColor(r, g, b)
}

const grayOf = (hex) => {
  const [r, g, b] = hexToRgb(hex)
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  const v = Math.round(40 + (lum / 255) * 200)
  return `#${v.toString(16).padStart(2, '0').repeat(3)}`
}

export async function exportPatternPdf({
  project,
  pixelColors,
  legendEntries,
  mode = 'both',
  pageSize = 'letter',
  returnBytes = false,
}) {
  const { w: PW, h: PH } = PAGE_SIZES[pageSize] ?? PAGE_SIZES.letter
  const W = project.width
  const H = project.height
  const aida = project.aidaCount
  const wantColor = mode === 'color' || mode === 'both'
  const wantBw = mode === 'bw' || mode === 'both'
  const title = project.name || 'Cross stitch pattern'

  const doc = new jsPDF({ unit: 'mm', format: [PW, PH], orientation: 'portrait', compress: true })
  doc.setProperties({ title, creator: 'Tapestry Maker' })

  // ---------- symbol images (embedded once, reused per cell) ----------
  const imageCache = new Map()
  const symbolImage = async (id, color) => {
    const key = `${id}|${color}`
    if (!imageCache.has(key)) imageCache.set(key, await rasterizeSymbol(id, color))
    return { key, data: imageCache.get(key) }
  }
  const imgFor = {}
  for (const entry of legendEntries) {
    imgFor[`${entry.hex}|black`] = await symbolImage(entry.symbol, '#000000')
    imgFor[`${entry.hex}|white`] = await symbolImage(entry.symbol, '#ffffff')
  }
  const drawSymbol = (hex, bw, x, y, size) => {
    const tone = bw || contrastColor(hex) === '#111111' ? 'black' : 'white'
    const img = imgFor[`${hex}|${tone}`]
    if (!img?.data) return
    const pad = size * 0.1
    doc.addImage(img.data, 'PNG', x + pad, y + pad, size - 2 * pad, size - 2 * pad, img.key)
  }

  // ---------- derived numbers ----------
  let minX = W, minY = H, maxX = -1, maxY = -1
  pixelColors.forEach((hex, i) => {
    if (hex === EMPTY_COLOR) return
    const x = i % W
    const y = Math.floor(i / W)
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  })
  const hasStitches = maxX >= 0
  const stitchedW = hasStitches ? maxX - minX + 1 : W
  const stitchedH = hasStitches ? maxY - minY + 1 : H
  const widthIn = W / aida
  const heightIn = H / aida
  const diagonal = Math.hypot(stitchedW, stitchedH) / aida + 1
  const hoop = HOOP_SIZES.find((h) => h.inches >= diagonal)
  const hoopText = hoop ? `${hoop.inches} in / ${(hoop.inches * 2.54).toFixed(1)} cm` : 'larger than 12 in'
  const clothW = Math.ceil(widthIn + 4)
  const clothH = Math.ceil(heightIn + 4)
  const totalStitches = legendEntries.reduce((sum, e) => sum + e.count, 0)

  // ---------- layout plan ----------
  const HEADER_H = 24
  const LABEL = 7
  const ITEM_W = 26
  const legendRows = Math.ceil(legendEntries.length / Math.floor((PW - 2 * MARGIN) / ITEM_W))
  const LEGEND_H = legendRows * 7 + 3
  const FOOTER_H = 8
  const availW = PW - 2 * MARGIN - 2 * LABEL
  const availH = PH - 2 * MARGIN - HEADER_H - 2 * LABEL - LEGEND_H - FOOTER_H

  const capCols = Math.max(OVERLAP + 1, Math.floor(availW / SECTION_CELL))
  const capRows = Math.max(OVERLAP + 1, Math.floor(availH / SECTION_CELL))
  const colSecs = axisSections(W, capCols)
  const rowSecs = axisSections(H, capRows)
  const sectionCount = colSecs.length * rowSecs.length
  const maxSpanCols = Math.max(...colSecs.map((s) => s.len))
  const maxSpanRows = Math.max(...rowSecs.map((s) => s.len))
  const sectionCell = Math.min(availW / maxSpanCols, availH / maxSpanRows, 6)

  let nextPage = 3
  const plan = {}
  if (wantColor) {
    plan.colorOverview = nextPage
    plan.colorSections = nextPage + 1
    nextPage += 1 + sectionCount
  }
  if (wantBw) {
    plan.bwOverview = nextPage
    plan.bwSections = nextPage + 1
    nextPage += 1 + sectionCount
  }

  // ---------- shared drawing ----------
  const pageHeader = (heading, ...lines) => {
    setText(doc, INK)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    doc.text(`"${title}"`, PW / 2, MARGIN + 6, { align: 'center' })
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    setText(doc, SOFT)
    doc.text(
      `Count: ${W} x ${H}  |  Finished size: ${fmtIn(widthIn)} x ${fmtIn(heightIn)} (${fmtCm(widthIn)} x ${fmtCm(heightIn)} cm) on ${aida} count`,
      PW / 2,
      MARGIN + 11.5,
      { align: 'center' },
    )
    setText(doc, ACCENT)
    doc.setFont('helvetica', 'bold')
    doc.text(heading, PW / 2, MARGIN + 17, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    setText(doc, SOFT)
    doc.setFontSize(8)
    lines.forEach((text, i) => doc.text(text, PW / 2, MARGIN + 21 + i * 3.5, { align: 'center' }))
  }

  const drawLegend = (bw, y) => {
    const perRow = Math.floor((PW - 2 * MARGIN) / ITEM_W)
    legendEntries.forEach((entry, i) => {
      const x = MARGIN + (i % perRow) * ITEM_W
      const yy = y + Math.floor(i / perRow) * 7
      const box = 5.4
      if (bw) {
        setFill(doc, '#ffffff')
        setStroke(doc, INK)
        doc.setLineWidth(0.2)
        doc.rect(x, yy, box, box, 'FD')
      } else {
        setFill(doc, entry.hex)
        setStroke(doc, INK)
        doc.setLineWidth(0.2)
        doc.rect(x, yy, box, box, 'FD')
      }
      drawSymbol(entry.hex, bw, x, yy, box)
      setText(doc, INK)
      doc.setFontSize(7.5)
      doc.text(entry.dmcNumber ? `DMC ${entry.dmcNumber}` : entry.hex, x + box + 1.6, yy + 3.7)
    })
  }

  // Draw a rectangle of the pattern: cells, symbols, grid, labels.
  const drawArea = ({ x0, y0, cell, col0, row0, cols, rows, bw, symbols, overlapLeft = 0, overlapTop = 0, labels = true }) => {
    const cellOf = (c, r) => pixelColors[(row0 + r) * W + col0 + c]
    // fills
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const hex = cellOf(c, r)
        if (hex === EMPTY_COLOR) continue
        const x = x0 + c * cell
        const y = y0 + r * cell
        if (!bw) {
          setFill(doc, hex)
          doc.rect(x, y, cell, cell, 'F')
        } else if (!symbols) {
          setFill(doc, grayOf(hex))
          doc.rect(x, y, cell, cell, 'F')
        }
        if (symbols) drawSymbol(hex, bw, x, y, cell)
      }
    }
    // overlap shading: stitches already covered by the neighbouring page
    if (overlapLeft || overlapTop) {
      doc.saveGraphicsState()
      doc.setGState(new doc.GState({ opacity: 0.62 }))
      setFill(doc, '#ffffff')
      if (overlapLeft) doc.rect(x0, y0, overlapLeft * cell, rows * cell, 'F')
      if (overlapTop) doc.rect(x0, y0, cols * cell, overlapTop * cell, 'F')
      doc.restoreGraphicsState()
      setStroke(doc, ACCENT)
      doc.setLineWidth(0.3)
      doc.setLineDashPattern([1.2, 1], 0)
      if (overlapLeft) doc.line(x0 + overlapLeft * cell, y0, x0 + overlapLeft * cell, y0 + rows * cell)
      if (overlapTop) doc.line(x0, y0 + overlapTop * cell, x0 + cols * cell, y0 + overlapTop * cell)
      doc.setLineDashPattern([], 0)
    }
    // grid lines, faint first so the strong ones sit on top
    const styles = [
      { test: (g) => g % 10 !== 0 && g % 5 !== 0, width: 0.05, color: '#bdb3a4', minCell: 0.8 },
      { test: (g) => g % 10 !== 0 && g % 5 === 0, width: 0.14, color: '#7a6d62', minCell: 0 },
      { test: (g) => g % 10 === 0, width: 0.3, color: '#2a2020', minCell: 0 },
    ]
    for (const style of styles) {
      if (cell < style.minCell) continue
      doc.setLineWidth(style.width)
      setStroke(doc, style.color)
      for (let c = 0; c <= cols; c += 1) {
        if (style.test(col0 + c)) doc.line(x0 + c * cell, y0, x0 + c * cell, y0 + rows * cell)
      }
      for (let r = 0; r <= rows; r += 1) {
        if (style.test(row0 + r)) doc.line(x0, y0 + r * cell, x0 + cols * cell, y0 + r * cell)
      }
    }
    // frame
    doc.setLineWidth(0.3)
    setStroke(doc, '#2a2020')
    doc.rect(x0, y0, cols * cell, rows * cell, 'S')
    // number labels every 10
    if (labels) {
      doc.setFontSize(7)
      setText(doc, SOFT)
      for (let c = 0; c <= cols; c += 1) {
        const g = col0 + c
        if (g % 10 !== 0 || g === 0) continue
        doc.text(String(g), x0 + c * cell, y0 - 1.6, { align: 'center' })
        doc.text(String(g), x0 + c * cell, y0 + rows * cell + 3.4, { align: 'center' })
      }
      for (let r = 0; r <= rows; r += 1) {
        const g = row0 + r
        if (g % 10 !== 0 || g === 0) continue
        doc.text(String(g), x0 - 1.4, y0 + r * cell + 0.9, { align: 'right' })
        doc.text(String(g), x0 + cols * cell + 1.4, y0 + r * cell + 0.9, { align: 'left' })
      }
      // first/last edge labels
      if (col0 === 0) doc.text('0', x0, y0 - 1.6, { align: 'center' })
      if (row0 === 0) doc.text('0', x0 - 1.4, y0 + 0.9, { align: 'right' })
    }
  }

  const drawOverview = (bw) => {
    doc.addPage()
    pageHeader(bw ? 'Overview (black & white)' : 'Overview', 'Full pattern on one page. Numbers count stitches from the top left.')
    const top = MARGIN + HEADER_H + LABEL
    const cell = Math.min(availW / W, availH / H)
    const x0 = (PW - W * cell) / 2
    const symbols = cell >= 1.4 // show symbols on the color overview too, when cells are big enough
    drawArea({ x0, y0: top, cell, col0: 0, row0: 0, cols: W, rows: H, bw, symbols })
    // center markers
    setFill(doc, SOFT)
    const cx = x0 + (W * cell) / 2
    const cy = top + (H * cell) / 2
    doc.triangle(cx - 1.4, top - 4.8, cx + 1.4, top - 4.8, cx, top - 3, 'F')
    doc.triangle(x0 - 5, cy - 1.4, x0 - 5, cy + 1.4, x0 - 3.3, cy, 'F')
    drawLegend(bw, top + H * cell + LABEL + 2)
  }

  const drawSections = (bw) => {
    colSecs.forEach((cs, ci) => {
      rowSecs.forEach((rs, ri) => {
        const index = ri * colSecs.length + ci + 1
        doc.addPage()
        pageHeader(
          `${bw ? 'B&W ' : ''}Section ${index} of ${sectionCount}`,
          `Columns ${cs.start + 1}-${cs.start + cs.len}, rows ${rs.start + 1}-${rs.start + rs.len}` +
            (sectionCount > 1 ? '  |  shaded cells overlap the neighbouring section' : ''),
        )
        const top = MARGIN + HEADER_H + LABEL
        const x0 = (PW - cs.len * sectionCell) / 2
        const overlapLeft = ci > 0 ? colSecs[ci - 1].start + colSecs[ci - 1].len - cs.start : 0
        const overlapTop = ri > 0 ? rowSecs[ri - 1].start + rowSecs[ri - 1].len - rs.start : 0
        drawArea({
          x0, y0: top, cell: sectionCell,
          col0: cs.start, row0: rs.start, cols: cs.len, rows: rs.len,
          bw, symbols: true, overlapLeft, overlapTop,
        })
        // mini-map of where this section sits
        if (sectionCount > 1) {
          const mw = 16
          const mh = Math.max(8, mw * (H / W))
          const mx = PW - MARGIN - mw
          const my = MARGIN + 1
          const mc = mw / W
          const mr = mh / H
          setStroke(doc, SOFT)
          doc.setLineWidth(0.2)
          doc.rect(mx, my, mw, mh, 'S')
          setFill(doc, PINK)
          doc.rect(mx + cs.start * mc, my + rs.start * mr, cs.len * mc, rs.len * mr, 'FD')
        }
        drawLegend(bw, top + rs.len * sectionCell + LABEL + 2)
      })
    })
  }

  // ---------- page 1: cover ----------
  setStroke(doc, PINK)
  doc.setLineWidth(1.4)
  doc.roundedRect(MARGIN, MARGIN, PW - 2 * MARGIN, PH - 2 * MARGIN, 3, 3, 'S')
  setText(doc, ACCENT)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.text('TAPESTRY MAKER', PW / 2, MARGIN + 11, { align: 'center' })
  const prevTop = MARGIN + 18
  const prevW = PW - 2 * MARGIN - 20
  const prevH = PH - 2 * MARGIN - 80
  const prevCell = Math.min(prevW / W, prevH / H)
  const prevX = (PW - W * prevCell) / 2
  setFill(doc, '#ffffff')
  setStroke(doc, PINK)
  doc.setLineWidth(0.5)
  doc.rect(prevX - 3, prevTop - 3, W * prevCell + 6, H * prevCell + 6, 'FD')
  drawArea({ x0: prevX, y0: prevTop, cell: prevCell, col0: 0, row0: 0, cols: W, rows: H, bw: false, symbols: false, labels: false })
  const capY = prevTop + H * prevCell + 14
  setText(doc, INK)
  doc.setFontSize(22)
  doc.text(`"${title}"`, PW / 2, capY, { align: 'center' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10.5)
  doc.text(`Count: ${W} x ${H}  |  Finished size: ${fmtIn(widthIn)} x ${fmtIn(heightIn)} (${fmtCm(widthIn)} x ${fmtCm(heightIn)} cm)`, PW / 2, capY + 8, { align: 'center' })
  doc.text(`Suggested ${aida}ct aida size: ${clothW} x ${clothH} in  |  Suggested hoop size: ${hoopText}`, PW / 2, capY + 14, { align: 'center' })
  doc.text(`${legendEntries.length} colors  |  ${totalStitches} stitches`, PW / 2, capY + 20, { align: 'center' })

  // ---------- page 2: about ----------
  doc.addPage()
  setText(doc, INK)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('About this pattern', PW / 2, MARGIN + 14, { align: 'center' })
  const tableX = MARGIN + 8
  const tableW = PW - 2 * (MARGIN + 8)
  let y = MARGIN + 26

  const heading = (text) => {
    doc.setFontSize(13)
    setText(doc, INK)
    doc.setFont('helvetica', 'bold')
    doc.text(text, PW / 2, y, { align: 'center' })
    y += 4
  }
  const headRow = (cols) => {
    setFill(doc, PAPER_SUNKEN)
    setStroke(doc, '#dccfb8')
    doc.setLineWidth(0.2)
    doc.rect(tableX, y, tableW, 7, 'FD')
    doc.setFontSize(9)
    setText(doc, INK)
    doc.setFont('helvetica', 'bold')
    cols.forEach(([label, x]) => doc.text(label, tableX + x, y + 4.8))
    y += 7
  }

  heading('Stitch type')
  headRow([['Stitch', 4], ['Strands', tableW - 24]])
  doc.setFont('helvetica', 'normal')
  setStroke(doc, '#dccfb8')
  doc.rect(tableX, y, tableW, 7, 'S')
  doc.text('Cross stitch', tableX + 4, y + 4.8)
  doc.text('2', tableX + tableW - 24, y + 4.8)
  y += 13

  heading('Thread')
  const colSym = 4
  const colDmc = 20
  const colName = 48
  const colCount = tableW - 56
  const colSkein = tableW - 28
  headRow([['Symbol', colSym], ['DMC', colDmc], ['Name', colName], ['Stitches', colCount], ['Skeins*', colSkein]])
  legendEntries.forEach((entry) => {
    const rowH = 8
    if (y + rowH > PH - MARGIN - 70) {
      doc.addPage()
      y = MARGIN + 12
    }
    setStroke(doc, '#dccfb8')
    setFill(doc, entry.hex)
    doc.rect(tableX, y, tableW, rowH, 'S')
    doc.rect(tableX + colSym - 1, y + 1, 6, 6, 'FD')
    drawSymbol(entry.hex, false, tableX + colSym - 1, y + 1, 6)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    setText(doc, INK)
    doc.text(entry.dmcNumber ? String(entry.dmcNumber) : 'Custom', tableX + colDmc, y + 5.3)
    doc.text(doc.splitTextToSize(entry.name, colCount - colName - 4)[0], tableX + colName, y + 5.3)
    doc.text(String(entry.count), tableX + colCount, y + 5.3)
    doc.text(skeinText(entry.count, aida), tableX + colSkein, y + 5.3)
    y += rowH
  })
  doc.setFontSize(7.5)
  setText(doc, SOFT)
  doc.text('*Estimate for 2 strands of 6-strand floss, full cross stitches. Buy a little extra.', tableX, y + 4)
  y += 12

  heading('Notes')
  const notes = [
    `Stitched area is about ${fmtIn(stitchedW / aida)} x ${fmtIn(stitchedH / aida)} (${stitchedW} x ${stitchedH} stitches). On ${aida} count aida, allow cloth of about ${clothW} x ${clothH} in. A ${hoopText} hoop is suggested.`,
    wantColor ? `On screen: use the color overview on page ${plan.colorOverview} and zoom in.` : null,
    wantColor ? `Printing in color: print the sections on pages ${plan.colorSections}-${plan.colorSections + sectionCount - 1}. Tape neighbouring sections together; do not stitch the faded, dashed-edge cells, as they were already stitched on the adjacent page.` : null,
    wantBw ? `Printing in black & white: use the symbol-only overview on page ${plan.bwOverview} and the sections on pages ${plan.bwSections}-${plan.bwSections + sectionCount - 1}. The faded cells overlap the neighbouring section.` : null,
    'Numbers around each chart count stitches from the top left corner. Heavier lines mark every 10 stitches.',
  ].filter(Boolean)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  setText(doc, INK)
  notes.forEach((note) => {
    const lines = doc.splitTextToSize(note, tableW - 8)
    if (y + lines.length * 4.2 > PH - MARGIN - 8) return
    doc.text('-', tableX + 2, y + 4)
    doc.text(lines, tableX + 6, y + 4)
    y += lines.length * 4.2 + 2.5
  })

  // ---------- chart pages ----------
  if (wantColor) {
    drawOverview(false)
    drawSections(false)
  }
  if (wantBw) {
    drawOverview(true)
    drawSections(true)
  }

  // ---------- footers ----------
  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    setText(doc, SOFT)
    doc.text(String(p), MARGIN + 2, PH - MARGIN + 3)
    doc.text('Created with Tapestry Maker', PW - MARGIN - 2, PH - MARGIN + 3, { align: 'right' })
  }

  const safe = String(title).replace(/[^\w-]+/g, '_')
  if (returnBytes) return { pages, bytes: doc.output('arraybuffer') }
  doc.save(`${safe}-pattern.pdf`)
  return { pages }
}
