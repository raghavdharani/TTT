import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Board from './components/Board'
import GameStatus from './components/GameStatus'
import NewGameButton from './components/NewGameButton'
import GameSetup from './components/GameSetup'
import OnlineGameSetup from './components/OnlineGameSetup'
import { calculateWinner, checkDraw } from './utils/gameLogic'
import { getComputerMove } from './utils/ai'
import { ArrowLeft, Move, Sparkles } from 'lucide-react'

const TOKEN_LIMIT = 3

const countTokens = (squares, player) =>
  squares.reduce((count, square) => (square === player ? count + 1 : count), 0)

const getAdjacentIndices = (index) => {
  const row = Math.floor(index / 3)
  const col = index % 3
  const adjacent = []
  if (row > 0) adjacent.push((row - 1) * 3 + col)
  if (row < 2) adjacent.push((row + 1) * 3 + col)
  if (col > 0) adjacent.push(row * 3 + (col - 1))
  if (col < 2) adjacent.push(row * 3 + (col + 1))
  return adjacent
}

const canTokenMove = (squares, index) => {
  const adjacentIndices = getAdjacentIndices(index)
  return adjacentIndices.some((adjIndex) => squares[adjIndex] === null)
}

const isAdjacent = (sourceIndex, targetIndex) => {
  return getAdjacentIndices(sourceIndex).includes(targetIndex)
}

function App() {
  // Game setup state
  const [showSetup, setShowSetup] = useState(true)
  const [playMode, setPlayMode] = useState(null)
  const [difficulty, setDifficulty] = useState(null)
  const [gameMode, setGameMode] = useState(null)
  const [seriesStartingPlayer, setSeriesStartingPlayer] = useState(null)

  // Online State
  const [socket, setSocket] = useState(null)
  const [onlinePlayerSymbol, setOnlinePlayerSymbol] = useState(null)
  const [roomId, setRoomId] = useState(null)
  const [onlineNotice, setOnlineNotice] = useState(null)

  // Series state
  const [currentGame, setCurrentGame] = useState(1)
  const [xWins, setXWins] = useState(0)
  const [oWins, setOWins] = useState(0)
  const [seriesWinner, setSeriesWinner] = useState(null)

  // Game state
  const [squares, setSquares] = useState(Array(9).fill(null))
  const [xIsNext, setXIsNext] = useState(true)
  const [winner, setWinner] = useState(null)
  const [gameOver, setGameOver] = useState(false)
  const [tokenToMoveIndex, setTokenToMoveIndex] = useState(null)
  const [isComputerThinking, setIsComputerThinking] = useState(false)
  const [lastMove, setLastMove] = useState(null)
  const computerMoveTimerRef = useRef(null)
  const computerRelocationTimerRef = useRef(null)
  const isProcessingComputerMoveRef = useRef(false)
  const squaresRef = useRef(squares)

  useEffect(() => {
    squaresRef.current = squares
  }, [squares])

  useEffect(() => () => {
    if (computerMoveTimerRef.current) clearTimeout(computerMoveTimerRef.current)
    if (computerRelocationTimerRef.current) clearTimeout(computerRelocationTimerRef.current)
  }, [])

  const currentPlayer = xIsNext ? 'X' : 'O'
  const currentPlayerTokenCount = countTokens(squares, currentPlayer)
  const isRelocating = tokenToMoveIndex !== null
  const canPlaceNewToken = currentPlayerTokenCount < TOKEN_LIMIT

  const isComputerTurn = playMode === 'computer' && currentPlayer === 'O' && !gameOver
  // Online Game Listeners
  useEffect(() => {
    if (playMode !== 'online' || !socket) return

    const handleGameStateUpdated = ({ gameState }) => {
      const previous = squaresRef.current
      const from = previous.findIndex((value, index) => value && gameState.squares[index] === null)
      const to = gameState.squares.findIndex((value, index) => value && previous[index] === null)
      if (from >= 0 && to >= 0) setLastMove({ from, to, player: gameState.squares[to] })
      setSquares(gameState.squares)
      setXIsNext(gameState.xIsNext)
      setWinner(gameState.winner)
      setGameOver(gameState.gameOver)
      setTokenToMoveIndex(gameState.tokenToMoveIndex)
      setXWins(gameState.xWins)
      setOWins(gameState.oWins)
      setSeriesWinner(gameState.seriesWinner)
      setCurrentGame(gameState.currentGame)
    }

    const handleNewGameStarted = ({ gameState }) => {
      setSquares(gameState.squares)
      setXIsNext(gameState.xIsNext)
      setWinner(gameState.winner)
      setGameOver(gameState.gameOver)
      setTokenToMoveIndex(gameState.tokenToMoveIndex)
      // Keep wins/series info
    }

    const handleGameReset = ({ gameState }) => {
      setSquares(gameState.squares)
      setXIsNext(gameState.xIsNext)
      setWinner(gameState.winner)
      setGameOver(gameState.gameOver)
      setTokenToMoveIndex(gameState.tokenToMoveIndex)
    }

    const handlePlayerLeft = () => {
      setOnlineNotice('Your opponent left the room. Return to settings to start another match.')
    }

    const handleGameError = ({ message }) => setOnlineNotice(message || 'The online game could not complete that action.')
    const handleOnlineDisconnect = () => setOnlineNotice('Connection lost. Socket.IO will retry automatically.')

    socket.on('game-state-updated', handleGameStateUpdated)
    socket.on('new-game-started', handleNewGameStarted)
    socket.on('game-reset', handleGameReset)
    socket.on('player-left', handlePlayerLeft)
    socket.on('game-error', handleGameError)
    socket.on('error', handleGameError)
    socket.on('disconnect', handleOnlineDisconnect)

    return () => {
      socket.off('game-state-updated', handleGameStateUpdated)
      socket.off('new-game-started', handleNewGameStarted)
      socket.off('game-reset', handleGameReset)
      socket.off('player-left', handlePlayerLeft)
      socket.off('game-error', handleGameError)
      socket.off('error', handleGameError)
      socket.off('disconnect', handleOnlineDisconnect)
    }
  }, [playMode, socket])

  const checkSeriesWinner = (xWins, oWins, gameMode, totalGamesPlayed) => {
    if (gameMode === 1) return null
    const neededWins = Math.ceil(gameMode / 2)
    if (xWins >= neededWins) return 'X'
    if (oWins >= neededWins) return 'O'
    if (totalGamesPlayed >= gameMode) {
      if (xWins > oWins) return 'X'
      if (oWins > xWins) return 'O'
      return 'draw'
    }
    return null
  }

  const finalizeMove = (updatedSquares) => {
    setSquares(updatedSquares)
    const gameWinner = calculateWinner(updatedSquares)
    if (gameWinner) {
      setWinner(gameWinner)
      setGameOver(true)
      setTokenToMoveIndex(null)
      if (gameWinner === 'X') {
        const newXWins = xWins + 1
        setXWins(newXWins)
        const seriesWin = checkSeriesWinner(newXWins, oWins, gameMode, newXWins + oWins)
        if (seriesWin) setSeriesWinner(seriesWin)
      } else if (gameWinner === 'O') {
        const newOWins = oWins + 1
        setOWins(newOWins)
        const seriesWin = checkSeriesWinner(xWins, newOWins, gameMode, xWins + newOWins)
        if (seriesWin) setSeriesWinner(seriesWin)
      }
      return
    }
    if (checkDraw(updatedSquares)) {
      setWinner('draw')
      setGameOver(true)
      setTokenToMoveIndex(null)
      const seriesWin = checkSeriesWinner(xWins, oWins, gameMode, xWins + oWins + 1)
      if (seriesWin) setSeriesWinner(seriesWin)
      return
    }
    setXIsNext((prev) => !prev)
    setTokenToMoveIndex(null)
  }

  // Computer AI Logic
  useEffect(() => {
    if (!isComputerTurn) {
      setIsComputerThinking(false)
      isProcessingComputerMoveRef.current = false
      return
    }

    if (isProcessingComputerMoveRef.current || isRelocating || gameOver || !difficulty) return

    isProcessingComputerMoveRef.current = true
    setIsComputerThinking(true)

    computerMoveTimerRef.current = setTimeout(() => {
      try {
        const currentSquares = squaresRef.current
        const move = getComputerMove(currentSquares, 'O', difficulty)
        if (!move) {
          setIsComputerThinking(false)
          isProcessingComputerMoveRef.current = false
          return
        }

        if (move.type === 'place') {
          const newSquares = [...currentSquares]
          newSquares[move.to] = 'O'
          setIsComputerThinking(false)
          isProcessingComputerMoveRef.current = false
          finalizeMove(newSquares)
          return
        }

        setTokenToMoveIndex(move.from)
        computerRelocationTimerRef.current = setTimeout(() => {
          const finalSquares = [...currentSquares]
          finalSquares[move.from] = null
          finalSquares[move.to] = 'O'
          setLastMove({ from: move.from, to: move.to, player: 'O' })
          setIsComputerThinking(false)
          isProcessingComputerMoveRef.current = false
          finalizeMove(finalSquares)
          computerRelocationTimerRef.current = null
        }, 300)
      } catch (error) {
        console.error('Error in computer move:', error)
        setIsComputerThinking(false)
        isProcessingComputerMoveRef.current = false
      } finally {
        computerMoveTimerRef.current = null
      }
    }, 500)

    return () => {
      if (computerMoveTimerRef.current) {
        clearTimeout(computerMoveTimerRef.current)
        computerMoveTimerRef.current = null
      }
    }
  // finalizeMove intentionally uses the state captured when this turn begins.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isComputerTurn, isRelocating, gameOver, difficulty])

  const handleSquareClick = (index) => {
    if (gameOver || isComputerTurn) return

    // Online Check: Must be your turn
    if (playMode === 'online' && currentPlayer !== onlinePlayerSymbol) return

    const valueAtIndex = squares[index]
    const newSquares = [...squares]

    // Online Emission Helper
    const emitMove = (type, from, to) => {
      if (playMode === 'online' && socket) {
        socket.emit('make-move', { moveType: type, fromIndex: from, toIndex: to })
      }
    }

    if (isRelocating) {
      // Cancel Selection (Same Token Clicked)
      if (index === tokenToMoveIndex) {
        if (playMode === 'online') {
          emitMove('cancel-relocate', index, null) // Optimistic update handled by server response
        } else {
          setTokenToMoveIndex(null)
        }
        return
      }

      if (valueAtIndex !== null || !isAdjacent(tokenToMoveIndex, index)) return

      if (playMode === 'online') {
        emitMove('relocate', tokenToMoveIndex, index)
      } else {
        newSquares[tokenToMoveIndex] = null
        newSquares[index] = currentPlayer
        setLastMove({ from: tokenToMoveIndex, to: index, player: currentPlayer })
        finalizeMove(newSquares)
      }
      return
    }

    // Pick up token to relocate
    if (valueAtIndex === currentPlayer) {
      if (!canTokenMove(squares, index)) return

      if (playMode === 'online') {
        emitMove('pickup', index, null)
      } else {
        setTokenToMoveIndex(index)
      }
      return
    }

    // Place new token
    if (valueAtIndex !== null || !canPlaceNewToken) return

    if (playMode === 'online') {
      emitMove('place', null, index)
    } else {
      newSquares[index] = currentPlayer
      finalizeMove(newSquares)
    }
  }

  const handleGameStart = (newPlayMode, mode, startingPlayer, newDifficulty, newRoomId, newSocket, symbol, initialGameState) => {
    setPlayMode(newPlayMode)
    setDifficulty(newDifficulty)
    setGameMode(mode)
    setSeriesStartingPlayer(startingPlayer)
    setShowSetup(false)
    setCurrentGame(1)
    setXWins(0)
    setOWins(0)
    setSeriesWinner(null)

    // Online specific setup
    if (newPlayMode === 'online') {
      setRoomId(newRoomId)
      setSocket(newSocket)
      setOnlinePlayerSymbol(symbol)
      setOnlineNotice(null)
      if (initialGameState) {
        setSquares(initialGameState.squares)
        setXIsNext(initialGameState.xIsNext)
        setWinner(initialGameState.winner)
        setGameOver(initialGameState.gameOver)
        setTokenToMoveIndex(initialGameState.tokenToMoveIndex)
      }
    } else {
      startNewGame(startingPlayer)
    }
  }

  const startNewGame = (startingPlayer) => {
    setSquares(Array(9).fill(null))
    setXIsNext(startingPlayer === 'X')
    setWinner(null)
    setGameOver(false)
    setTokenToMoveIndex(null)
    setLastMove(null)
  }

  const handleNextGame = () => {
    if (seriesWinner) {
      setCurrentGame(1)
      setXWins(0)
      setOWins(0)
      setSeriesWinner(null)
      startNewGame(seriesStartingPlayer)
    } else if (gameMode === 1 && gameOver) {
      startNewGame(seriesStartingPlayer)
    } else {
      if (playMode === 'online') {
        socket.emit('start-new-game')
      } else {
        const nextGameNumber = currentGame + 1
        const shouldStartWithOriginal = nextGameNumber % 2 === 1
        const nextStartingPlayer = shouldStartWithOriginal
          ? seriesStartingPlayer
          : (seriesStartingPlayer === 'X' ? 'O' : 'X')
        setCurrentGame(nextGameNumber)
        startNewGame(nextStartingPlayer)
      }
    }
  }

  const handleReset = () => {
    if (playMode === 'online') {
      socket.emit('reset-game')
    } else {
      startNewGame(xIsNext ? 'X' : 'O')
    }
  }

  const handleBackToSetup = () => {
    if (playMode === 'online' && socket) {
      socket.emit('leave-room')
      socket.disconnect()
    }
    setShowSetup(true)
    setPlayMode(null)
    setDifficulty(null)
    setGameMode(null)
    setSeriesStartingPlayer(null)
    setCurrentGame(1)
    setXWins(0)
    setOWins(0)
    setSeriesWinner(null)
    setRoomId(null)
    setSocket(null)
    setOnlinePlayerSymbol(null)
    setOnlineNotice(null)
    setSquares(Array(9).fill(null))
    setWinner(null)
    setGameOver(false)
    setTokenToMoveIndex(null)
  }

  return (
    <div className="app-shell">
      <div className="shift-grid" aria-hidden="true" />

      <AnimatePresence mode="wait">
        {showSetup ? (
          <motion.div
            key="setup"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="screen-layer setup-layer"
          >
            {/* If playMode is online, show Online Setup, else show Main Setup */}
            {playMode === 'online' ? (
              <OnlineGameSetup onStart={handleGameStart} onCancel={() => setPlayMode(null)} />
            ) : (
              <GameSetup onStart={(...args) => {
                // Intercept 'online' selection to trigger OnlineGameSetup view next
                if (args[0] === 'online') {
                  setPlayMode('online')
                } else {
                  handleGameStart(...args)
                }
              }} />
            )}
          </motion.div>
        ) : (
          <motion.div
            key="game"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="screen-layer game-screen"
          >
            <header className="game-header">
              <button type="button" className="back-button" onClick={handleBackToSetup}><ArrowLeft size={18} /> <span>Settings</span></button>
              <div className="mini-brand"><span>Shift</span>TacToe</div>
              {playMode === 'online' && (
                <div className="room-pill">
                  <span>Room: {roomId}</span>
                  <span>You: {onlinePlayerSymbol}</span>
                </div>
              )}
            </header>

            <div className="game-layout">
              <div className="board-column">
                {onlineNotice && <div className="game-notice"><span>{onlineNotice}</span><button type="button" onClick={() => setOnlineNotice(null)}>Dismiss</button></div>}
                <GameStatus currentPlayer={currentPlayer} winner={winner} gameOver={gameOver} isRelocating={isRelocating} canPlaceNewToken={canPlaceNewToken} currentPlayerTokenCount={currentPlayerTokenCount} tokenLimit={TOKEN_LIMIT} gameMode={gameMode} currentGame={currentGame} xWins={xWins} oWins={oWins} seriesWinner={seriesWinner} isComputerTurn={isComputerTurn} isComputerThinking={isComputerThinking} />
                <Board squares={squares} onSquareClick={handleSquareClick} gameOver={gameOver} currentPlayer={currentPlayer} currentPlayerTokenCount={currentPlayerTokenCount} tokenToMoveIndex={tokenToMoveIndex} tokenLimit={TOKEN_LIMIT} canTokenMove={canTokenMove} isAdjacent={isAdjacent} isComputerTurn={isComputerTurn} lastMove={lastMove} />
                <NewGameButton onReset={handleReset} onNextGame={handleNextGame} gameOver={gameOver} seriesWinner={seriesWinner} gameMode={gameMode} />
              </div>
              <aside className="game-guide">
                <div className="guide-label"><Sparkles size={15} /> The shift</div>
                <h3>Three tokens change the game.</h3>
                <p>Once yours are on the board, select a token and move it one adjacent space. Diagonal shifts are never allowed.</p>
                <div className={`guide-step ${!canPlaceNewToken || isRelocating ? 'active' : ''}`}><Move size={18} /><span><b>{isRelocating ? 'Now choose a lit space' : 'Watch for the shift phase'}</b><small>The board marks every legal move.</small></span></div>
                <div className="motion-note">Motion: Focused · event-based</div>
              </aside>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
