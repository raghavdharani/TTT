/* eslint-env jest */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import GameSetup from './GameSetup'

describe('GameSetup', () => {
  test('shows clear play modes and requires only a mode', async () => {
    const user = userEvent.setup()
    render(<GameSetup onStart={() => {}} />)
    expect(screen.queryByRole('button', { name: /pass & play/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /computer/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /online/i })).toBeInTheDocument()
    const start = screen.getByRole('button', { name: /start match/i })
    expect(start).toBeDisabled()
    await user.click(screen.getByRole('button', { name: /computer/i }))
    expect(start).toBeEnabled()
  })

  test('uses quick-match defaults', async () => {
    const user = userEvent.setup()
    const onStart = jest.fn()
    render(<GameSetup onStart={onStart} />)
    await user.click(screen.getByRole('button', { name: /computer/i }))
    await user.click(screen.getByRole('button', { name: /start match/i }))
    expect(onStart).toHaveBeenCalledWith('computer', 1, 'X', 'hard')
  })

  test('supports advanced match and difficulty choices', async () => {
    const user = userEvent.setup()
    const onStart = jest.fn()
    render(<GameSetup onStart={onStart} />)
    await user.click(screen.getByRole('button', { name: /computer/i }))
    await user.click(screen.getByRole('button', { name: /match options/i }))
    await user.click(screen.getByRole('button', { name: /insane/i }))
    await user.click(screen.getByRole('button', { name: /best of 3/i }))
    await user.click(screen.getByRole('button', { name: /computer · o/i }))
    await user.click(screen.getByRole('button', { name: /start match/i }))
    expect(onStart).toHaveBeenCalledWith('computer', 3, 'O', 'insane')
  })

  test('explains orthogonal shifting in plain language', async () => {
    const user = userEvent.setup()
    render(<GameSetup onStart={() => {}} />)
    await user.click(screen.getByRole('button', { name: /how shifting works/i }))
    expect(screen.getByText(/up, down, left or right/i)).toBeInTheDocument()
  })
})
