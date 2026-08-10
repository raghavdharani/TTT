import clsx from 'clsx'
import { motion } from 'framer-motion'
import Token from './ui/Token'

function Square({ value, onClick, disabled, index, isSelected, isValidDestination, isMovable, moveFrom }) {
  const row = Math.floor(index / 3) + 1
  const col = (index % 3) + 1

  return (
    <motion.button
      type="button"
      whileHover={disabled ? {} : { y: -2 }}
      whileTap={disabled ? {} : { scale: 0.97 }}
      className={clsx('board-square', {
        'is-filled': value,
        'is-selected': isSelected,
        'is-destination': isValidDestination,
        'is-movable': isMovable,
      })}
      disabled={disabled}
      onClick={onClick}
      aria-label={`${value || 'Empty'} square, row ${row}, column ${col}`}
      aria-disabled={disabled}
    >
      {isValidDestination && <motion.span className="destination-ripple" animate={{ scale: [0.8, 1.2], opacity: [0.8, 0] }} transition={{ duration: 1.4, repeat: Infinity }} />}
      {value && <Token type={value} selected={isSelected} moveFrom={moveFrom} />}
      <span className="sr-token">{value || ''}</span>
    </motion.button>
  )
}

export default Square
