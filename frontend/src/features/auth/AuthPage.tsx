import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useUser } from '../../app/providers/AuthProvider'
import PasswordField from '../../components/ui/PasswordField'
import { message } from '../../services/api'
import { signIn } from './session'

import { newPassword, displayName } from './validation'

export default function AuthPage({ create = false }: { create?: boolean }) {
  const user = useUser()
  const [failure, setFailure] = useState('')
  const schema = z.object({
    name: create ? displayName : z.string().optional(),
    email: z.string().trim().email('Enter a valid email address.').max(254),
    password: create ? newPassword : z.string().min(1, 'Enter your password.'),
  })
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) })
  if (user) return <Navigate replace to="/dashboard" />
  return <div className="auth">
    <section className="intro">
      <div className="flex items-center gap-3"><img width="40" src="/leaf.svg" alt="" />Finleaf</div>
      <h2>Small habits.<br />Lasting growth.</h2>
      <p>One place for your everyday finances and long-term plans.</p>
    </section>
    <div className="auth-body">
      <form className="fields" noValidate onSubmit={handleSubmit(async values => {
        setFailure('')
        try { await signIn(create ? 'register' : 'login', values) }
        catch (error) { setFailure(message(error)) }
      })}>
        <div><Link to="/" className="mb-5 inline-flex items-center gap-2 text-sm"><img src="/leaf.svg" width="22" alt="" />Finleaf home</Link><h1>{create ? 'Create your account' : 'Welcome back'}</h1>
          <p>{create ? 'Set up your personal Finleaf workspace.' : 'Sign in to your Finleaf workspace.'}</p>
        </div>
        {create && <label>Full name<input {...register('name')} autoComplete="name" placeholder="Your name" />
          <span className="invalid">{errors.name?.message}</span></label>}
        <label>Email address<input type="email" {...register('email')} autoComplete="email" placeholder="you@example.com" />
          <span className="invalid">{errors.email?.message}</span></label>
        <PasswordField label="Password" field={register('password')} error={errors.password?.message} fresh={create} />
        {failure && <p className="invalid" role="alert">{failure}</p>}
        <button className="primary" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : create ? 'Create account' : 'Sign in'}<ArrowRight size={18} /></button>
        <p className="text-center">{create ? 'Already have an account? ' : 'New to Finleaf? '}
          <Link to={create ? '/login' : '/register'}>{create ? 'Sign in' : 'Create an account'}</Link></p>
      </form>
    </div>
  </div>
}
