// useFileTransfer — File chunking, hashing, sending, and receiving hook
// Handles both sender and receiver sides of the P2P file transfer

import { useRef, useState, useCallback } from 'react';
import { splitFile, reassembleChunks, triggerDownload, DEFAULT_CHUNK_SIZE } from '../utils/chunker.js';
import { hashBuffer, hashFile, encryptChunk, decryptChunk } from '../utils/crypto.js';

// Backpressure threshold — wait if buffer exceeds this
const MAX_BUFFERED_AMOUNT = 256 * 1024; // 256KB

export function useFileTransfer({ sendData, getBufferedAmount, setOnMessage, setOnChannelOpen }) {
  const [transferState, setTransferState] = useState('idle'); // idle | hashing | sending | receiving | verifying | completed | error
  const [progress, setProgress] = useState(0); // 0 to 1
  const [speed, setSpeed] = useState(0); // bytes per second
  const [eta, setEta] = useState(0); // seconds remaining
  const [transferredBytes, setTransferredBytes] = useState(0);
  const [error, setError] = useState(null);

  const chunksRef = useRef([]); // Received chunks buffer
  const metadataRef = useRef(null); // File metadata
  const startTimeRef = useRef(null);
  const lastUpdateRef = useRef({ time: 0, bytes: 0 });
  const cancelledRef = useRef(false);
  const encryptionKeyRef = useRef(null);
  const resumeIndexRef = useRef(0);
  
  // OPFS handles for large file support
  const fileHandleRef = useRef(null);
  const writableRef = useRef(null);

  // ─── SENDER SIDE ──────────────────────────────────────────────

  /**
   * Send a file over the data channel
   * @param {File} file - File to send
   * @param {CryptoKey|null} encryptionKey - Optional AES-GCM key for encryption
   * @param {number} startFromChunk - Chunk index to resume from (for auto-resume)
   */
  const sendFile = useCallback(async (file, encryptionKey = null, startFromChunk = 0) => {
    try {
      cancelledRef.current = false;
      encryptionKeyRef.current = encryptionKey;

      // Step 1: Hash the full file
      setTransferState('hashing');
      const fileHash = await hashFile(file);

      // Step 2: Send metadata header as JSON string
      const totalChunks = Math.ceil(file.size / DEFAULT_CHUNK_SIZE);
      const metadata = {
        type: 'metadata',
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        totalChunks,
        fileHash,
        encrypted: !!encryptionKey,
        resumeFrom: startFromChunk
      };

      sendData(JSON.stringify(metadata));

      // Step 3: Stream chunks with backpressure management
      setTransferState('sending');
      startTimeRef.current = Date.now();
      lastUpdateRef.current = { time: Date.now(), bytes: 0 };

      let chunkIndex = 0;
      for await (const chunk of splitFile(file, DEFAULT_CHUNK_SIZE)) {
        if (cancelledRef.current) break;

        // Skip chunks before resume point
        if (chunk.index < startFromChunk) {
          chunkIndex++;
          continue;
        }

        let dataToSend = chunk.data;

        // Encrypt if key is provided
        if (encryptionKey) {
          const { encrypted, iv } = await encryptChunk(chunk.data, encryptionKey);
          // Prepend IV (12 bytes) to encrypted data
          const combined = new Uint8Array(iv.length + encrypted.byteLength);
          combined.set(iv);
          combined.set(new Uint8Array(encrypted), iv.length);
          dataToSend = combined.buffer;
        }

        // Hash the chunk for verification
        const chunkHash = await hashBuffer(chunk.data);

        // Send chunk header
        sendData(JSON.stringify({
          type: 'chunk-header',
          index: chunk.index,
          hash: chunkHash,
          size: dataToSend.byteLength
        }));

        // Send chunk data
        sendData(dataToSend);

        // Update progress
        chunkIndex++;
        const adjustedTotal = totalChunks - startFromChunk;
        const adjustedIndex = chunkIndex - startFromChunk;
        const currentProgress = adjustedIndex / totalChunks;
        setProgress(currentProgress);
        setTransferredBytes(chunk.index * DEFAULT_CHUNK_SIZE + chunk.data.byteLength);

        // Calculate speed and ETA
        const now = Date.now();
        const elapsed = (now - lastUpdateRef.current.time) / 1000;
        if (elapsed >= 0.5) { // Update speed every 500ms
          const bytesInInterval = (adjustedIndex * DEFAULT_CHUNK_SIZE) - lastUpdateRef.current.bytes;
          const currentSpeed = bytesInInterval / elapsed;
          setSpeed(currentSpeed);

          const remaining = (totalChunks - chunk.index - 1) * DEFAULT_CHUNK_SIZE;
          setEta(currentSpeed > 0 ? remaining / currentSpeed : 0);

          lastUpdateRef.current = { time: now, bytes: adjustedIndex * DEFAULT_CHUNK_SIZE };
        }

        // Backpressure: wait if buffer is full
        while (getBufferedAmount() > MAX_BUFFERED_AMOUNT) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }

      // Send completion signal
      sendData(JSON.stringify({ type: 'transfer-complete', fileHash }));
      setTransferState('completed');
      setProgress(1);
      setSpeed(0);
      setEta(0);

    } catch (err) {
      console.error('[Transfer] Send error:', err);
      setError(err.message);
      setTransferState('error');
    }
  }, [sendData, getBufferedAmount]);

  // ─── RECEIVER SIDE ─────────────────────────────────────────────

  /**
   * Start listening for incoming file transfer
   * @param {CryptoKey|null} encryptionKey - Optional AES-GCM key for decryption
   * @param {function} onMetadata - Callback when file metadata is received
   */
  const startReceiving = useCallback((encryptionKey = null, onMetadata = null) => {
    encryptionKeyRef.current = encryptionKey;
    chunksRef.current = [];
    let pendingChunkHeader = null;
    let totalReceived = 0;

    startTimeRef.current = Date.now();
    lastUpdateRef.current = { time: Date.now(), bytes: 0 };

    const messageQueue = [];
    let isProcessing = false;

    const processQueue = async () => {
      if (isProcessing) return;
      isProcessing = true;

      while (messageQueue.length > 0) {
        const data = messageQueue.shift();
        try {
          // Handle string messages (JSON metadata/headers)
          if (typeof data === 'string') {
            const msg = JSON.parse(data);

            if (msg.type === 'metadata') {
              metadataRef.current = msg;
              chunksRef.current = new Array(msg.totalChunks);
              resumeIndexRef.current = msg.resumeFrom || 0;
              setTransferState('receiving');
              onMetadata?.(msg);

              // Setup OPFS for large files to bypass RAM limits
              if (navigator.storage && navigator.storage.getDirectory) {
                try {
                  const root = await navigator.storage.getDirectory();
                  const safeName = msg.fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
                  fileHandleRef.current = await root.getFileHandle(`p2p_${Date.now()}_${safeName}`, { create: true });
                  writableRef.current = await fileHandleRef.current.createWritable();
                  console.log('[Transfer] OPFS initialized for large file transfer');
                } catch (e) {
                  console.warn('[Transfer] OPFS init failed, falling back to RAM:', e);
                  fileHandleRef.current = null;
                  writableRef.current = null;
                }
              }
              continue;
            }

            if (msg.type === 'chunk-header') {
              pendingChunkHeader = msg;
              continue;
            }

            if (msg.type === 'transfer-complete') {
              setTransferState('verifying');

              try {
                let blob;
                // OPFS branch
                if (writableRef.current && fileHandleRef.current) {
                  await writableRef.current.close();
                  const opfsFile = await fileHandleRef.current.getFile();
                  blob = new Blob([opfsFile], { type: metadataRef.current?.fileType || 'application/octet-stream' });
                  
                  // Skip monolithic hash for OPFS to avoid loading massive files into RAM.
                  // We rely on the per-chunk SHA-256 hashing performed on every piece.
                  console.log('[Transfer] File completely received via OPFS');
                  triggerDownload(blob, metadataRef.current?.fileName || 'download');

                  // Cleanup OPFS after download initiates
                  setTimeout(async () => {
                    try {
                      if (fileHandleRef.current) {
                        const root = await navigator.storage.getDirectory();
                        await root.removeEntry(fileHandleRef.current.name);
                        console.log('[Transfer] OPFS temporary file cleaned up');
                      }
                    } catch(e) {
                      console.error('[Transfer] OPFS cleanup failed:', e);
                    }
                  }, 5 * 60 * 1000); // 5 minutes to allow Save As dialog
                } 
                // RAM fallback branch
                else {
                  blob = reassembleChunks(chunksRef.current, metadataRef.current?.fileType);
                  const buffer = await blob.arrayBuffer();
                  const receivedHash = await hashBuffer(buffer);

                  if (receivedHash !== msg.fileHash) {
                    throw new Error('File integrity check failed — data may be corrupted');
                  }
                  console.log('[Transfer] File hash verified ✓');
                  triggerDownload(new Blob([buffer], { type: metadataRef.current?.fileType }), metadataRef.current?.fileName || 'download');
                }

                setTransferState('completed');
                setProgress(1);
              } catch (err) {
                console.error('[Transfer] Finish error:', err);
                setError(err.message || 'Error finalizing file');
                setTransferState('error');
              }
              continue;
            }
          }

          // Handle binary data (chunk payload)
          if (data instanceof ArrayBuffer && pendingChunkHeader) {
            let chunkData = data;

            // Decrypt if encrypted
            if (encryptionKeyRef.current && metadataRef.current?.encrypted) {
              const iv = new Uint8Array(data, 0, 12);
              const encrypted = data.slice(12);
              chunkData = await decryptChunk(encrypted, encryptionKeyRef.current, iv);
            }

            // Verify chunk hash
            const chunkHash = await hashBuffer(chunkData);
            if (chunkHash !== pendingChunkHeader.hash) {
              console.error(`[Transfer] Chunk ${pendingChunkHeader.index} hash mismatch!`);
              setError(`Chunk ${pendingChunkHeader.index} integrity check failed`);
              setTransferState('error');
              break;
            }

            // Store verified chunk
            if (writableRef.current) {
              await writableRef.current.write({
                type: 'write',
                position: pendingChunkHeader.index * DEFAULT_CHUNK_SIZE,
                data: chunkData
              });
              // Mark as received but don't keep in RAM
              chunksRef.current[pendingChunkHeader.index] = true;
            } else {
              chunksRef.current[pendingChunkHeader.index] = chunkData;
            }
            totalReceived++;

            // Update progress
            const metadata = metadataRef.current;
            if (metadata) {
              const currentProgress = totalReceived / metadata.totalChunks;
              setProgress(currentProgress);
              setTransferredBytes(totalReceived * DEFAULT_CHUNK_SIZE);

              // Calculate speed and ETA
              const now = Date.now();
              const elapsed = (now - lastUpdateRef.current.time) / 1000;
              if (elapsed >= 0.5) {
                const bytesInInterval = (totalReceived * DEFAULT_CHUNK_SIZE) - lastUpdateRef.current.bytes;
                const currentSpeed = bytesInInterval / elapsed;
                setSpeed(currentSpeed);

                const remainingChunks = metadata.totalChunks - totalReceived;
                setEta(currentSpeed > 0 ? (remainingChunks * DEFAULT_CHUNK_SIZE) / currentSpeed : 0);

                lastUpdateRef.current = { time: now, bytes: totalReceived * DEFAULT_CHUNK_SIZE };
              }
            }

            // Track last verified chunk for auto-resume
            resumeIndexRef.current = pendingChunkHeader.index + 1;
            pendingChunkHeader = null;
          }
        } catch (err) {
          console.error('[Transfer] Receive error:', err);
          setError(err.message);
          setTransferState('error');
          break;
        }
      }

      isProcessing = false;
    };

    setOnMessage((data) => {
      messageQueue.push(data);
      processQueue();
    });
  }, [setOnMessage]);

  // Cancel transfer
  const cancelTransfer = useCallback(() => {
    cancelledRef.current = true;
    setTransferState('idle');
    setProgress(0);
    setSpeed(0);
    setEta(0);
    setTransferredBytes(0);
    setError(null);
  }, []);

  // Reset state
  const reset = useCallback(() => {
    cancelledRef.current = false;
    chunksRef.current = [];
    metadataRef.current = null;
    resumeIndexRef.current = 0;
    fileHandleRef.current = null;
    writableRef.current = null;
    setTransferState('idle');
    setProgress(0);
    setSpeed(0);
    setEta(0);
    setTransferredBytes(0);
    setError(null);
  }, []);

  return {
    transferState,
    progress,
    speed,
    eta,
    transferredBytes,
    error,
    sendFile,
    startReceiving,
    cancelTransfer,
    reset,
    getResumeIndex: () => resumeIndexRef.current,
    getMetadata: () => metadataRef.current
  };
}
