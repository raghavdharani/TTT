/* eslint-env jest */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

const squares = () => screen.getAllByRole('button', { name: /square/i })
const startPassAndPlay = async (user) => {
  await user.click(screen.getByRole('button', { name: /pass & play/i }))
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

  test('plays a pass-and-play match and reports a win', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startPassAndPlay(user)
    const board = squares()
    await user.click(board[0]); await user.click(board[3])
    await user.click(board[1]); await user.click(board[4])
    await user.click(board[2])
    expect(screen.getByRole('heading', { name: /player x wins/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /play again/i })).toBeInTheDocument()
  })

  test('teaches and completes an adjacent shift without teleporting the selection state', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startPassAndPlay(user)
    const board = squares()
    await user.click(board[0]); await user.click(board[3]); await user.click(board[2]); await user.click(board[4])
    await user.click(board[0])
    expect(board[0]).toHaveTextContent('X')
    expect(screen.getByText(/choose a glowing adjacent space/i)).toBeInTheDocument()
    expect(board[1]).toBeEnabled()
    await user.click(board[1])
    expect(board[0]).not.toHaveTextContent('X')
    expect(board[1]).toHaveTextContent('X')
  })

  test('asks before resetting a live round', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startPassAndPlay(user)
    await user.click(squares()[0])
    await user.click(screen.getByRole('button', { name: /reset round/i }))
    expect(screen.getByText(/restart this round/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^restart$/i }))
    expect(squares().every((square) => !/[XO]/.test(square.textContent))).toBe(true)
  })

  test('play again keeps match settings while settings exits explicitly', async () => {
    const user = userEvent.setup()
    render(<App />)
    await startPassAndPlay(user)
    const board = squares()
    await user.click(board[0]); await user.click(board[3]); await user.click(board[1]); await user.click(board[4]); await user.click(board[2])
    await user.click(screen.getByRole('button', { name: /play again/i }))
    expect(screen.getByRole('grid')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /settings/i }))
    expect(await screen.findByText(/choose how to play/i)).toBeInTheDocument()
  })
})
