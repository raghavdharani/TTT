/* eslint-env jest */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import NewGameButton from './NewGameButton'

describe('NewGameButton', () => {
  test('confirms a live-round reset', async () => {
    const user = userEvent.setup()
    const onReset = jest.fn()
    render(<NewGameButton onReset={onReset} gameOver={false} />)
    await user.click(screen.getByRole('button', { name: /reset round/i }))
    expect(onReset).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: /^restart$/i }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })

  test.each([
    [{ gameOver: true, gameMode: 1 }, /play again/i],
    [{ gameOver: true, gameMode: 3 }, /next round/i],
    [{ gameOver: true, gameMode: 3, seriesWinner: 'X' }, /start new series/i],
  ])('shows the correct completed-match action', (props, label) => {
    render(<NewGameButton {...props} onNextGame={() => {}} />)
    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
  })
})
