'use client'

import type { LoginWithGoogleMutation } from '@codegen/schema'
import {
  GoogleLogin,
  GoogleOAuthProvider,
  type CredentialResponse,
} from '@react-oauth/google'
import { useRouter } from 'next/navigation'
import { useLayoutEffect, useRef, useState } from 'react'

import { LoadError } from '@/components/LoadError'
import { LoginWithGoogle } from '@/graphql/operations'
import { emailFromGoogleIdToken, isSlashieAdminEmail } from '@/lib/adminEmail'
import { apolloClient } from '@/lib/apollo'
import { useAuth } from '@/lib/auth'
import { googleClientId, isGoogleAuthConfigured } from '@/lib/env'
import { graphqlErrorMessage } from '@/lib/graphqlErrors'
import { ADMIN_HOME } from '@/lib/nav'

/** Apollo `loginWithMethod` error codes that need a readable next step. */
const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  OAUTH_LINK_REQUIRES_VERIFIED_EMAIL:
    'This Google account matches a Slashie account whose email is not verified yet. Sign in on slashie.app with your password and verify your email once, then use Google here.',
  OAUTH_ACCOUNT_CONFLICT:
    'This Slashie account belongs to another Google account. Sign in with that one.',
  INVALID_OAUTH_TOKEN: 'Google’s answer was not accepted. Try again.',
}

/** Google draws its button in pixels, and no narrower or wider than this. */
const BUTTON_WIDTH = { least: 200, most: 400 }

export function GoogleSignIn() {
  if (isGoogleAuthConfigured()) return <SignIn />
  return (
    <p className="banner banner-warn">
      Set <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> to enable Google sign-in.
    </p>
  )
}

function SignIn() {
  const router = useRouter()
  const { loginWithApolloToken } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // The button is a script of Google's. Each attempt loads it anew.
  const [attempt, setAttempt] = useState(0)
  const [script, setScript] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  )
  const failed = script === 'failed' || (attempt > 0 && script === 'loading')
  const { ref, width } = useButtonWidth()

  async function signIn(response: CredentialResponse) {
    const idToken = response.credential
    if (!idToken) return
    setError(null)

    const email = emailFromGoogleIdToken(idToken)
    if (!isSlashieAdminEmail(email)) {
      router.push('/forbidden')
      return
    }

    setBusy(true)
    try {
      const result = await apolloClient.mutate<LoginWithGoogleMutation>({
        mutation: LoginWithGoogle,
        variables: { token: idToken },
      })
      const token = result.data?.loginWithMethod?.token?.trim()
      if (!token) {
        throw new Error(
          'Google sign-in succeeded but no session token was returned.',
        )
      }
      await loginWithApolloToken(token)
      // It stays busy until the page is there.
      router.push(ADMIN_HOME)
    } catch (err) {
      if (err instanceof Error && err.message === 'NOT_ADMIN') {
        router.push('/forbidden')
        return
      }
      const message = graphqlErrorMessage(err)
      setError(LOGIN_ERROR_MESSAGES[message] ?? message)
      setBusy(false)
    }
  }

  return (
    <div className="oauth-wrap">
      {failed ? (
        <LoadError
          busy={script === 'loading'}
          onRetry={() => {
            setAttempt(attempt + 1)
            setScript('loading')
          }}
        >
          Google’s button could not be loaded. Check the connection, and whether
          something in the browser blocks it.
        </LoadError>
      ) : null}
      <div className="oauth-place" hidden={failed}>
        <div ref={ref} className="oauth-button" inert={busy}>
          <GoogleOAuthProvider
            key={attempt}
            clientId={googleClientId()}
            onScriptLoadSuccess={() => setScript('ready')}
            onScriptLoadError={() => setScript('failed')}
          >
            {width ? (
              <GoogleLogin
                onSuccess={(response) => void signIn(response)}
                onError={() =>
                  setError(
                    'Google sign-in failed. Allow pop-up windows for this page, then try again.',
                  )
                }
                useOneTap={false}
                text="signin_with"
                shape="pill"
                size="large"
                width={width}
              />
            ) : null}
          </GoogleOAuthProvider>
        </div>
        <p className="muted" role="status">
          {busy ? 'Signing you in…' : null}
        </p>
      </div>
      {error ? (
        <p className="banner banner-error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/** As wide as the words above the button. Null until that is known. */
function useButtonWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number | null>(null)

  useLayoutEffect(() => {
    if (!ref.current) return
    const watch = new ResizeObserver(([entry]) => {
      const room = Math.floor(entry.contentRect.width)
      // Hidden, it has no width of its own.
      if (!room) return
      const { least, most } = BUTTON_WIDTH
      setWidth(Math.min(Math.max(room, least), most))
    })
    watch.observe(ref.current)
    return () => watch.disconnect()
  }, [])

  return { ref, width }
}
