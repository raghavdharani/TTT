import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { io } from 'socket.io-client'

const port = 41000 + (process.pid % 1000)
const url = `http://127.0.0.1:${port}`
let server
const clients = []

const once = (socket, event, timeout = 2500) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeout)
  socket.once(event, (payload) => { clearTimeout(timer); resolve(payload) })
})

const connect = async () => {
  const socket = io(url, { transports: ['websocket'], reconnection: false, timeout: 1500 })
  clients.push(socket)
  await once(socket, 'connect')
  return socket
}

before(async () => {
  server = spawn(process.execPath, ['server.js'], {
    cwd: new URL('.', import.meta.url),
    env: { ...process.env, PORT: String(port), CLIENT_URL: '*' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server did not start')), 3000)
    server.stdout.on('data', (chunk) => {
      if (chunk.toString().includes('Socket.IO server ready')) { clearTimeout(timer); resolve() }
    })
    server.once('exit', (code) => reject(new Error(`Server exited with ${code}`)))
  })
})

after(() => {
  clients.forEach((socket) => socket.disconnect())
  server?.kill('SIGTERM')
})

test('two players create, join, start, synchronize moves, continue a series, and leave', async () => {
  const host = await connect()
  const guest = await connect()

  const createdPromise = once(host, 'room-created')
  host.emit('create-room', { gameMode: 3, startingPlayer: 'X' })
  const created = await createdPromise
  assert.match(created.roomId, /^[A-Z0-9]{6}$/)
  assert.equal(created.playerSymbol, 'X')

  const hostStart = once(host, 'game-start')
  const guestStart = once(guest, 'game-start')
  guest.emit('join-room', { roomId: created.roomId.toLowerCase() })
  const [hostGame, guestGame] = await Promise.all([hostStart, guestStart])
  assert.equal(hostGame.roomId, created.roomId)
  assert.equal(guestGame.players.length, 2)

  const move = async (socket, moveType, fromIndex, toIndex) => {
    const hostUpdate = once(host, 'game-state-updated')
    const guestUpdate = once(guest, 'game-state-updated')
    socket.emit('make-move', { moveType, fromIndex, toIndex })
    const [hostState, guestState] = await Promise.all([hostUpdate, guestUpdate])
    assert.deepEqual(hostState.gameState, guestState.gameState)
    return hostState.gameState
  }

  await move(host, 'place', null, 0)
  await move(guest, 'place', null, 3)
  await move(host, 'place', null, 1)
  await move(guest, 'place', null, 4)
  const won = await move(host, 'place', null, 2)
  assert.equal(won.winner, 'X')
  assert.equal(won.xWins, 1)

  const nextRound = once(host, 'new-game-started')
  host.emit('start-new-game')
  const round = await nextRound
  assert.equal(round.gameState.currentGame, 2)
  assert.equal(round.gameState.xIsNext, false)
  assert.equal(round.gameState.xWins, 1)

  const playerLeft = once(host, 'player-left')
  guest.emit('leave-room')
  assert.equal((await playerLeft).remainingPlayers, 1)
})

test('invalid and missing rooms return player-facing errors', async () => {
  const player = await connect()
  const invalid = once(player, 'game-error')
  player.emit('join-room', { roomId: 'BAD' })
  assert.match((await invalid).message, /six-character/i)

  const missing = once(player, 'game-error')
  player.emit('join-room', { roomId: 'ABC123' })
  assert.match((await missing).message, /no longer exists/i)
})
