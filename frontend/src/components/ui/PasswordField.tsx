import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { UseFormRegisterReturn } from 'react-hook-form'

type Props = { label: string; field: UseFormRegisterReturn; error?: string; fresh?: boolean }
export default function PasswordField({ label, field, error, fresh }: Props) {
  const [visible, toggle] = useState(false)
  const id = field.name
  return <div>
    <label htmlFor={id}>{label}</label>
    <div className="relative">
      <input id={id} type={visible ? 'text' : 'password'} {...field} autoComplete={fresh ? 'new-password' : 'current-password'}
        aria-invalid={!!error} aria-describedby={id + '-help'} placeholder={fresh ? 'At least 12 characters' : 'Enter your password'} />
      <button type="button" className="eye" aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onClick={() => toggle(!visible)}>{visible ? <EyeOff size={19} /> : <Eye size={19} />}</button>
    </div>
    <span id={id + '-help'} className="invalid">{error}</span>
  </div>
}
