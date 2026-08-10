import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { validateAndApplyMove } from './gameRules.js';

const app = express();
const httpServer = createServer(app);

// Allow CORS from any origin for development (restrict in production)
// In production, set CLIENT_URL to your Vercel frontend URL
const allowedOrigins = process.env.CLIENT_URL 
  ? process.env.CLIENT_URL.split(',').map(url => url.trim())
  : ['*']; // Allow all origins if CLIENT_URL not set (for easier deployment)

if (process.env.NODE_ENV === 'production' && !process.env.CLIENT_URL) {
  console.warn('⚠️  WARNING: CLIENT_URL not set in production. Allowing all origins. Set CLIENT_URL for security.');
}

// CORS handler function
const corsHandler = (origin, callback) => {
  // Allow requests with no origin (like mobile apps, curl, or same-origin requests)
  if (!origin) {
    callback(null, true);
    return;
  }
  
  // If '*' is in allowedOrigins, allow all
  if (allowedOrigins.includes('*')) {
    callback(null, true);
    return;
  }
  
  // Check if origin matches any allowed origin (exact match or subdomain)
  const isAllowed = allowedOrigins.some(allowed => {
    if (allowed === origin) return true;
    // Allow subdomains (e.g., *.vercel.app matches ttt-seven-taupe.vercel.app)
    if (allowed.startsWith('*.')) {
      const domain = allowed.substring(2);
      return origin.endsWith('.' + domain) || origin === domain;
    }
    return false;
  });
  
  if (isAllowed) {
    callback(null, true);
  } else {
    console.warn(`CORS blocked origin: ${origin}. Allowed: ${allowedOrigins.join(', ')}`);
    callback(new Error('Not allowed by CORS'));
  }
};

const io = new Server(httpServer, {
  cors: {
    origin: corsHandler,
    methods: ['GET', 'POST', 'OPTIONS'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  },
  transports: ['websocket', 'polling'], // Explicitly allow both transports
  allowEIO3: true, // Allow Engine.IO v3 clients
});

app.use(cors({
  origin: corsHandler,
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json());

// Health check endpoint for Railway
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: 'ShiftTacToe Server', 
    status: 'running',
    socketIo: true 
  });
});

// In-memory game rooms storage
const rooms = new Map();
const players = new Map(); // socketId -> { roomId, playerId }

// Generate unique room ID
const generateRoomId = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

// Clean up empty rooms
const cleanupRoom = (roomId) => {
  const room = rooms.get(roomId);
  if (room && room.players.length === 0) {
    rooms.delete(roomId);
  }
};

const leaveCurrentRoom = (socket, notify = true) => {
  const playerInfo = players.get(socket.id);
  if (!playerInfo) return;
  const room = rooms.get(playerInfo.roomId);
  if (room) {
    room.players = room.players.filter((player) => player.id !== socket.id);
    socket.leave(room.id);
    if (notify && room.players.length) {
      socket.to(room.id).emit('player-left', { remainingPlayers: room.players.length });
    }
    cleanupRoom(room.id);
  }
  players.delete(socket.id);
};

const emitGameError = (socket, message) => socket.emit('game-error', { message });

const getSeriesWinner = (room) => {
  if (room.gameMode === 1) return null;
  const needed = Math.ceil(room.gameMode / 2);
  if (room.gameState.xWins >= needed) return 'X';
  if (room.gameState.oWins >= needed) return 'O';
  if (room.gameState.currentGame >= room.gameMode) {
    if (room.gameState.xWins > room.gameState.oWins) return 'X';
    if (room.gameState.oWins > room.gameState.xWins) return 'O';
    return 'draw';
  }
  return null;
};

const getStarterForRound = (room, roundNumber) => (
  roundNumber % 2 === 1 ? room.startingPlayer : room.startingPlayer === 'X' ? 'O' : 'X'
);

io.on('connection', (socket) => {
  console.log(`Player connected: ${socket.id}`);
  console.log(`Connection from origin: ${socket.handshake.headers.origin || 'no origin'}`);
  
  socket.on('error', (error) => {
    console.error(`Socket error for ${socket.id}:`, error);
  });

  // Create a new room
  socket.on('create-room', ({ gameMode, startingPlayer }) => {
    leaveCurrentRoom(socket, false);
    const safeGameMode = [1, 3, 5].includes(Number(gameMode)) ? Number(gameMode) : 1;
    const safeStartingPlayer = ['X', 'O'].includes(startingPlayer) ? startingPlayer : 'X';
    let roomId = generateRoomId();
    while (rooms.has(roomId)) roomId = generateRoomId();
    const room = {
      id: roomId,
      gameMode: safeGameMode,
      startingPlayer: safeStartingPlayer,
      players: [
        {
          id: socket.id,
          symbol: 'X',
          ready: false,
        },
      ],
      gameState: {
        squares: Array(9).fill(null),
        xIsNext: safeStartingPlayer === 'X',
        winner: null,
        gameOver: false,
        tokenToMoveIndex: null,
        currentGame: 1,
        xWins: 0,
        oWins: 0,
        seriesWinner: null,
      },
      createdAt: Date.now(),
    };

    rooms.set(roomId, room);
    players.set(socket.id, { roomId, playerId: socket.id });

    socket.join(roomId);
    socket.emit('room-created', { roomId, playerSymbol: 'X' });
    console.log(`Room created: ${roomId} by ${socket.id}`);
  });

  // Join an existing room
  socket.on('join-room', ({ roomId }) => {
    const normalizedRoomId = typeof roomId === 'string' ? roomId.trim().toUpperCase() : '';
    if (!/^[A-Z0-9]{6}$/.test(normalizedRoomId)) {
      emitGameError(socket, 'Enter a valid six-character room code.');
      return;
    }
    const room = rooms.get(normalizedRoomId);

    if (!room) {
      emitGameError(socket, 'That room no longer exists. Ask the host for a new code.');
      return;
    }

    if (room.players.length >= 2) {
      emitGameError(socket, 'That room already has two players.');
      return;
    }

    leaveCurrentRoom(socket, false);
    // Add second player as 'O'
    room.players.push({
      id: socket.id,
      symbol: 'O',
      ready: false,
    });

    players.set(socket.id, { roomId: room.id, playerId: socket.id });
    socket.join(room.id);

    // Notify both players
    io.to(room.id).emit('player-joined', {
      roomId: room.id,
      players: room.players.map((p) => ({ id: p.id, symbol: p.symbol })),
      gameState: room.gameState,
    });

    console.log(`Player ${socket.id} joined room ${room.id}`);

    // Starting immediately avoids a client-ready race where one browser can
    // miss the other browser's readiness event.
    io.to(room.id).emit('game-start', {
      roomId: room.id,
      gameState: room.gameState,
      players: room.players.map((player) => ({ id: player.id, symbol: player.symbol })),
      gameMode: room.gameMode,
      startingPlayer: room.startingPlayer,
    });
  });

  // Make a move
  socket.on('make-move', ({ moveType, fromIndex, toIndex }) => {
    const playerInfo = players.get(socket.id);
    if (!playerInfo) {
      console.error(`[make-move] Player ${socket.id} not found in players map. Current players:`, Array.from(players.keys()));
      emitGameError(socket, 'You are no longer in this room. Return to online setup.');
      return;
    }

    const room = rooms.get(playerInfo.roomId);
    if (!room) {
      console.error(`[make-move] Room ${playerInfo.roomId} not found for player ${socket.id}. Available rooms:`, Array.from(rooms.keys()));
      emitGameError(socket, 'This room is no longer available.');
      return;
    }

    let player = room.players.find((p) => p.id === socket.id);
    if (!player) {
      console.error(`[make-move] Player ${socket.id} not found in room ${playerInfo.roomId}. Room players:`, room.players.map(p => p.id));
      // Don't try to auto-rejoin - this indicates a serious state issue
      emitGameError(socket, 'Your player session expired. Rejoin the room.');
      return;
    }

    const currentPlayer = room.gameState.xIsNext ? 'X' : 'O';
    if (player.symbol !== currentPlayer) {
      emitGameError(socket, 'Wait for your opponent to move.');
      return;
    }

    if (room.gameState.gameOver) {
      emitGameError(socket, 'This round is already over.');
      return;
    }

    // Use centralized validation and move application
    const result = validateAndApplyMove(
      room.gameState.squares,
      moveType,
      currentPlayer,
      fromIndex,
      toIndex,
      room.gameState.tokenToMoveIndex
    );

    if (!result.valid) {
      emitGameError(socket, result.error);
      return;
    }

    // Update game state with validated move
    room.gameState.squares = result.squares;
    room.gameState.tokenToMoveIndex = result.tokenToMoveIndex;

    // Check for winner or draw
    const winner = calculateWinner(result.squares);
    const isDraw = checkDraw(result.squares);

    if (winner) {
      room.gameState.winner = winner;
      room.gameState.gameOver = true;
      if (winner === 'X') {
        room.gameState.xWins++;
      } else {
        room.gameState.oWins++;
      }
      room.gameState.seriesWinner = getSeriesWinner(room);
    } else if (isDraw) {
      room.gameState.winner = 'draw';
      room.gameState.gameOver = true;
      room.gameState.seriesWinner = getSeriesWinner(room);
    } else {
      // Only switch turns if the move should switch turns (place and relocate do, pickup and cancel don't)
      if (result.shouldSwitchTurn) {
        room.gameState.xIsNext = !room.gameState.xIsNext;
      }
    }

    // Broadcast updated game state to all players in room
    io.to(room.id).emit('game-state-updated', {
      gameState: room.gameState,
    });
  });

  // Start new game in series
  socket.on('start-new-game', () => {
    const playerInfo = players.get(socket.id);
    if (!playerInfo) return;

    const room = rooms.get(playerInfo.roomId);
    if (!room) return;

    if (!room.gameState.gameOver) {
      emitGameError(socket, 'Finish the current round first.');
      return;
    }

    const isNewSeries = Boolean(room.gameState.seriesWinner) || room.gameMode === 1;
    const nextGameNumber = isNewSeries ? 1 : room.gameState.currentGame + 1;
    if (isNewSeries) {
      room.gameState.xWins = 0;
      room.gameState.oWins = 0;
    }

    // Alternate starting player
    const nextStartingPlayer = getStarterForRound(room, nextGameNumber);

    room.gameState = {
      squares: Array(9).fill(null),
      xIsNext: nextStartingPlayer === 'X',
      winner: null,
      gameOver: false,
      tokenToMoveIndex: null,
      currentGame: nextGameNumber,
      xWins: room.gameState.xWins,
      oWins: room.gameState.oWins,
      seriesWinner: null,
    };

    io.to(room.id).emit('new-game-started', {
      gameState: room.gameState,
    });
  });

  // Reset current game
  socket.on('reset-game', () => {
    const playerInfo = players.get(socket.id);
    if (!playerInfo) return;

    const room = rooms.get(playerInfo.roomId);
    if (!room) return;

    const roundStarter = getStarterForRound(room, room.gameState.currentGame);
    room.gameState = {
      ...room.gameState,
      squares: Array(9).fill(null),
      xIsNext: roundStarter === 'X',
      winner: null,
      gameOver: false,
      tokenToMoveIndex: null,
    };

    io.to(room.id).emit('game-reset', {
      gameState: room.gameState,
    });
  });

  socket.on('leave-room', () => leaveCurrentRoom(socket));

  // Handle disconnection
  socket.on('disconnect', () => {
    leaveCurrentRoom(socket);
    console.log(`Player disconnected: ${socket.id}`);
  });
});

// Game logic functions (simplified versions - should match frontend logic)
function calculateWinner(squares) {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];

  for (let i = 0; i < lines.length; i++) {
    const [a, b, c] = lines[i];
    if (squares[a] && squares[a] === squares[b] && squares[a] === squares[c]) {
      return squares[a];
    }
  }
  return null;
}

function checkDraw(squares) {
  return squares.every((square) => square !== null) && !calculateWinner(squares);
}

const PORT = process.env.PORT || 3001;

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Server running on port ${PORT}`);
  console.log(`✅ Server accessible at: http://localhost:${PORT}`);
  console.log(`✅ CORS enabled for: ${process.env.CLIENT_URL || 'all origins (*)'}`);
  console.log(`✅ Socket.IO server ready for connections`);
  console.log(`✅ Environment: ${process.env.NODE_ENV || 'development'}`);
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    console.log(`✅ Railway domain: ${process.env.RAILWAY_PUBLIC_DOMAIN}`);
  }
});
