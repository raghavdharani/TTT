import { io } from 'socket.io-client'

const normalizeUrl = (value) => {
  const url = value?.trim()
  if (!url) return 'http://localhost:3001'
  if (/^https?:\/\//i.test(url)) return url.replace(/\/$/, '')
  if (/^wss?:\/\//i.test(url)) return url.replace(/^ws/i, 'http').replace(/\/$/, '')
  return `${url.includes('localhost') || /^\d+\.\d+\.\d+\.\d+/.test(url) ? 'http' : 'https'}://${url}`
}

export const getSocketUrl = () => normalizeUrl(
  window.__SOCKET_URL__ || import.meta.env.VITE_SOCKET_URL || localStorage.getItem('socket_server_url')
)

let socket = null

export const connectSocket = () => {
  const url = getSocketUrl()
  if (socket && socket.io?.uri !== url) disconnectSocket()
  if (!socket) {
    socket = io(url, {
      autoConnect: false,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 4000,
      reconnectionAttempts: 6,
      timeout: 10000,
    })
  }
  if (!socket.connected) socket.connect()
  return socket
}

export const disconnectSocket = () => {
  if (!socket) return
  socket.removeAllListeners()
  socket.disconnect()
  socket = null
}

export const getSocket = () => socket || connectSocket()
