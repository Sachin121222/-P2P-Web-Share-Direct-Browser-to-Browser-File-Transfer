// Room Manager — In-memory room store for WebRTC signaling
// Tracks active rooms with sender/receiver socket IDs, file metadata, and TTL cleanup

class RoomManager {
  constructor() {
    this.rooms = new Map();
    this.ROOM_TTL = 30 * 60 * 1000; // 30 minutes

    // Cleanup expired rooms every 5 minutes
    this.cleanupInterval = setInterval(() => this.cleanupExpired(), 5 * 60 * 1000);
  }

  createRoom(roomId, senderSocketId) {
    if (this.rooms.has(roomId)) {
      return { success: false, error: 'Room already exists' };
    }

    this.rooms.set(roomId, {
      id: roomId,
      sender: senderSocketId,
      peers: new Set([senderSocketId]), // Track all peers (sender + receivers)
      fileMetadata: null,
      createdAt: Date.now(),
      status: 'waiting' // waiting | connected | transferring | completed
    });

    console.log(`[Room] Created: ${roomId} by ${senderSocketId}`);
    return { success: true, roomId };
  }

  joinRoom(roomId, receiverSocketId) {
    const room = this.rooms.get(roomId);

    if (!room) {
      return { success: false, error: 'Room not found' };
    }

    room.peers.add(receiverSocketId);
    room.status = 'connected';

    // Get all peers EXCEPT the one joining
    const existingPeers = Array.from(room.peers).filter(id => id !== receiverSocketId);

    console.log(`[Room] Joined: ${roomId} by ${receiverSocketId}`);
    return { success: true, roomId, existingPeers, senderSocketId: room.sender };
  }

  setFileMetadata(roomId, metadata) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.fileMetadata = metadata;
    }
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  getRoomBySocket(socketId) {
    for (const [roomId, room] of this.rooms) {
      if (room.peers.has(socketId)) {
        return { roomId, room, role: room.sender === socketId ? 'sender' : 'receiver' };
      }
    }
    return null;
  }

  // Not used directly in mesh, but kept for compatibility
  getPeerSocketId(roomId, mySocketId) {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return room.sender === mySocketId ? Array.from(room.peers).find(id => id !== mySocketId) : room.sender;
  }

  removeFromRoom(socketId) {
    const result = this.getRoomBySocket(socketId);
    if (!result) return null;

    const { roomId, room, role } = result;

    if (role === 'sender') {
      // Sender left, room is dead
      const remainingPeers = Array.from(room.peers).filter(id => id !== socketId);
      this.rooms.delete(roomId);
      console.log(`[Room] Destroyed: ${roomId} (sender left)`);
      return { roomId, role, remainingPeers };
    } else {
      // Receiver left
      room.peers.delete(socketId);
      if (room.peers.size <= 1) room.status = 'waiting';
      console.log(`[Room] Receiver left: ${roomId}. Remaining: ${room.peers.size}`);
      const remainingPeers = Array.from(room.peers);
      return { roomId, role, remainingPeers };
    }
  }

  updateStatus(roomId, status) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.status = status;
    }
  }

  cleanupExpired() {
    const now = Date.now();
    let cleaned = 0;
    for (const [roomId, room] of this.rooms) {
      if (now - room.createdAt > this.ROOM_TTL) {
        this.rooms.delete(roomId);
        cleaned++;
      }
    }
    if (cleaned > 0) {
      console.log(`[Room] Cleaned up ${cleaned} expired rooms`);
    }
  }

  getStats() {
    return {
      totalRooms: this.rooms.size,
      waitingRooms: [...this.rooms.values()].filter(r => r.status === 'waiting').length,
      activeRooms: [...this.rooms.values()].filter(r => r.status !== 'waiting').length
    };
  }

  destroy() {
    clearInterval(this.cleanupInterval);
    this.rooms.clear();
  }
}

export default RoomManager;
