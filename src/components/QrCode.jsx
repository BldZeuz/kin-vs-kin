import qrcode from 'qrcode-generator'
import { useMemo } from 'react'

export function QrCode({ text, className = 'w-full max-w-[300px] border-4 border-bark bg-white', label = 'Code for joining as a buzzer' }) {
  const { size, path } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const n = qr.getModuleCount()
    let d = ''
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
    return { size: n, path: d }
  }, [text])
  // The 4-module white edge is part of the standard; scanners need it.
  return (
    <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} className={className} role="img" aria-label={label} shapeRendering="crispEdges">
      <path d={path} fill="#000" />
    </svg>
  )
}
