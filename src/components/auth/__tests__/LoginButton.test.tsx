import { render, screen } from '@testing-library/react'
import { LoginButton } from '../LoginButton'
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    auth: {
      signInWithOAuth: vi.fn(),
    },
  }),
}))

vi.mock('next-intl', () => ({
  useLocale: () => 'en',
}))

describe('LoginButton', () => {
  it('renders provider name', () => {
    render(<LoginButton provider="google" label="Log in with Google" />)
    expect(screen.getByText('Log in with Google')).toBeInTheDocument()
  })

  it('renders correct icon for each provider', () => {
    const { rerender } = render(<LoginButton provider="google" label="Google" />)
    expect(screen.getByTestId('icon-google')).toBeInTheDocument()

    rerender(<LoginButton provider="github" label="GitHub" />)
    expect(screen.getByTestId('icon-github')).toBeInTheDocument()

    rerender(<LoginButton provider="kakao" label="Kakao" />)
    expect(screen.getByTestId('icon-kakao')).toBeInTheDocument()
  })
})
