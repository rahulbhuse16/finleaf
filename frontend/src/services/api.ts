import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? 'http://localhost:8080' : '')
const transport = axios.create({ baseURL, timeout: 12000 })
export const api = axios.create({
  baseURL: baseURL + '/api/v1', timeout: 12000, withCredentials: true,
  headers: { 'X-Finleaf': '1' },
})

export function message(error: unknown) {
  if (!axios.isAxiosError(error)) return 'Unable to complete your request.'
  const response = error.response
  if (!response) return 'Cannot reach the service. Check your connection and retry.'
  if (response.status === 409 && error.config?.url === '/auth/register') return 'This email is already registered. Try signing in.'
  if (response.status === 429) return 'Too many attempts. Please wait one minute.'
  return typeof response.data?.message === 'string' ? response.data.message : 'Request failed. Please try again.'
}

export async function checkHealth({ signal }: { signal: AbortSignal }) {
  if (!baseURL) throw new Error('Missing API origin')
  const { data } = await transport.get<{ status: string }>('/actuator/health', { signal })
  if (data.status !== 'UP') throw new Error('Service unavailable')
  return data.status
}
