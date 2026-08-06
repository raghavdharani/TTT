/* eslint-env jest */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

describe('VS Computer mode', () => {
  test('computer responds after the human places a token', async () => {
    window.scrollTo = jest.fn()
    const user = userEvent.setup()
    const { container } = render(<App />)

    await user.click(screen.getByRole('button', { name: /computer/i }))
    await user.click(screen.getByRole('button', { name: /easy/i }))
    await user.click(screen.getByRole('button', { name: /^1 game$/i }))

    const firstMoveSection = screen.getByText(/first move/i).parentElement
    await user.click(firstMoveSection.querySelectorAll('button')[0])
    await user.click(screen.getByRole('button', { name: /start game/i }))

    const emptySquares = await screen.findAllByRole('button', { name: /empty square/i }, { timeout: 2000 })
    await user.click(emptySquares[0])

    await waitFor(() => {
      expect(container.querySelectorAll('[aria-label^="O square"]').length).toBe(1)
    }, {
      timeout: 1500,
    })

    expect(screen.getByText(/player x/i)).toBeInTheDocument()

    const nextEmptySquare = screen.getAllByRole('button', { name: /empty square/i })[0]
    await user.click(nextEmptySquare)

    await waitFor(() => {
      expect(container.querySelectorAll('[aria-label^="O square"]').length).toBe(2)
    }, {
      timeout: 1500,
    })
  })
})
