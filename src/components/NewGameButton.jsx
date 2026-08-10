import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import MysticalButton from './ui/MysticalButton'

function NewGameButton({ onReset, onNextGame, gameOver, seriesWinner, gameMode }) {
  const [confirmReset, setConfirmReset] = useState(false)

  if (gameOver) {
    const text = seriesWinner ? 'Start new series' : gameMode > 1 ? 'Next round' : 'Play again'
    return <MysticalButton variant="primary" onClick={onNextGame} className="play-again-button">{text}</MysticalButton>
  }

  return (
    <div className="reset-control">
      {confirmReset ? (
        <div className="reset-confirm">
          <span>Restart this round?</span>
          <button type="button" onClick={() => { onReset(); setConfirmReset(false) }}>Restart</button>
          <button type="button" onClick={() => setConfirmReset(false)}>Keep playing</button>
        </div>
      ) : (
        <button type="button" className="quiet-action" onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Reset round</button>
      )}
    </div>
  )
}

export default NewGameButton
