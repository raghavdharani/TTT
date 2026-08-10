import Token from './ui/Token'

function GameStatus({ currentPlayer, winner, gameOver, isRelocating, canPlaceNewToken, currentPlayerTokenCount, tokenLimit, gameMode, currentGame, xWins, oWins, seriesWinner, isComputerTurn, isComputerThinking }) {
  let title = `Player ${currentPlayer}'s turn`
  let subtitle = `Place token ${currentPlayerTokenCount + 1} of ${tokenLimit}`
  let tone = currentPlayer === 'X' ? 'x' : 'o'

  if (seriesWinner) {
    title = seriesWinner === 'draw' ? 'Series tied' : `Player ${seriesWinner} wins the series`
    subtitle = `Final score · X ${xWins} — ${oWins} O`
    tone = 'win'
  } else if (gameOver) {
    title = winner === 'draw' ? 'Round tied' : `Player ${winner} wins`
    subtitle = gameMode > 1 ? 'Continue to the next round' : 'Ready for another match?'
    tone = winner === 'O' ? 'o' : winner === 'X' ? 'x' : 'neutral'
  } else if (isComputerTurn) {
    title = 'Computer is thinking'
    subtitle = isComputerThinking ? 'Reading the board…' : 'Choosing a move…'
    tone = 'o'
  } else if (isRelocating) {
    title = `Shift Player ${currentPlayer}'s token`
    subtitle = 'Choose a glowing adjacent space—or tap the token to cancel'
    tone = 'shift'
  } else if (!canPlaceNewToken) {
    title = `Player ${currentPlayer}, make a shift`
    subtitle = 'Select one of your movable tokens'
    tone = 'shift'
  }

  return (
    <section className={`status-panel tone-${tone}`} role="status" aria-live="polite" aria-atomic="true">
      <div className="status-token"><Token type={currentPlayer} size="sm" /></div>
      <div>
        {gameMode > 1 && <div className="series-kicker">Round {currentGame} of {gameMode} · X {xWins} — {oWins} O</div>}
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </section>
  )
}

export default GameStatus
