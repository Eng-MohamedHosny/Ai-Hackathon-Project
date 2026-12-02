import { useEffect, useRef } from 'react'
import { authApi } from './api'
import './Auth.css'

const LOGIN_ERROR =
  'تعذر إكمال تسجيل الدخول عبر جوجل، يرجى المحاولة مرة أخرى.'
const INVALID_LINK_ERROR =
  'رابط تسجيل الدخول غير صالح أو منتهي الصلاحية، يرجى المحاولة مرة أخرى.'

export default function AuthCallback({ onLogin, onError, navigate, theme }) {
  const processedRef = useRef(false)

  useEffect(() => {
    if (processedRef.current) return
    processedRef.current = true

    const params = new URLSearchParams(window.location.search)
    const token = params.get('token')
    const oauthError = params.get('error')

    if (oauthError) {
      onError(LOGIN_ERROR)
      navigate('/', { replace: true })
      return
    }

    if (!token) {
      onError(INVALID_LINK_ERROR)
      navigate('/', { replace: true })
      return
    }

    localStorage.setItem('sehatek_token', token)

    const completeLogin = async () => {
      try {
        let profile = null
        try {
          const { data } = await authApi.me()
          profile = data?.user || data
        } catch (err) {
          if (err.response?.status === 401) {
            throw err
          }
        }

        onLogin({
          id: profile?.id ?? 'google-user',
          name: profile?.name || 'مستخدم صحتك',
          email: profile?.email || '',
        })
        navigate('/', { replace: true })
      } catch {
        localStorage.removeItem('sehatek_token')
        onError(INVALID_LINK_ERROR)
        navigate('/', { replace: true })
      }
    }

    completeLogin()
  }, [onLogin, onError, navigate])

  return (
    <div className={`auth-page auth-callback-page ${theme}`}>
      <div className="auth-ambient-glow auth-glow-1" aria-hidden="true" />
      <div className="auth-ambient-glow auth-glow-2" aria-hidden="true" />

      <main className="auth-callback-card">
        <img src="/logo.png" alt="صحتك" className="auth-callback-logo" />
        <div className="auth-callback-spinner" role="status" aria-label="جاري تسجيل الدخول" />
        <h2>جاري تسجيل الدخول...</h2>
        <p>يتم الآن إتمام تسجيل الدخول عبر حساب جوجل الخاص بك</p>
      </main>
    </div>
  )
}
