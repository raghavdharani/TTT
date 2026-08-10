import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Check, Clipboard, Link2, RefreshCw, Users } from 'lucide-react'
import { disconnectSocket, getSocket, getSocketUrl } from '../utils/socket'
import MysticalButton from './ui/MysticalButton'
import Token from './ui/Token'

function OnlineGameSetup({ onStart, onCancel }) {
  const [mode, setMode] = useState(null)
  const [roomId, setRoomId] = useState('')
  const [gameMode, setGameMode] = useState(1)
  const [startingPlayer, setStartingPlayer] = useState('X')
  const [connection, setConnection] = useState('connecting')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [playerSymbol, setPlayerSymbol] = useState(null)
  const [copied, setCopied] = useState(false)
  const socketRef = useRef(null)
  const roomRef = useRef('')
  const symbolRef = useRef(null)
  const startedRef = useRef(false)

  useEffect(() => {
    const socket = getSocket()
    socketRef.current = socket
    const connected = () => { setConnection('connected'); setError(null) }
    const disconnected = () => { setConnection('offline'); setBusy(false) }
    const failed = () => { setConnection('offline'); setBusy(false); setError('Online play is temporarily unavailable.') }
    const roomCreated = ({ roomId: id, playerSymbol: symbol }) => {
      roomRef.current = id; symbolRef.current = symbol
      setRoomId(id); setPlayerSymbol(symbol); setWaiting(true); setBusy(false); setError(null)
    }
    const gameError = ({ message }) => { setError(message || 'Something went wrong. Please try again.'); setBusy(false) }
    const playerJoined = () => socket.emit('player-ready')
    const gameStart = ({ roomId: id, gameState, players, gameMode: length, startingPlayer: starter }) => {
      if (startedRef.current) return
      const symbol = players?.find((player) => player.id === socket.id)?.symbol || symbolRef.current
      const finalRoom = id || roomRef.current
      if (!finalRoom || !symbol) return gameError({ message: 'Could not identify your player. Rejoin the room.' })
      startedRef.current = true
      onStart('online', length || 1, starter || 'X', null, finalRoom, socket, symbol, gameState)
    }
    socket.on('connect', connected)
    socket.on('disconnect', disconnected)
    socket.on('connect_error', failed)
    socket.on('room-created', roomCreated)
    socket.on('game-error', gameError)
    socket.on('error', gameError)
    socket.on('player-joined', playerJoined)
    socket.on('game-start', gameStart)
    if (socket.connected) connected()
    return () => {
      socket.off('connect', connected); socket.off('disconnect', disconnected); socket.off('connect_error', failed)
      socket.off('room-created', roomCreated); socket.off('game-error', gameError); socket.off('error', gameError)
      socket.off('player-joined', playerJoined); socket.off('game-start', gameStart)
    }
  }, [onStart])

  const leave = () => {
    socketRef.current?.emit('leave-room')
    disconnectSocket()
    onCancel()
  }
  const retry = () => {
    setConnection('connecting'); setError(null)
    socketRef.current?.connect()
  }
  const createRoom = () => {
    if (connection !== 'connected') return retry()
    setBusy(true); setError(null)
    socketRef.current.emit('create-room', { gameMode, startingPlayer })
  }
  const joinRoom = () => {
    const code = roomId.trim().toUpperCase()
    if (code.length !== 6) return setError('Enter the six-character room code.')
    if (connection !== 'connected') return retry()
    setBusy(true); setError(null); roomRef.current = code
    socketRef.current.emit('join-room', { roomId: code })
  }
  const copyInvite = async () => {
    const invite = `${window.location.origin}${window.location.pathname}?room=${roomId}`
    try {
      if (navigator.share) await navigator.share({ title: 'Join my ShiftTacToe game', text: `Room ${roomId}`, url: invite })
      else await navigator.clipboard.writeText(`Join my ShiftTacToe game. Room code: ${roomId}\n${invite}`)
      setCopied(true); setTimeout(() => setCopied(false), 1800)
    } catch (shareError) {
      if (shareError.name !== 'AbortError') setError('Could not copy the invite. Share the room code instead.')
    }
  }

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('room')?.toUpperCase()
    if (code && /^[A-Z0-9]{6}$/.test(code)) { setMode('join'); setRoomId(code) }
  }, [])

  if (waiting) return (
    <main className="online-panel waiting-panel">
      <div className="waiting-orbit"><Users size={25} /></div>
      <p className="eyebrow">Invitation ready</p>
      <h1>Waiting for your opponent</h1>
      <p className="online-muted">Keep this window open. The match starts automatically when they join.</p>
      <div className="room-code"><small>Room code</small><strong>{roomId}</strong></div>
      <button type="button" className="copy-invite" onClick={copyInvite}>{copied ? <Check size={17} /> : <Clipboard size={17} />}{copied ? 'Invite copied' : 'Copy or share invitation'}</button>
      <div className="your-token">You play <Token type={playerSymbol} size="sm" /></div>
      <button type="button" className="online-back" onClick={leave}>Cancel room</button>
    </main>
  )

  return (
    <main className="online-panel">
      <button type="button" className="online-back top" onClick={leave}><ArrowLeft size={16} /> Back</button>
      <p className="eyebrow"><Link2 size={14} /> Live match</p>
      <h1>Play online</h1>
      <p className="online-muted">Create a private room or enter a friend’s code.</p>
      <div className={`connection-banner ${connection}`}>
        <span />
        {connection === 'connected' ? 'Ready for online play' : connection === 'connecting' ? 'Connecting…' : 'Online play is unavailable'}
        {connection === 'offline' && <button type="button" onClick={retry}><RefreshCw size={13} /> Try again</button>}
      </div>

      {!mode && <div className="online-actions">
        <button type="button" onClick={() => setMode('create')}><Users size={22} /><b>Create a room</b><small>Invite someone you know</small></button>
        <button type="button" onClick={() => setMode('join')}><Link2 size={22} /><b>Join a room</b><small>Use a six-character code</small></button>
      </div>}

      <AnimatePresence mode="wait">
        {mode === 'create' && <motion.div key="create" className="online-form" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}>
          <label>Match length</label>
          <div className="segmented-control">{[1,3,5].map((value) => <button type="button" key={value} className={gameMode === value ? 'active' : ''} onClick={() => setGameMode(value)}>{value === 1 ? 'Quick' : `Best of ${value}`}</button>)}</div>
          <label>First move</label>
          <div className="segmented-control two-up"><button type="button" className={startingPlayer === 'X' ? 'active' : ''} onClick={() => setStartingPlayer('X')}>You · X</button><button type="button" className={startingPlayer === 'O' ? 'active' : ''} onClick={() => setStartingPlayer('O')}>Guest · O</button></div>
          <MysticalButton variant="primary" disabled={busy || connection !== 'connected'} onClick={createRoom} className="online-primary">{busy ? 'Creating…' : 'Create private room'}</MysticalButton>
        </motion.div>}
        {mode === 'join' && <motion.div key="join" className="online-form" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}>
          <label htmlFor="room-code">Room code</label>
          <input id="room-code" value={roomId} onChange={(event) => setRoomId(event.target.value.replace(/[^a-z0-9]/gi, '').slice(0, 6).toUpperCase())} placeholder="ABC123" autoComplete="off" />
          <MysticalButton variant="primary" disabled={busy || connection !== 'connected' || roomId.length !== 6} onClick={joinRoom} className="online-primary">{busy ? 'Joining…' : 'Join match'}</MysticalButton>
        </motion.div>}
      </AnimatePresence>
      {error && <div className="online-error">{error}</div>}
      {mode && <button type="button" className="online-back" onClick={() => { setMode(null); setError(null) }}>Choose another option</button>}
      {!import.meta.env.VITE_SOCKET_URL && <details className="dev-server"><summary>Local server details</summary><code>{getSocketUrl()}</code></details>}
    </main>
  )
}

export default OnlineGameSetup
