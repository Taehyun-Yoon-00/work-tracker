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

  // Supabase 영문 오류를 그대로 보여 주지 않고, 사용자가 고칠 수 있는 말로 바꾼다
  const signUpErrorMessage = (raw: string) => {
    if (/at least \d+ characters/i.test(raw)) return '비밀번호는 6자 이상이어야 해요.'
    if (/already registered|already exists/i.test(raw)) return '이미 가입된 이메일이에요. 로그인해 주세요.'
    if (/invalid.*email|email.*invalid/i.test(raw)) return '이메일 주소 형식을 확인해 주세요.'
    if (/rate limit|too many/i.test(raw)) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
    return '가입하지 못했어요. 잠시 후 다시 시도해 주세요.'
  }

  const handleAuth = async () => {
    // 빈 값이나 형식이 틀린 이메일은 서버에 보내기 전에 막는다(예전에는 "비밀번호가 올바르지 않아요"로 잘못 알렸다)
    if (!email.trim() || !password) {
      setMessage('이메일과 비밀번호를 모두 입력해 주세요.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage('이메일 주소 형식을 확인해 주세요.')
      return
    }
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
        console.error('회원가입 실패', error)
        setMessage(signUpErrorMessage(error.message))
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
        // 이동할 때까지 버튼을 "처리 중"으로 둔다(바로 풀면 화면이 바뀌기 전에 다시 눌린다)
        router.push('/')
        return
      }
    }

    setLoading(false)
  }

  // 인증 메일 발송 완료 화면
  if (isVerificationSent) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gray-50 px-4 dark:bg-zinc-900">
        <div className="bg-white dark:bg-zinc-800 p-6 sm:p-8 rounded-xl shadow-xs ring-1 ring-gray-200 dark:ring-zinc-700 w-full max-w-md text-center">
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
      <div className="bg-white dark:bg-zinc-800 p-6 sm:p-8 rounded-xl shadow-xs ring-1 ring-gray-200 dark:ring-zinc-700 w-full max-w-md">
        {/* 어느 회사의 어떤 도구에 로그인하는지 먼저 보여 준다 */}
        <div className="mb-6 flex flex-col items-center gap-2">
          <img src="/logo/toray-logo.png" alt="TORAY" className="h-6 w-auto dark:brightness-0 dark:invert" />
          <p className="text-sm font-medium text-gray-600 dark:text-zinc-400">근무관리 시스템</p>
        </div>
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

        {!isSignUp && (
          <p className="mt-4 text-center text-xs text-gray-600 dark:text-zinc-400">
            비밀번호를 잊었다면 관리자에게 초기화를 요청해 주세요.
          </p>
        )}

        {/* 키보드로도 갈 수 있게 버튼으로 둔다(예전 <p onClick>은 Tab 순서에서 빠져 있었다) */}
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(!isSignUp)
              setMessage('')
              // 로그인용으로 친 비밀번호가 가입 비밀번호로 그대로 넘어가지 않게 비운다
              setPassword('')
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
