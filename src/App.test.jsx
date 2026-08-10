/* eslint-env jest */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

const squares = () => screen.getAllByRole('button', { name: /square/i })
const startComputerGame = async (user) => {
  await user.click(screen.getByRole('button', { name: /computer/i }))
  await user.click(screen.getByRole('button', { name: /start match/i }))
  await screen.findByRole('grid', { name: /shifttactoe game board/i })
}

describe('App experience', () => {
  test('starts with one required choice and sensible match defaults', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /shift tactoe/i })).toBeInTheDocument()
    expect(screen.getByText(/one choice gets you started/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /start match/i })).toBeDisabled()
  })

  test('asks before resetting a live round', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startComputerGame(user)
    await user.click(squares()[0])
    await user.click(screen.getByRole('button', { name: /reset round/i }))
    expect(screen.getByText(/restart this round/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^restart$/i }))
    expect(squares().every((square) => !/[XO]/.test(square.textContent))).toBe(true)
  })

  test('settings exits a computer match explicitly', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startComputerGame(user)
    await user.click(screen.getByRole('button', { name: /settings/i }))
    expect(await screen.findByText(/choose how to play/i)).toBeInTheDocument()
  })
})
