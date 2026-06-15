// SendPage — Sender room view
// Create room → drop file → share link → wait for peer → transfer

import { useState, useEffect, useCallback } from 'react';
import { useSocket } from '../hooks/useSocket';
import { useWebRTC } from '../hooks/useWebRTC';
import { useFileTransfer } from '../hooks/useFileTransfer';
import { generateRoomId } from '../utils/formatters';
import { generateEncryptionKey, exportKey } from '../utils/crypto';
import DropZone from '../components/DropZone';
import FileCard from '../components/FileCard';
import ShareLink from '../components/ShareLink';
import ConnectionStatus from '../components/ConnectionStatus';
import ProgressBar from '../components/ProgressBar';

export default function SendPage() {
  const [file, setFile] = useState(null);
  const [roomId, setRoomId] = useState(null);
  const [encryptionKeyStr, setEncryptionKeyStr] = useState(null);
  const [encryptionKey, setEncryptionKey] = useState(null);
  const [peerJoined, setPeerJoined] = useState(false);
  const [peerDisconnected, setPeerDisconnected] = useState(false);
  const [roomCreated, setRoomCreated] = useState(false);

  const { socket, isConnected, emit, on } = useSocket();

  const {
    connectionState,
    createOffer,
    sendData,
    getBufferedAmount,
    setOnMessage,
    setOnChannelOpen
  } = useWebRTC({ socket, roomId, isSender: true });

  const {
    transferState,
    progress,
    speed,
    eta,
    transferredBytes,
    error: transferError,
    sendFile
  } = useFileTransfer({ sendData, getBufferedAmount, setOnMessage, setOnChannelOpen });

  // Create room when file is selected
  const handleFileSelected = useCallback(async (selectedFile) => {
    setFile(selectedFile);

    // Generate encryption key (requires secure context / HTTPS)
    let key = null;
    let keyStr = null;
    if (window.crypto && window.crypto.subtle) {
      try {
        key = await generateEncryptionKey();
        keyStr = await exportKey(key);
      } catch (err) {
        console.warn('Encryption setup failed:', err);
      }
    } else {
      console.warn('Web Crypto API not available. Skipping encryption (normal for HTTP LAN connections).');
    }
    
    setEncryptionKey(key);
    setEncryptionKeyStr(keyStr);

    // Generate room ID and create room
    const newRoomId = generateRoomId();
    setRoomId(newRoomId);

    emit('create-room', newRoomId, (result) => {
      if (result.success) {
        setRoomCreated(true);
        console.log('[Send] Room created:', newRoomId);
      } else {
        console.error('[Send] Room creation failed:', result.error);
      }
    });
  }, [emit]);

  // Listen for peer joining
  useEffect(() => {
    if (!socket) return;

    const handlePeerJoined = ({ peerId }) => {
      console.log('[Send] Peer joined:', peerId);
      setPeerJoined(true);
      // Initiate WebRTC connection
      createOffer();
    };

    const handlePeerDisconnected = ({ role, reason }) => {
      console.log('[Send] Peer disconnected:', role, reason);
      setPeerDisconnected(true);
    };

    socket.on('peer-joined', handlePeerJoined);
    socket.on('peer-disconnected', handlePeerDisconnected);

    return () => {
      socket.off('peer-joined', handlePeerJoined);
      socket.off('peer-disconnected', handlePeerDisconnected);
    };
  }, [socket, createOffer]);

  // Start file transfer when data channel opens
  useEffect(() => {
    if (!file) return;

    setOnChannelOpen(() => {
      console.log('[Send] Data channel open — starting transfer');
      sendFile(file, encryptionKey);
    });
  }, [file, encryptionKey, setOnChannelOpen, sendFile]);

  // Remove file and reset
  const handleRemoveFile = () => {
    setFile(null);
    setRoomId(null);
    setRoomCreated(false);
    setPeerJoined(false);
    setPeerDisconnected(false);
    setEncryptionKey(null);
    setEncryptionKeyStr(null);
  };

  // Determine connection status display
  const getDisplayState = () => {
    if (peerDisconnected) return 'disconnected';
    if (connectionState === 'connected') return 'connected';
    if (peerJoined) return 'connecting';
    if (roomCreated) return 'waiting';
    return 'new';
  };

  return (
    <div className="relative z-10 min-h-screen flex flex-col items-center pt-24 pb-16 px-6 w-full">
      <div className="w-full max-w-2xl flex flex-col items-center space-y-8">
        {/* Header */}
        <div className="text-center space-y-2 w-full">
          <h1 className="text-3xl font-bold text-white">Send a File</h1>
          <p className="text-white/50">
            {!file
              ? 'Drop a file below to get started'
              : !peerJoined
              ? 'Share the link with your recipient'
              : transferState === 'completed'
              ? 'Transfer complete!'
              : 'Transferring file directly...'
            }
          </p>
        </div>

        {/* Socket connection status */}
        {!isConnected && (
          <div className="w-full px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
            ⚠ Unable to connect to signaling server. Make sure the server is running on port 3001.
          </div>
        )}

        {/* Step 1: File selection */}
        <div className="w-full flex justify-center">
          {!file ? (
            <DropZone onFileSelected={handleFileSelected} disabled={!isConnected} />
          ) : (
            <FileCard
              file={file}
              onRemove={transferState === 'idle' || transferState === 'completed' ? handleRemoveFile : null}
            />
          )}
        </div>

        {/* Step 2: Share link */}
        {roomCreated && roomId && !peerJoined && (
          <div className="w-full flex justify-center">
            <ShareLink roomId={roomId} encryptionKey={encryptionKeyStr} />
          </div>
        )}

        {/* Connection status */}
        {file && (
          <ConnectionStatus state={getDisplayState()} />
        )}

        {/* Step 3: Transfer progress */}
        {(transferState !== 'idle' && file) && (
          <ProgressBar
            progress={progress}
            speed={speed}
            eta={eta}
            transferredBytes={transferredBytes}
            totalBytes={file.size}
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
            <p className="text-white/60 text-sm">
              File has been securely transferred and verified.
            </p>
            <button
              onClick={handleRemoveFile}
              className="px-6 py-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/30 transition-all text-sm font-medium"
            >
              Send Another File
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
          <div className="text-center space-y-3 animate-fade-in">
            <div className="px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm">
              The receiver has disconnected. The link is still valid — they can reconnect.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
