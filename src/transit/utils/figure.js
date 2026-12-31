export const PALETTES = {
  default: [
    '#00847c',
    '#d5542e',
    '#4354b3',
    '#b67900',
    '#376e98',
    '#a53c65',
    '#49753c',
    '#754784',
    '#616765',
    '#004879',
  ],
  bold: [
    '#e63946',
    '#457b9d',
    '#2d6a4f',
    '#f4a261',
    '#6d6875',
    '#264653',
    '#e9c46a',
    '#f3722c',
    '#90be6d',
    '#277da1',
  ],
  pastel: [
    '#a8dadc',
    '#ffd6a5',
    '#c8b6ff',
    '#ffafcc',
    '#b7e4c7',
    '#ffc8a2',
    '#b5ead7',
    '#c7ceea',
    '#e2f0cb',
    '#ffdac1',
  ],
  earth: [
    '#6b4226',
    '#a0785a',
    '#c8a97e',
    '#7c9a7e',
    '#4a7c59',
    '#c4722a',
    '#8b6245',
    '#5c8374',
    '#a3705f',
    '#d4a853',
  ],
  viridis: [
    '#440154',
    '#31688e',
    '#35b779',
    '#fde725',
    '#443983',
    '#21908d',
    '#8fd744',
    '#b5de2b',
    '#1f9e89',
    '#482878',
  ],
  monochrome: [
    '#1a1a1a',
    '#444444',
    '#666666',
    '#888888',
    '#aaaaaa',
    '#333333',
    '#555555',
    '#777777',
    '#999999',
    '#bbbbbb',
  ],
}

export function download(blob, name) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export async function exportFigure(svg, format, scale) {
  const data = new XMLSerializer().serializeToString(svg)
  const blob = new Blob([data], { type: 'image/svg+xml;charset=utf-8' })
  if (format === 'SVG') return download(blob, 'timeline.svg')
  const img = new Image()
  const url = URL.createObjectURL(blob)
  try {
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    const w = img.naturalWidth,
      h = img.naturalHeight
    const ratio = Math.min(scale, 15000 / w, 15000 / h, Math.sqrt(16000000 / (w * h)))
    canvas.width = Math.ceil(w * ratio)
    canvas.height = Math.ceil(h * ratio)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    if (format === 'PNG') {
      const png = await new Promise((resolve) => canvas.toBlob(resolve))
      if (!png) throw new Error('Image too large')
      download(png, 'timeline.png')
    } else {
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF({ orientation: w >= h ? 'landscape' : 'portrait', format: 'a4' })
      const { pageSize } = doc.internal
      const fit = Math.min((pageSize.width - 20) / w, (pageSize.height - 20) / h)
      doc.addImage(canvas, 'PNG', 10, 10, w * fit, h * fit, undefined, 'FAST')
      doc.save('timeline.pdf')
    }
  } finally {
    URL.revokeObjectURL(url)
  }
}
