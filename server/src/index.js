// P2P Web Share — Signaling Server
// Express + Socket.io server for WebRTC connection coordination
// This server NEVER reads, processes, or stores any file data.

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import RoomManager from './roomManager.js';
import { setupSignaling } from './signaling.js';

dotenv.config();

const app = express();
const server = createServer(app);

const PORT = process.env.PORT || 3001;
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

// CORS configuration
app.use(cors({
  origin: '*'
}));

app.use(express.json());

// Socket.io server with CORS
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  },
  maxHttpBufferSize: 5e6, // 5MB — increased for WebSocket relay fallback (binary chunk transfer)
  pingTimeout: 30000,
  pingInterval: 10000
});

// Initialize room manager and signaling
const roomManager = new RoomManager();
setupSignaling(io, roomManager);

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'P2P Web Share — Signaling Server',
    status: 'running',
    version: '1.0.0',
    stats: roomManager.getStats()
  });
});

// Room info endpoint (for debugging)
app.get('/api/stats', (req, res) => {
  res.json(roomManager.getStats());
});

// Start server
server.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════════╗
  ║   P2P Web Share — Signaling Server           ║
  ║   Running on port ${PORT}                        ║
  ║   Client URL: ${CLIENT_URL}       ║
  ╚══════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM received. Shutting down...');
  roomManager.destroy();
  server.close(() => {
    process.exit(0);
  });
});
