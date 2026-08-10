import { motion } from 'framer-motion'
import clsx from 'clsx'

export function Token({ type, size = 'md', className, selected = false, moveFrom = null }) {
  const isX = type === 'X'
  const sizes = { sm: 'w-6 h-6', md: 'w-12 h-12 sm:w-14 sm:h-14', lg: 'w-16 h-16' }
  const offset = moveFrom ? {
    x: ((moveFrom.from % 3) - (moveFrom.to % 3)) * 112,
    y: (Math.floor(moveFrom.from / 3) - Math.floor(moveFrom.to / 3)) * 112,
  } : { x: 0, y: 0 }

  return (
    <motion.div
      initial={{ scale: moveFrom ? 1 : 0.72, opacity: 0, ...offset }}
      animate={{ scale: selected ? [1, 1.06, 1] : 1, opacity: 1, x: 0, y: 0 }}
      transition={selected ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' } : { type: 'spring', stiffness: 250, damping: 22 }}
      className={clsx('game-token', isX ? 'token-x' : 'token-o', sizes[size], className)}
      aria-hidden="true"
    >
      {isX ? (
        <svg viewBox="0 0 48 48"><path d="M12 12L36 36M36 12L12 36" /></svg>
      ) : (
        <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" /></svg>
      )}
    </motion.div>
  )
}

export default Token
