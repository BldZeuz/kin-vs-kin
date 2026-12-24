import qrcode from 'qrcode-generator'
import { useMemo, useRef, useState } from 'react'
import { paint } from '../components/palette.js'
import { Btn } from './ui.jsx'

const FALLBACK = [{ name: 'Family 1', color: 'tomato' }, { name: 'Family 2', color: 'blue' }]

function QrCode({ text }) {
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
    <svg viewBox={`-4 -4 ${size + 8} ${size + 8}`} className="w-full max-w-[300px] border-4 border-bark bg-white" role="img" aria-label="Code for joining as a buzzer" shapeRendering="crispEdges">
      <path d={path} fill="#000" />
    </svg>
  )
}

// Fills the whole screen, so players can scan without seeing the answers.
export function BuzzerSetup({ info, counts, families = FALLBACK }) {
  const dialog = useRef(null)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(0)
  const site = info.buzzers[pick % info.buzzers.length]
  const ready = families.filter((_, i) => Boolean(counts[i])).length
  return (
    <>
      <Btn onClick={() => { setOpen(true); dialog.current.showModal() }}>Phone buzzers: {ready} of {families.length}</Btn>
      <dialog ref={dialog} onClose={() => setOpen(false)} aria-labelledby="buzz-title" className="m-0 h-dvh max-h-none w-screen max-w-none overflow-auto bg-chalk p-6 text-bark">
        {open && (
          <div className="mx-auto max-w-4xl py-4">
            <div className="flex items-start justify-between gap-4">
              <h2 id="buzz-title" className="font-sign text-4xl text-tomato sm:text-5xl">Phone buzzers</h2>
              <Btn big onClick={() => dialog.current.close()}>Done</Btn>
            </div>
            {site ? (
              <div className="mt-8 grid items-start gap-8 sm:grid-cols-[300px_1fr]">
                <QrCode text={`${site}#${info.buzzCode}`} />
                <div className="text-xl">
                  <p><b>1.</b> Scan this with phones, one per player or family.</p>
                  <p className="mt-2"><b>2.</b> Tap your name on the phone.</p>
                  <p className="mt-5">No scanner? Open <b className="break-all select-all">{site}</b> and type <b className="tracking-widest select-all">{info.buzzCode}</b>.</p>
                  {!info.hosted && <p className="mt-5 text-lg">All phones must be on the same Wi-Fi as this computer. If the page does not open, allow Node.js through the Windows firewall on private networks.</p>}
                  {info.buzzers.length > 1 && <Btn className="mt-4" onClick={() => setPick((p) => p + 1)}>Page does not open? Try another address</Btn>}
                </div>
              </div>
            ) : <p className="mt-8 text-xl">This computer is not on a network, so phones cannot reach it. Connect to Wi-Fi and reload this page.</p>}
            <div className={`mt-8 grid border-4 border-bark ${families.length > 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'}`} role="status">
              {families.map((f, i) => {
                const { hex, ink } = paint(f.color)
                return (
                  <div key={i} className={`min-w-0 ${families.length > 4 ? 'px-3 py-2' : 'px-5 py-4'}`} style={counts[i] ? { background: hex, color: ink } : undefined}>
                    <div className={`truncate font-extrabold ${families.length > 4 ? 'text-lg' : 'text-2xl'}`}>{f.name}</div>
                    <div className={`font-bold ${families.length > 4 ? 'text-sm' : 'text-lg'}`}>{counts[i] ? (counts[i] > 1 ? `${counts[i]} phones ready` : 'Ready') : 'Waiting for a phone'}</div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </dialog>
    </>
  )
}
