import { useEffect, useRef, type ReactNode } from 'react'
import { message } from '../../services/api'
import { X } from 'lucide-react'

export default function Dialog({ title, close, children, error }: { error?: Error | null; title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const modal = ref.current!
    modal.showModal()
    return () => modal.close()
  }, [])
  return <dialog ref={ref} className="ledger-dialog" aria-labelledby="dialog-title"
    onCancel={event => { event.preventDefault(); close() }}>
    <div className="flex justify-between items-center gap-4 mb-5">
      <h2 id="dialog-title">{title}</h2>
      <button type="button" aria-label="Close" onClick={close}><X size={20} /></button>
    </div>
    {error && <p role="alert" className="invalid">{message(error)}</p>}
    {children}
  </dialog>
}
