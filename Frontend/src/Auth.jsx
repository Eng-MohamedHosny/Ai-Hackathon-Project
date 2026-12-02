import { useEffect, useRef, useState } from 'react'
import { authApi, googleAuthUrl } from './api'
import TurnstileWidget from './TurnstileWidget'
import './Auth.css'

const TURNSTILE_VERIFICATION_ERROR = 'فشل التحقق الأمني، حاول مرة أخرى.'
const TURNSTILE_LOAD_ERROR =
  'تعذر تحميل التحقق الأمني، تأكد من اتصالك بالإنترنت وأعد المحاولة.'
const RATE_LIMIT_ERROR = 'محاولات كثيرة، يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.'

export default function Auth({ onLogin, theme, toggleTheme, initialError = '' }) {
  const [mode, setMode] = useState('login') // 'login' | 'signup' | 'forgot'
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    rememberMe: true,
  })
  const [errors, setErrors] = useState(() => (initialError ? { general: initialError } : {}))
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const turnstileRef = useRef(null)

  useEffect(() => {
    setTurnstileToken('')
  }, [theme])

  const resetTurnstile = () => {
    setTurnstileToken('')
    turnstileRef.current?.reset()
  }

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
  }

  const validate = () => {
    const newErrors = {}
    if (mode === 'signup') {
      if (!formData.name.trim()) {
        newErrors.name = 'يرجى إدخال الاسم الكامل'
      } else if (formData.name.trim().length < 3) {
        newErrors.name = 'يجب أن يكون الاسم 3 أحرف على الأقل'
      }
    }

    if (!formData.email.trim()) {
      newErrors.email = 'يرجى إدخال البريد الإلكتروني'
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      newErrors.email = 'يرجى إدخال بريد إلكتروني صالح'
    }

    if (mode !== 'forgot') {
      if (!formData.password) {
        newErrors.password = 'يرجى إدخال كلمة المرور'
      } else if (formData.password.length < 6) {
        newErrors.password = 'كلمة المرور يجب أن تكون 6 خانات على الأقل'
      }
    }

    if (mode === 'signup') {
      if (!formData.confirmPassword) {
        newErrors.confirmPassword = 'يرجى تأكيد كلمة المرور'
      } else if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = 'كلمتا المرور غير متطابقتين'
      }
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    if (!turnstileToken) return

    setIsLoading(true)
    setErrors({})
    setNotice('')
    try {
      if (mode === 'signup') {
        const { data } = await authApi.register({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
          password_confirmation: formData.confirmPassword,
          cf_turnstile_token: turnstileToken,
        })
        localStorage.setItem('sehatek_token', data.token)
        onLogin({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
        })
      } else if (mode === 'forgot') {
        const { data } = await authApi.forgotPassword({
          email: formData.email.trim(),
          cf_turnstile_token: turnstileToken,
        })
        setNotice(
          data?.message || 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.'
        )
        resetTurnstile()
      } else {
        const { data } = await authApi.login({
          email: formData.email.trim(),
          password: formData.password,
          cf_turnstile_token: turnstileToken,
        })
        localStorage.setItem('sehatek_token', data.token)
        onLogin({
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
        })
      }
    } catch (err) {
      const status = err.response?.status
      if (status === 422) {
        const apiErrors = err.response.data.errors || {}
        const mapped = {}
        Object.keys(apiErrors).forEach((key) => {
          mapped[key] = Array.isArray(apiErrors[key]) ? apiErrors[key][0] : apiErrors[key]
        })
        if (mapped.cf_turnstile_token) {
          delete mapped.cf_turnstile_token
          mapped.general = TURNSTILE_VERIFICATION_ERROR
        } else if (err.response.data.message && !Object.keys(mapped).length) {
          mapped.general = err.response.data.message
        }
        setErrors(mapped)
      } else if (status === 429) {
        setErrors({ general: RATE_LIMIT_ERROR })
      } else {
        setErrors({ general: err.response?.data?.message || 'حدث خطأ في الاتصال، حاول مرة أخرى' })
      }
      resetTurnstile()
    } finally {
      setIsLoading(false)
    }
  }

  const handleTurnstileError = () => {
    setTurnstileToken('')
    setErrors({ general: TURNSTILE_LOAD_ERROR })
  }

  const handleGoogleAuth = () => {
    setErrors({})
    window.location.href = googleAuthUrl
  }

  const switchMode = (newMode) => {
    if (newMode === mode) return
    resetTurnstile()
    setMode(newMode)
    setErrors({})
    setNotice('')
  }

  return (
    <div className={`auth-page ${theme}`}>
      {/* Background Decorative Ambient Blobs */}
      <div className="auth-ambient-glow auth-glow-1" aria-hidden="true" />
      <div className="auth-ambient-glow auth-glow-2" aria-hidden="true" />

      {/* Top Header Bar for Theme Toggle & Logo */}
      <header className="auth-header">
        <div className="auth-header-logo">
          <img src="/logo.png" alt="صحتك" className="auth-logo-img" />
          <span className="auth-logo-badge">الذكاء الاصطناعي الطبي</span>
        </div>

        <button
          className="auth-theme-toggle"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
          aria-label="تبديل المظهر"
        >
          {theme === 'dark' ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sun-icon">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="moon-icon">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>
      </header>

      {/* Main Authentication Split Container */}
      <main className="auth-container">
        {/* Left/Right Interactive Form Card */}
        <div className="auth-card">
          {/* Mode Switcher Tabs */}
          {mode !== 'forgot' && (
            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
                onClick={() => switchMode('login')}
                role="tab"
                aria-selected={mode === 'login'}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                className={`auth-tab ${mode === 'signup' ? 'active' : ''}`}
                onClick={() => switchMode('signup')}
                role="tab"
                aria-selected={mode === 'signup'}
              >
                إنشاء حساب جديد
              </button>
            </div>
          )}

          <div className="auth-card-header">
            <h2>
              {mode === 'login'
                ? 'مرحباً بعودتك إلى صحتك 👋'
                : mode === 'forgot'
                  ? 'استعادة كلمة المرور'
                  : 'ابدأ رحلتك الصحية معنا 🩺'}
            </h2>
            <p>
              {mode === 'login'
                ? 'سجّل دخولك للوصول إلى استشاراتك الطبية الذكية وسجل محادثاتك'
                : mode === 'forgot'
                  ? 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور'
                  : 'أنشئ حسابك المجاني واستمتع برعاية صحية استرشادية على مدار الساعة'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {notice && (
              <div className="form-group">
                <span className="success-message">{notice}</span>
              </div>
            )}

            {errors.general && (
              <div className="form-group">
                <span className="error-message" style={{ display: 'block', textAlign: 'center' }}>
                  {errors.general}
                </span>
              </div>
            )}

            {/* Full Name field (Only in Sign Up) */}
            {mode === 'signup' && (
              <div className="form-group">
                <label htmlFor="auth-name">الاسم الكامل</label>
                <div className={`input-field-wrapper ${errors.name ? 'error' : ''}`}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="field-icon">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  <input
                    id="auth-name"
                    type="text"
                    placeholder="مثال: أحمد كمال"
                    value={formData.name}
                    onChange={(e) => handleInputChange('name', e.target.value)}
                    autoComplete="name"
                  />
                </div>
                {errors.name && <span className="error-message">{errors.name}</span>}
              </div>
            )}

            {/* Email field */}
            <div className="form-group">
              <label htmlFor="auth-email">البريد الإلكتروني</label>
              <div className={`input-field-wrapper ${errors.email ? 'error' : ''}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="field-icon">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
                <input
                  id="auth-email"
                  type="email"
                  placeholder="name@example.com"
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  autoComplete="email"
                  dir="ltr"
                />
              </div>
              {errors.email && <span className="error-message">{errors.email}</span>}
            </div>

            {/* Password field (Login & Sign Up) */}
            {mode !== 'forgot' && (
            <div className="form-group">
              <label htmlFor="auth-password">كلمة المرور</label>
              <div className={`input-field-wrapper ${errors.password ? 'error' : ''}`}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="field-icon">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => handleInputChange('password', e.target.value)}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  dir="ltr"
                />
                <button
                  type="button"
                  className="eye-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {errors.password && <span className="error-message">{errors.password}</span>}
            </div>
            )}

            {/* Confirm Password field (Only in Sign Up) */}
            {mode === 'signup' && (
              <div className="form-group">
                <label htmlFor="auth-confirm-password">تأكيد كلمة المرور</label>
                <div className={`input-field-wrapper ${errors.confirmPassword ? 'error' : ''}`}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="field-icon">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  <input
                    id="auth-confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                    autoComplete="new-password"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    className="eye-toggle-btn"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    title={showConfirmPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showConfirmPassword ? (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
              </div>
            )}

            {/* Remember Me & Forgot Password (Login mode) */}
            {mode === 'login' && (
              <div className="form-extra-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={formData.rememberMe}
                    onChange={(e) => handleInputChange('rememberMe', e.target.checked)}
                  />
                  <span>تذكرني على هذا الجهاز</span>
                </label>
                <a
                  href="#forgot"
                  className="forgot-link"
                  onClick={(e) => {
                    e.preventDefault()
                    switchMode('forgot')
                  }}
                >
                  نسيت كلمة المرور؟
                </a>
              </div>
            )}

            {/* Cloudflare Turnstile verification */}
            <TurnstileWidget
              key={mode}
              ref={turnstileRef}
              theme={theme}
              onVerify={setTurnstileToken}
              onExpire={() => setTurnstileToken('')}
              onError={handleTurnstileError}
            />

            {/* Primary Submit Button */}
            <button
              type="submit"
              className="auth-submit-btn"
              disabled={isLoading || !turnstileToken}
            >
              {isLoading ? (
                <div className="auth-spinner"></div>
              ) : (
                <span>
                  {mode === 'login'
                    ? 'تسجيل الدخول'
                    : mode === 'forgot'
                      ? 'إرسال رابط إعادة التعيين'
                      : 'إنشاء الحساب والمتابعة'}
                </span>
              )}
            </button>

            {/* Divider + Google OAuth (not for password recovery) */}
            {mode !== 'forgot' && (
              <>
                <div className="auth-divider" role="separator" aria-label="أو">
                  <span>أو</span>
                </div>

                <button type="button" className="auth-google-btn" onClick={handleGoogleAuth}>
                  <svg className="google-logo" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                  </svg>
                  <span>{mode === 'login' ? 'الدخول بحساب جوجل' : 'التسجيل بحساب جوجل'}</span>
                </button>
              </>
            )}
          </form>

          {/* Footer Switcher Link */}
          <div className="auth-card-footer">
            {mode === 'login' ? (
              <p>
                ليس لديك حساب؟{' '}
                <button type="button" className="switch-link-btn" onClick={() => switchMode('signup')}>
                  إنشاء حساب جديد
                </button>
              </p>
            ) : mode === 'forgot' ? (
              <p>
                تذكرت كلمة المرور؟{' '}
                <button type="button" className="switch-link-btn" onClick={() => switchMode('login')}>
                  العودة لتسجيل الدخول
                </button>
              </p>
            ) : (
              <p>
                لديك حساب بالفعل؟{' '}
                <button type="button" className="switch-link-btn" onClick={() => switchMode('login')}>
                  تسجيل الدخول
                </button>
              </p>
            )}
          </div>
        </div>

        {/* Right Feature Showcase Banner (Desktop & Tablet) */}
        <div className="auth-showcase">
          <div className="showcase-content">
            <div className="showcase-badge">
              <img src="/ai-avatar.png" alt="AI" className="showcase-avatar-icon" />
              <span className="pulse-dot-green"></span>
              <span>الجيل الجديد من الرعاية الصحية الذكية</span>
            </div>

            <h1 className="showcase-title">
              استشر رفيقك الصحي <br />
              <span className="gradient-text">بكل ثقة وسرعة</span>
            </h1>

            <p className="showcase-desc">
              نظام محادثة طبي ذكي يحلل أعراضك بدقة ويقدم لك إرشادات استرشادية مبنية على أحدث المعايير الطبية الموثوقة.
            </p>

            <div className="showcase-features">
              <div className="feature-item">
                <div className="feature-icon">⚡</div>
                <div>
                  <h4>استجابة فورية 24/7</h4>
                  <p>إجابات دقيقة وتوجيهات صحية في ثوانٍ معدودة</p>
                </div>
              </div>

              <div className="feature-item">
                <div className="feature-icon">🔒</div>
                <div>
                  <h4>خصوصية وأمان تام</h4>
                  <p>تشفير كامل لبياناتك ومحادثاتك الصحية</p>
                </div>
              </div>

              <div className="feature-item">
                <div className="feature-icon">🧠</div>
                <div>
                  <h4>تحليل ذكي للأعراض</h4>
                  <p>فهم دقيق للشكاوى وتقديم خيارات الرعاية المناسبة</p>
                </div>
              </div>
            </div>

            {/* Testimonial Quote */}
            <div className="showcase-quote">
              <p>&quot;صحتك وفر لي راحة بال حقيقية عندما شعرت بأعراض مفاجئة، ووجهني للخطوة الصحيحة فوراً.&quot;</p>
              <span className="quote-author">— د. سارة محمود، استشارية طب أسرة</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
