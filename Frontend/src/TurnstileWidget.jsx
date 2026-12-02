import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import './TurnstileWidget.css'

const SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

let scriptPromise = null

const findExistingScript = () =>
  document.querySelector('script[data-turnstile-script="true"]') ||
  document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')

const loadTurnstileScript = () => {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Turnstile is not available outside the browser.'))
  }

  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }

  if (scriptPromise) {
    return scriptPromise
  }

  scriptPromise = new Promise((resolve, reject) => {
    let settled = false
    let timeoutId = null

    const finish = (settler, value) => {
      if (settled) return
      settled = true
      if (timeoutId) clearTimeout(timeoutId)
      settler(value)
    }

    const handleLoad = () => {
      if (window.turnstile) {
        finish(resolve, window.turnstile)
      } else {
        scriptPromise = null
        finish(reject, new Error('Turnstile script loaded without exposing window.turnstile.'))
      }
    }

    const removeFailedScript = () => {
      const failedScript = findExistingScript()
      if (failedScript) failedScript.remove()
    }

    const handleError = () => {
      scriptPromise = null
      removeFailedScript()
      finish(reject, new Error('Failed to load the Turnstile script.'))
    }

    timeoutId = setTimeout(() => {
      scriptPromise = null
      removeFailedScript()
      finish(reject, new Error('Timed out while loading the Turnstile script.'))
    }, 15000)

    const existing = findExistingScript()
    if (existing) {
      existing.addEventListener('load', handleLoad)
      existing.addEventListener('error', handleError)
      return
    }

    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.defer = true
    script.dataset.turnstileScript = 'true'
    script.addEventListener('load', handleLoad)
    script.addEventListener('error', handleError)
    document.head.appendChild(script)
  })

  return scriptPromise
}

const TurnstileWidget = forwardRef(function TurnstileWidget(
  { onVerify, onExpire, onError, theme = 'auto', className = '' },
  ref
) {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const callbacksRef = useRef({ onVerify, onExpire, onError })

  useEffect(() => {
    callbacksRef.current = { onVerify, onExpire, onError }
  }, [onVerify, onExpire, onError])

  useImperativeHandle(
    ref,
    () => ({
      reset() {
        const widgetId = widgetIdRef.current
        if (widgetId == null || !window.turnstile) return
        try {
          window.turnstile.reset(widgetId)
        } catch {
          // The widget may have already been removed; a fresh one will render.
        }
      },
    }),
    []
  )

  useEffect(() => {
    if (!siteKey) {
      console.error(
        '[TurnstileWidget] Missing VITE_TURNSTILE_SITE_KEY. The security check will not render.'
      )
      return undefined
    }

    let cancelled = false
    const container = containerRef.current
    if (!container) return undefined

    const renderWidget = async () => {
      try {
        const turnstile = await loadTurnstileScript()
        if (cancelled || !containerRef.current) return

        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: theme === 'dark' ? 'dark' : theme === 'light' ? 'light' : 'auto',
          language: 'ar',
          size: 'flexible',
          callback: (token) => callbacksRef.current.onVerify?.(token),
          'expired-callback': () => callbacksRef.current.onExpire?.(),
          'error-callback': () => callbacksRef.current.onError?.(),
        })
      } catch {
        if (!cancelled) callbacksRef.current.onError?.()
      }
    }

    renderWidget()

    return () => {
      cancelled = true
      const widgetId = widgetIdRef.current
      widgetIdRef.current = null
      if (widgetId != null && window.turnstile) {
        try {
          window.turnstile.remove(widgetId)
        } catch {
          // The widget may already be gone.
        }
      }
    }
  }, [siteKey, theme])

  if (!siteKey) return null

  return (
    <div
      ref={containerRef}
      className={`turnstile-widget${className ? ` ${className}` : ''}`}
      dir="ltr"
    />
  )
})

export default TurnstileWidget
