import { useQueryClient } from '@tanstack/react-query'
import { useLedger } from '../transactions/ledger'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useUser } from '../../app/providers/AuthProvider'
import { api, message } from '../../services/api'
import { displayName, newPassword } from '../auth/validation'
import { forget, update, type Profile } from '../auth/session'
import Feedback from '../notifications/Feedback'
import PasswordField from '../../components/ui/PasswordField'

const edit = z.object({
  name: displayName, currency: z.string().length(3), timezone: z.string().min(1),
  monthlyTarget: z.string().regex(/^\d{1,17}(\.\d{1,2})?$/, 'Enter a positive amount or zero with up to two decimal places.'),
  spendingLimit: z.string().regex(/^\d{1,17}(\.\d{1,2})?$/, 'Enter a positive amount or zero with up to two decimal places.'),
  reminders: z.boolean(), notifications: z.boolean(),
})
const password = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword,
}).refine(v => v.currentPassword !== v.newPassword, { path: ['newPassword'], message: 'Choose a different password.' })

function PasswordForm() {
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(password) })
  return <form className="tile fields" onSubmit={handleSubmit(async values => {
    try {
      await api.patch('/users/me/password', values)
      reset()
      forget()
      toast.success('Password changed. Sign in again on each device.')
    } catch (error) { toast.error(message(error)) }
  })}>
    <div><h2>Change password</h2><p>Changing your password signs you out on every device.</p></div>
    <PasswordField label="Current password" field={register('currentPassword')} error={errors.currentPassword?.message} />
    <PasswordField label="New password" field={register('newPassword')} error={errors.newPassword?.message} fresh />
    <button className="primary" disabled={isSubmitting}>Change password</button>
  </form>
}

export default function Settings() {
  const person = useUser()!
  const client = useQueryClient()
  const profile = useLedger<Profile>('/users/me')
  const locked = !!profile.data?.currencyLocked
  const { register, handleSubmit, reset, formState: { errors, isSubmitting, isDirty } } =
    useForm({ resolver: zodResolver(edit), defaultValues: edit.parse(person) })
  return <div className="grid xl:grid-cols-2 gap-6 items-start">
    <form className="tile fields" onSubmit={handleSubmit(async values => {
      try {
        const { data } = await api.patch<Profile>('/users/me', values)
        update(data)
        void client.invalidateQueries({ queryKey: ['habits', person.id] })
        void client.invalidateQueries({ queryKey: ['ledger', person.id] })
        reset(edit.parse(data))
        toast.success('Profile saved')
      } catch (error) { toast.error(message(error)) }
    })}>
      <div><h2>Personal profile</h2><p className="break-all">{person.email}</p></div>
      <label>Full name<input {...register('name')} autoComplete="name" />
        <span className="invalid">{errors.name?.message}</span></label>
      <label>Time zone<select {...register('timezone')}>
        {[...new Set([person.timezone, 'Asia/Kolkata', 'UTC', ...Intl.supportedValuesOf('timeZone')])].map(zone =>
          <option key={zone}>{zone}</option>)}</select></label>
      <div className="grid sm:grid-cols-[1fr_2fr] gap-4">
        <label>Currency<select {...register('currency')}>
          {[...new Set([person.currency, ...Intl.supportedValuesOf('currency')])].map(code =>
            <option key={code} disabled={locked && code !== person.currency}>{code}</option>)}</select></label>
        <label>Monthly savings target<input inputMode="decimal" {...register('monthlyTarget')} />
          <span className="invalid">{errors.monthlyTarget?.message}</span></label>
      </div>
      {locked && <p>Currency is fixed because your financial records use {person.currency}.</p>}
      <label>Monthly spending alert ({person.currency})<input inputMode="decimal" {...register('spendingLimit')}/>
        <span className="invalid">{errors.spendingLimit?.message}</span></label>
      <p>Enter a limit or use zero for alerts above 125% of spending in the previous month. Automatic alerts require a positive previous total.</p>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">Preferences</legend>
        <label><input type="checkbox" {...register('reminders')} /> Habit and goal deadline reminders</label>
        <label><input type="checkbox" {...register('notifications')} /> In-app notifications</label>
        <p>Both options are required for reminders. Turning off notifications stops new messages and keeps your history.</p>
      </fieldset>
      <button className="primary" disabled={isSubmitting || !isDirty}>Save changes</button>
    </form>
    <PasswordForm /><Feedback />
  </div>
}






