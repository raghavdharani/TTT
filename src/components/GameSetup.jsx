import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Bot, ChevronDown, Globe2, Info, Users } from 'lucide-react'
import MysticalButton from './ui/MysticalButton'

const modes = [
  { id: '2player', label: 'Pass & Play', detail: 'Share this screen', icon: Users },
  { id: 'computer', label: 'Computer', detail: 'Play the AI', icon: Bot },
  { id: 'online', label: 'Online', detail: 'Invite a friend', icon: Globe2 },
]

function GameSetup({ onStart }) {
  const [playMode, setPlayMode] = useState(null)
  const [difficulty, setDifficulty] = useState('hard')
  const [gameMode, setGameMode] = useState(1)
  const [startingPlayer, setStartingPlayer] = useState('X')
  const [showOptions, setShowOptions] = useState(false)
  const [showHelp, setShowHelp] = useState(false)

  const handleStart = () => {
    if (!playMode) return
    if (playMode === 'online') return onStart('online')
    onStart(playMode, gameMode, startingPlayer, playMode === 'computer' ? difficulty : null)
  }

  return (
    <main className="setup-shell">
      <header className="brand-lockup">
        <div className="brand-mark" aria-hidden="true"><span /><span /><span /></div>
        <h1>Shift<span>TacToe</span></h1>
        <p>Place three. Then shift the board.</p>
      </header>

      <section className="setup-panel">
        <div className="section-heading">
          <span>Choose how to play</span>
          <small>One choice gets you started</small>
        </div>

        <div className="mode-grid">
          {modes.map(({ id, label, detail, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`mode-card ${playMode === id ? 'is-selected' : ''}`}
              onClick={() => setPlayMode(id)}
              aria-pressed={playMode === id}
            >
              <Icon size={21} />
              <strong>{label}</strong>
              <small>{detail}</small>
            </button>
          ))}
        </div>

        <AnimatePresence>
          {playMode && playMode !== 'online' && (
            <motion.div
              className="quick-summary"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
            >
              <span>Quick match</span><i />
              <span>You start as X</span><i />
              <span>{playMode === 'computer' ? 'Hard AI' : 'Same device'}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {playMode && playMode !== 'online' && (
          <div className="advanced-options">
            <button type="button" className="options-toggle" onClick={() => setShowOptions((value) => !value)}>
              Match options <ChevronDown size={16} className={showOptions ? 'rotate-180' : ''} />
            </button>
            <AnimatePresence initial={false}>
              {showOptions && (
                <motion.div
                  className="options-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                >
                  {playMode === 'computer' && (
                    <fieldset>
                      <legend>Computer strength</legend>
                      <div className="segmented-control">
                        {['easy', 'hard', 'insane'].map((level) => (
                          <button key={level} type="button" className={difficulty === level ? 'active' : ''} onClick={() => setDifficulty(level)}>{level}</button>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <fieldset>
                    <legend>Match length</legend>
                    <div className="segmented-control">
                      {[1, 3, 5].map((value) => (
                        <button key={value} type="button" className={gameMode === value ? 'active' : ''} onClick={() => setGameMode(value)}>
                          {value === 1 ? 'Quick Match' : `Best of ${value}`}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>First move</legend>
                    <div className="segmented-control two-up">
                      <button type="button" className={startingPlayer === 'X' ? 'active' : ''} onClick={() => setStartingPlayer('X')}>You · X</button>
                      <button type="button" className={startingPlayer === 'O' ? 'active' : ''} onClick={() => setStartingPlayer('O')}>{playMode === 'computer' ? 'Computer' : 'Player O'} · O</button>
                    </div>
                  </fieldset>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <MysticalButton variant="primary" onClick={handleStart} disabled={!playMode} className="start-button">
          {playMode === 'online' ? 'Set up online game' : 'Start match'}
        </MysticalButton>

        <button type="button" className="how-to-toggle" onClick={() => setShowHelp((value) => !value)}>
          <Info size={16} /> How shifting works
        </button>
        <AnimatePresence>
          {showHelp && (
            <motion.div className="rules-strip" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <span><b>1</b> Place up to three tokens.</span>
              <span><b>2</b> Select one of yours.</span>
              <span><b>3</b> Shift one space—up, down, left or right.</span>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    </main>
  )
}

export default GameSetup
