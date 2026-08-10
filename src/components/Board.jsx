import Square from './Square'

function Board({ squares, onSquareClick, gameOver, currentPlayer, currentPlayerTokenCount, tokenToMoveIndex, tokenLimit, canTokenMove, isAdjacent, isComputerTurn, lastMove }) {
  const isRelocating = tokenToMoveIndex !== null

  const getSquareState = (value, index) => {
    if (gameOver || isComputerTurn) return { disabled: true }
    if (isRelocating) {
      if (index === tokenToMoveIndex) return { disabled: false, isSelected: true }
      if (value === null && isAdjacent(tokenToMoveIndex, index)) return { disabled: false, isValidDestination: true }
      return { disabled: true }
    }
    if (value === null) return { disabled: currentPlayerTokenCount >= tokenLimit }
    if (value === currentPlayer) return { disabled: !canTokenMove(squares, index), isMovable: canTokenMove(squares, index) }
    return { disabled: true }
  }

  return (
    <div className="board-wrap">
      <div className="board-paths" aria-hidden="true" />
      <div className="game-board" role="grid" aria-label="ShiftTacToe game board">
        {squares.map((value, index) => {
          const state = getSquareState(value, index)
          return (
            <Square
              key={index}
              value={value}
              onClick={() => !state.disabled && onSquareClick(index)}
              index={index}
              isRelocating={isRelocating}
              moveFrom={lastMove?.to === index ? lastMove : null}
              {...state}
            />
          )
        })}
      </div>
    </div>
  )
}

export default Board
