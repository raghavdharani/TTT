/* eslint-env jest */
import { render, screen } from '@testing-library/react'
import GameStatus from './GameStatus'

const base = { currentPlayer: 'X', winner: null, gameOver: false, isRelocating: false, canPlaceNewToken: true, currentPlayerTokenCount: 0, tokenLimit: 3, gameMode: 1, currentGame: 1, xWins: 0, oWins: 0 }

describe('GameStatus', () => {
  test('reports placement, shift, computer, and win states', () => {
    const { rerender } = render(<GameStatus {...base} />)
    expect(screen.getByText(/place token 1 of 3/i)).toBeInTheDocument()
    rerender(<GameStatus {...base} canPlaceNewToken={false} currentPlayerTokenCount={3} />)
    expect(screen.getByRole('heading', { name: /make a shift/i })).toBeInTheDocument()
    rerender(<GameStatus {...base} isRelocating />)
    expect(screen.getByText(/glowing adjacent space/i)).toBeInTheDocument()
    rerender(<GameStatus {...base} currentPlayer="O" isComputerTurn isComputerThinking />)
    expect(screen.getByRole('heading', { name: /computer is thinking/i })).toBeInTheDocument()
    rerender(<GameStatus {...base} winner="X" gameOver />)
    expect(screen.getByRole('heading', { name: /player x wins/i })).toBeInTheDocument()
  })

  test('shows concise series score', () => {
    render(<GameStatus {...base} gameMode={3} currentGame={2} xWins={1} oWins={0} />)
    expect(screen.getByText(/round 2 of 3 · x 1 — 0 o/i)).toBeInTheDocument()
  })

  test('retains a live status region', () => {
    render(<GameStatus {...base} />)
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite')
  })
})
