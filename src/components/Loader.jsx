import { useEffect, useState } from 'react'

export default function Loader({ onComplete }) {
  const [done, setDone] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => {
      setDone(true)
      onComplete?.()
    }, 650)
    return () => clearTimeout(t)
  }, [onComplete])

  if (done) return null

  return (
    <div
      className="fixed inset-0 z-[9000] flex flex-col items-center justify-center bg-[#111214]"
      role="status"
      aria-label="Loading Skope"
    >
      <div className="font-editorial text-[48px] tracking-tight text-[#f8f8f6] mb-4">
        Skope
      </div>
      <div className="w-36 h-[2px] bg-white/10 overflow-hidden rounded-full">
        <div className="h-full w-full bg-[#d97706] origin-left animate-[fadeUp_0.55s_ease-out]" />
      </div>
    </div>
  )
}
