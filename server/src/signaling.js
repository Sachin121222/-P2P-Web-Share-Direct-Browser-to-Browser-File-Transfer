// Signaling — WebRTC signaling event handlers for Socket.io
// Relays offers, answers, and ICE candidates between peers

export function setupSignaling(io, roomManager) {
  io.on('connection', (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // Create a new share room
    socket.on('create-room', (roomId, callback) => {
      const result = roomManager.createRoom(roomId, socket.id);
      socket.join(roomId);
      callback(result);
    });

    // Join an existing share room
    socket.on('join-room', (roomId, callback) => {
      const result = roomManager.joinRoom(roomId, socket.id);

      if (result.success) {
        socket.join(roomId);

        // Notify ALL existing peers that a new peer has joined
        // This triggers existing peers to create an Offer to the new peer
        result.existingPeers.forEach(existingPeerId => {
          io.to(existingPeerId).emit('peer-joined', {
            roomId,
            peerId: socket.id
          });
        });

        callback(result);
      } else {
        callback(result);
      }
    });

    // Relay WebRTC signaling data (offer, answer, ICE candidates)
    socket.on('signal', ({ roomId, targetPeerId, signalData }) => {
      if (targetPeerId) {
        io.to(targetPeerId).emit('signal', {
          signalData,
          from: socket.id
        });
      } else {
        // Fallback for 1-to-1: try to find the other peer
        const peerId = roomManager.getPeerSocketId(roomId, socket.id);
        if (peerId) {
          io.to(peerId).emit('signal', { signalData, from: socket.id });
        }
      }
    });

    // File metadata announcement (sender → receiver via server)
    socket.on('file-metadata', ({ roomId, metadata }) => {
      roomManager.setFileMetadata(roomId, metadata);
      socket.to(roomId).emit('file-metadata', metadata);
    });

    // Transfer status updates
    socket.on('transfer-status', ({ roomId, status }) => {
      roomManager.updateStatus(roomId, status);
      socket.to(roomId).emit('transfer-status', { status, peerId: socket.id });
    });

    // Check if a room exists (for receiver page validation)
    socket.on('check-room', (roomId, callback) => {
      const room = roomManager.getRoom(roomId);
      if (room) {
        // For Mesh, room is full ONLY if sender leaves or something else. We removed full restriction.
        callback({ exists: true, hasReceiver: room.peers.size > 1, fileMetadata: room.fileMetadata });
      } else {
        callback({ exists: false });
      }
    });

    // ─── WebSocket Relay Fallback ────────────────────────────────
    // When WebRTC data channels fail (firewalls, symmetric NATs),
    // peers can fall back to routing file data through the signaling socket.
    // The server NEVER reads or stores the data — it's opaque relay.

    // Relay binary chunk data (ArrayBuffer) to the other peer
    socket.on('relay-data', ({ roomId, data }) => {
      const peerId = roomManager.getPeerSocketId(roomId, socket.id);
      if (peerId) {
        io.to(peerId).emit('relay-data', { data, from: socket.id });
      }
    });

    // Relay JSON messages (metadata, chunk headers, completion) to the other peer
    socket.on('relay-json', ({ roomId, message }) => {
      const peerId = roomManager.getPeerSocketId(roomId, socket.id);
      if (peerId) {
        io.to(peerId).emit('relay-json', { message, from: socket.id });
      }
    });

    // Notify peer that relay mode is being requested
    socket.on('request-relay', ({ roomId }) => {
      const peerId = roomManager.getPeerSocketId(roomId, socket.id);
      if (peerId) {
        io.to(peerId).emit('relay-mode-activated', { from: socket.id });
      }
      // Also confirm back to the requester
      socket.emit('relay-mode-activated', { from: 'server' });
      console.log(`[Relay] Fallback activated for room ${roomId}`);
    });

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      console.log(`[Socket] Disconnected: ${socket.id} (${reason})`);
      const result = roomManager.removeFromRoom(socket.id);

      if (result && result.remainingPeers) {
        // Notify all remaining peers about disconnection
        result.remainingPeers.forEach(peerId => {
          io.to(peerId).emit('peer-disconnected', {
            roomId: result.roomId,
            role: result.role,
            peerId: socket.id,
            reason
          });
        });
      }
    });
  });
}
