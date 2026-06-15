// ReceivePage — Receiver room view
// Join room via URL → WebRTC handshake → receive file → auto-download

import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSocket } from '../hooks/useSocket';
import { useWebRTC } from '../hooks/useWebRTC';
import { useFileTransfer } from '../hooks/useFileTransfer';
import { importKey } from '../utils/crypto';
import { IncomingFileCard } from '../components/FileCard';
import ConnectionStatus from '../components/ConnectionStatus';
import ProgressBar from '../components/ProgressBar';

export default function ReceivePage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [roomValid, setRoomValid] = useState(null); // null = checking, true, false
  const [fileMetadata, setFileMetadata] = useState(null);
  const [encryptionKey, setEncryptionKey] = useState(null);
  const [peerDisconnected, setPeerDisconnected] = useState(false);
  const [joined, setJoined] = useState(false);

  const { socket, isConnected, emit } = useSocket();

  const {
    connectionState,
    sendData,
    getBufferedAmount,
    setOnMessage,
    setOnChannelOpen
  } = useWebRTC({ socket, roomId, isSender: false });

  const {
    transferState,
    progress,
    speed,
    eta,
    transferredBytes,
    error: transferError,
    startReceiving,
    getMetadata
  } = useFileTransfer({ sendData, getBufferedAmount, setOnMessage, setOnChannelOpen });

  // Extract encryption key from URL hash
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('key=')) {
      const keyStr = hash.split('key=')[1];
      if (keyStr) {
        importKey(keyStr).then(key => {
          setEncryptionKey(key);
          console.log('[Receive] Encryption key loaded from URL');
        }).catch(err => {
          console.error('[Receive] Failed to import key:', err);
        });
      }
    }
  }, []);

  // Check room and join
  useEffect(() => {
    if (!socket || !isConnected || joined) return;

    // First check if room exists
    socket.emit('check-room', roomId, (result) => {
      if (!result.exists) {
        setRoomValid(false);
        return;
      }

      if (result.hasReceiver) {
        setRoomValid(false);
        return;
      }

      setRoomValid(true);

      // Join the room
      socket.emit('join-room', roomId, (joinResult) => {
        if (joinResult.success) {
          setJoined(true);
          console.log('[Receive] Joined room:', roomId);
        } else {
          console.error('[Receive] Join failed:', joinResult.error);
          setRoomValid(false);
        }
      });
    });
  }, [socket, isConnected, roomId, joined]);

  // Listen for peer disconnect
  useEffect(() => {
    if (!socket) return;

    const handlePeerDisconnected = () => {
      setPeerDisconnected(true);
    };

    socket.on('peer-disconnected', handlePeerDisconnected);
    return () => socket.off('peer-disconnected', handlePeerDisconnected);
  }, [socket]);

  // Start receiving when data channel opens
  useEffect(() => {
    setOnChannelOpen(() => {
      console.log('[Receive] Data channel open — ready to receive');
      startReceiving(encryptionKey, (metadata) => {
        console.log('[Receive] File metadata:', metadata);
        setFileMetadata(metadata);
      });
    });
  }, [setOnChannelOpen, startReceiving, encryptionKey]);

  // Update metadata from transfer hook
  useEffect(() => {
    if (transferState === 'receiving' && !fileMetadata) {
      const meta = getMetadata();
      if (meta) setFileMetadata(meta);
    }
  }, [transferState, fileMetadata, getMetadata]);

  // Determine connection display state
  const getDisplayState = () => {
    if (peerDisconnected) return 'disconnected';
    if (connectionState === 'connected') return 'connected';
    if (joined) return 'connecting';
    return 'new';
  };

  // Invalid room state
  if (roomValid === false) {
    return (
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6">
        <div className="text-center space-y-6 max-w-md">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-red-500/10 border border-red-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-10 h-10 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white">Room Not Found</h2>
          <p className="text-white/50">
            This share room doesn't exist, has expired, or is already in use.
            Ask the sender for a new link.
          </p>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 transition-all text-sm font-medium"
          >
            Go Home
          </button>
        </div>
      </div>
    );
  }

  // Loading/checking state
  if (roomValid === null) {
    return (
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-6">
        <div className="text-center space-y-4">
          <div className="w-10 h-10 border-2 border-indigo-400/30 border-t-indigo-400 rounded-full animate-spin mx-auto" />
          <p className="text-white/50 text-sm">Connecting to room...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center pt-24 pb-16 px-6 w-full">
      <div className="w-full max-w-2xl flex flex-col items-center space-y-8">
        {/* Header */}
        <div className="text-center space-y-2 w-full">
          <h1 className="text-3xl font-bold text-white">Receive File</h1>
          <p className="text-white/50">
            {transferState === 'idle' && 'Connecting to sender...'}
            {transferState === 'receiving' && 'Receiving file...'}
            {transferState === 'verifying' && 'Verifying file integrity...'}
            {transferState === 'completed' && 'File downloaded successfully!'}
            {transferState === 'error' && 'Transfer encountered an error'}
          </p>
        </div>

        {/* Room ID display */}
        <div className="flex items-center justify-center w-full">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/50 text-sm font-mono">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m9.914 0a4.5 4.5 0 00-1.242-7.244l-4.5-4.5a4.5 4.5 0 00-6.364 6.364L5.25 8.688" />
            </svg>
            Room: {roomId}
          </div>
        </div>

        {/* Connection status */}
        <div className="w-full flex justify-center">
          <ConnectionStatus state={getDisplayState()} />
        </div>

        {/* Incoming file card */}
        {fileMetadata && (
          <div className="w-full flex justify-center">
            <IncomingFileCard metadata={fileMetadata} />
          </div>
        )}

        {/* Transfer progress */}
        {(transferState !== 'idle') && (
          <ProgressBar
            progress={progress}
            speed={speed}
            eta={eta}
            transferredBytes={transferredBytes}
            totalBytes={fileMetadata?.fileSize || 0}
            state={transferState}
          />
        )}

        {/* Transfer complete */}
        {transferState === 'completed' && (
          <div className="text-center space-y-4 animate-fade-in">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-emerald-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="space-y-1">
              <p className="text-white font-medium">File Downloaded!</p>
              <p className="text-white/40 text-sm">
                SHA-256 hash verified · Data integrity confirmed ✓
              </p>
            </div>
            <button
              onClick={() => navigate('/')}
              className="px-6 py-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 transition-all text-sm font-medium"
            >
              Back to Home
            </button>
          </div>
        )}

        {/* Transfer error */}
        {transferError && (
          <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center animate-fade-in">
            {transferError}
          </div>
        )}

        {/* Peer disconnected */}
        {peerDisconnected && transferState !== 'completed' && (
          <div className="text-center animate-fade-in">
            <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm">
              The sender has disconnected. The transfer cannot continue.
            </div>
            <button
              onClick={() => navigate('/')}
              className="mt-4 px-6 py-2.5 rounded-xl bg-white/5 text-white/60 border border-white/10 hover:bg-white/10 transition-all text-sm"
            >
              Go Home
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
