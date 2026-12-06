'use client'

import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'next/navigation'
import { MailCheck } from 'lucide-react'
import Button from '../components/ui/Button'
import { FIELD_CLASS, FIELD_LABEL_CLASS } from '../components/ui/field'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [isVerificationSent, setIsVerificationSent] = useState(false)

  const handleAuth = async () => {
    setLoading(true)
    setMessage('')

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
        },
      })
      if (error) {
        setMessage(error.message)
      } else {
        setIsVerificationSent(true)
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        if (error.message === 'Email not confirmed') {
          setMessage('이메일 인증이 필요해요. 받은 편지함을 확인해주세요.')
        } else {
          setMessage('이메일 또는 비밀번호가 올바르지 않아요.')
        }
      } else {
        router.push('/')
      }
    }

    setLoading(false)
  }

  // 인증 메일 발송 완료 화면
  if (isVerificationSent) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gray-50 px-4 dark:bg-zinc-900">
        <div className="bg-white dark:bg-zinc-800 p-8 rounded-xl shadow-md w-full max-w-md text-center">
          <div className="flex justify-center mb-4 text-brand-600 dark:text-brand-400">
            <MailCheck size={48} strokeWidth={1.5} />
          </div>
          <h2 className="text-xl font-semibold mb-2 dark:text-white">인증 메일을 보냈어요!</h2>
          <p className="text-gray-500 dark:text-zinc-400 text-sm mb-1">
            <span className="font-medium text-gray-700 dark:text-zinc-200">{email}</span>
          </p>
          <p className="text-gray-500 dark:text-zinc-400 text-sm mb-6">
            받은 편지함에서 인증 링크를 클릭하면 가입이 완료돼요.
          </p>
          <p className="text-xs text-gray-500 dark:text-zinc-400 mb-4">
            메일이 오지 않으면 스팸 폴더를 확인해주세요.
          </p>
          <button
            onClick={() => {
              setIsVerificationSent(false)
              setIsSignUp(false)
              setMessage('')
            }}
            className="text-sm text-brand-600 dark:text-brand-400 hover:underline"
          >
            로그인 화면으로 돌아가기
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-gray-50 px-4 dark:bg-zinc-900">
      <div className="bg-white dark:bg-zinc-800 p-8 rounded-xl shadow-md w-full max-w-md">
        <h1 className="text-2xl font-semibold tracking-tight text-center mb-6 dark:text-white">
          {isSignUp ? '회원가입' : '로그인'}
        </h1>

        {/* form으로 감싸야 어느 칸에서든 Enter로 제출되고, 비밀번호 관리자가 저장·자동완성을 제안한다 */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            handleAuth()
          }}
          noValidate
        >
          <label htmlFor="login-email" className={FIELD_LABEL_CLASS}>
            이메일
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? 'login-message' : undefined}
            className={`w-full mt-1.5 mb-4 ${FIELD_CLASS}`}
          />
          <label htmlFor="login-password" className={FIELD_LABEL_CLASS}>
            비밀번호
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? 'login-message' : undefined}
            className={`w-full mt-1.5 mb-4 ${FIELD_CLASS}`}
          />

          {message && (
            <p id="login-message" role="alert" className="text-sm text-center text-red-600 dark:text-red-400 mb-4">
              {message}
            </p>
          )}

          <Button type="submit" disabled={loading} fullWidth>
            {loading ? '처리 중...' : isSignUp ? '가입하기' : '로그인'}
          </Button>
        </form>

        {/* 키보드로도 갈 수 있게 버튼으로 둔다(예전 <p onClick>은 Tab 순서에서 빠져 있었다) */}
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setMessage('')
            }}
            className="inline-flex min-h-6 items-center rounded text-sm text-gray-600 hover:underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 dark:text-zinc-400"
          >
            {isSignUp ? '이미 계정이 있어요 → 로그인' : '계정이 없어요 → 회원가입'}
          </button>
        </div>
      </div>
    </div>
  )
}
