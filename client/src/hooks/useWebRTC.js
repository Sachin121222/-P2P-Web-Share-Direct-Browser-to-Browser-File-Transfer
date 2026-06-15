// useWebRTC — WebRTC connection lifecycle hook with WebSocket relay fallback
// Manages RTCPeerConnection, data channel, offer/answer, ICE candidates
// If WebRTC data channel fails to open within 15s (firewalls, NATs), auto-falls back to relay

import { useRef, useState, useCallback, useEffect } from 'react';

// STUN + TURN servers for NAT traversal
// TURN servers are essential for connections behind symmetric NATs / firewalls (public WiFi, etc.)
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    // Free TURN servers from Open Relay Project (metered.ca)
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    },
    {
      urls: 'turn:openrelay.metered.ca:443?transport=tcp',
      username: 'openrelayproject',
      credential: 'openrelayproject'
    }
  ]
};

// Data channel options — ordered and reliable for file transfer
const CHANNEL_OPTIONS = {
  ordered: true
};

// Relay fallback timeout — if data channel doesn't open in 15s, switch to relay
const RELAY_FALLBACK_TIMEOUT = 15000;

export function useWebRTC({ socket, roomId, isSender }) {
  const peerRef = useRef(null);
  const channelRef = useRef(null);
  const [connectionState, setConnectionState] = useState('new'); // new | connecting | connected | disconnected | failed
  const [dataChannelState, setDataChannelState] = useState('closed');
  const [transportMode, setTransportMode] = useState('webrtc'); // 'webrtc' | 'relay'
  const onMessageRef = useRef(null);
  const onChannelOpenRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const relayActiveRef = useRef(false);
  const dataChannelTimeoutRef = useRef(null);

  // ─── RELAY FALLBACK ──────────────────────────────────────────
  // When WebRTC fails, route data through WebSocket signaling server

  const activateRelay = useCallback(() => {
    if (relayActiveRef.current) return; // Already active
    relayActiveRef.current = true;
    setTransportMode('relay');
    setConnectionState('connected');
    setDataChannelState('open');
    console.log('[Relay] ⚡ WebSocket relay fallback activated');

    // Notify server to set up relay
    socket?.emit('request-relay', { roomId });

    // Trigger the channel open callback so file transfer starts
    setTimeout(() => onChannelOpenRef.current?.(), 100);
  }, [socket, roomId]);

  // Listen for relay messages from server
  useEffect(() => {
    if (!socket) return;

    const handleRelayData = ({ data }) => {
      // Convert back from serialized object to ArrayBuffer if needed
      if (data && !(data instanceof ArrayBuffer)) {
        const arr = new Uint8Array(Object.values(data));
        onMessageRef.current?.(arr.buffer);
      } else {
        onMessageRef.current?.(data);
      }
    };

    const handleRelayJson = ({ message }) => {
      onMessageRef.current?.(message);
    };

    const handleRelayActivated = () => {
      if (!relayActiveRef.current) {
        relayActiveRef.current = true;
        setTransportMode('relay');
        setConnectionState('connected');
        setDataChannelState('open');
        console.log('[Relay] Relay mode confirmed by server/peer');
        setTimeout(() => onChannelOpenRef.current?.(), 100);
      }
    };

    socket.on('relay-data', handleRelayData);
    socket.on('relay-json', handleRelayJson);
    socket.on('relay-mode-activated', handleRelayActivated);

    return () => {
      socket.off('relay-data', handleRelayData);
      socket.off('relay-json', handleRelayJson);
      socket.off('relay-mode-activated', handleRelayActivated);
    };
  }, [socket]);

  // Create RTCPeerConnection
  const createPeerConnection = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket?.emit('signal', {
          roomId,
          signalData: { type: 'ice-candidate', candidate: event.candidate }
        });
      }
    };

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState;
      console.log(`[WebRTC] Connection state: ${state}`);
      if (!relayActiveRef.current) {
        setConnectionState(state);
      }
      // If WebRTC connection completely fails, activate relay
      if (state === 'failed' && !relayActiveRef.current) {
        console.log('[WebRTC] Connection failed — switching to WebSocket relay');
        activateRelay();
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log(`[WebRTC] ICE state: ${pc.iceConnectionState}`);
      if (pc.iceConnectionState === 'failed' && !relayActiveRef.current) {
        console.log('[WebRTC] ICE failed — switching to WebSocket relay');
        activateRelay();
      }
    };

    peerRef.current = pc;
    return pc;
  }, [socket, roomId, activateRelay]);

  // Set up data channel (sender creates, receiver receives)
  const setupDataChannel = useCallback((channel) => {
    channel.binaryType = 'arraybuffer';

    channel.onopen = () => {
      console.log('[WebRTC] Data channel opened');
      // Cancel relay timeout — WebRTC succeeded!
      if (dataChannelTimeoutRef.current) {
        clearTimeout(dataChannelTimeoutRef.current);
        dataChannelTimeoutRef.current = null;
      }
      if (!relayActiveRef.current) {
        setDataChannelState('open');
        setConnectionState('connected');
        onChannelOpenRef.current?.();
      }
    };

    channel.onclose = () => {
      console.log('[WebRTC] Data channel closed');
      if (!relayActiveRef.current) {
        setDataChannelState('closed');
      }
    };

    channel.onerror = (err) => {
      console.error('[WebRTC] Data channel error:', err);
    };

    channel.onmessage = (event) => {
      if (!relayActiveRef.current) {
        onMessageRef.current?.(event.data);
      }
    };

    channelRef.current = channel;
  }, []);

  // Sender: Create offer and data channel
  const createOffer = useCallback(async () => {
    const pc = createPeerConnection();

    // Sender creates the data channel
    const channel = pc.createDataChannel('file-transfer', CHANNEL_OPTIONS);
    setupDataChannel(channel);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    socket?.emit('signal', {
      roomId,
      signalData: { type: 'offer', sdp: offer }
    });

    setConnectionState('connecting');
    console.log('[WebRTC] Offer sent');

    // Set a timeout: if the data channel doesn't open in time, fall back to relay
    dataChannelTimeoutRef.current = setTimeout(() => {
      if (!relayActiveRef.current && channelRef.current?.readyState !== 'open') {
        console.log(`[WebRTC] Data channel timeout (${RELAY_FALLBACK_TIMEOUT / 1000}s) — activating relay fallback`);
        activateRelay();
      }
    }, RELAY_FALLBACK_TIMEOUT);
  }, [createPeerConnection, setupDataChannel, socket, roomId, activateRelay]);

  // Receiver: Handle incoming offer, create answer
  const handleOffer = useCallback(async (offer) => {
    const pc = createPeerConnection();

    // Receiver listens for the data channel
    pc.ondatachannel = (event) => {
      console.log('[WebRTC] Received data channel');
      setupDataChannel(event.channel);
    };

    await pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);

    socket?.emit('signal', {
      roomId,
      signalData: { type: 'answer', sdp: answer }
    });

    setConnectionState('connecting');
    console.log('[WebRTC] Answer sent');

    // Set relay timeout for receiver too
    dataChannelTimeoutRef.current = setTimeout(() => {
      if (!relayActiveRef.current && channelRef.current?.readyState !== 'open') {
        console.log('[WebRTC] Receiver data channel timeout — activating relay fallback');
        activateRelay();
      }
    }, RELAY_FALLBACK_TIMEOUT);
  }, [createPeerConnection, setupDataChannel, socket, roomId, activateRelay]);

  // Handle incoming signaling data
  const handleSignal = useCallback(async (signalData) => {
    try {
      if (signalData.type === 'offer') {
        await handleOffer(signalData.sdp);
        const pc = peerRef.current;
        if (pc) {
          for (const candidate of pendingCandidatesRef.current) {
            await pc.addIceCandidate(candidate);
          }
          pendingCandidatesRef.current = [];
        }
      } else if (signalData.type === 'answer') {
        const pc = peerRef.current;
        if (!pc) return;
        await pc.setRemoteDescription(new RTCSessionDescription(signalData.sdp));
        console.log('[WebRTC] Answer received, connection established');
        for (const candidate of pendingCandidatesRef.current) {
          await pc.addIceCandidate(candidate);
        }
        pendingCandidatesRef.current = [];
      } else if (signalData.type === 'ice-candidate') {
        const pc = peerRef.current;
        const candidate = new RTCIceCandidate(signalData.candidate);
        if (pc && pc.remoteDescription) {
          await pc.addIceCandidate(candidate);
        } else {
          pendingCandidatesRef.current.push(candidate);
        }
      }
    } catch (err) {
      console.error('[WebRTC] Signal handling error:', err);
    }
  }, [handleOffer]);

  // Listen for signaling events from socket
  useEffect(() => {
    if (!socket) return;

    const handleSignalEvent = ({ signalData }) => {
      handleSignal(signalData);
    };

    socket.on('signal', handleSignalEvent);

    return () => {
      socket.off('signal', handleSignalEvent);
    };
  }, [socket, handleSignal]);

  // Send data — uses WebRTC data channel OR WebSocket relay depending on mode
  const sendData = useCallback((data) => {
    if (relayActiveRef.current) {
      // Relay mode: route through signaling server WebSocket
      if (typeof data === 'string') {
        socket?.emit('relay-json', { roomId, message: data });
      } else {
        socket?.emit('relay-data', { roomId, data });
      }
      return true;
    }

    // WebRTC mode: direct data channel
    const channel = channelRef.current;
    if (channel && channel.readyState === 'open') {
      channel.send(data);
      return true;
    }
    return false;
  }, [socket, roomId]);

  // Get buffered amount for backpressure
  const getBufferedAmount = useCallback(() => {
    if (relayActiveRef.current) return 0; // WebSocket handles its own backpressure
    return channelRef.current?.bufferedAmount || 0;
  }, []);

  // Set message handler
  const setOnMessage = useCallback((handler) => {
    onMessageRef.current = handler;
  }, []);

  // Set channel open handler
  const setOnChannelOpen = useCallback((handler) => {
    onChannelOpenRef.current = handler;
  }, []);

  // Cleanup
  const cleanup = useCallback(() => {
    if (dataChannelTimeoutRef.current) {
      clearTimeout(dataChannelTimeoutRef.current);
      dataChannelTimeoutRef.current = null;
    }
    if (channelRef.current) {
      channelRef.current.close();
      channelRef.current = null;
    }
    if (peerRef.current) {
      peerRef.current.close();
      peerRef.current = null;
    }
    relayActiveRef.current = false;
    setConnectionState('new');
    setDataChannelState('closed');
    setTransportMode('webrtc');
  }, []);

  useEffect(() => {
    return () => cleanup();
  }, [cleanup]);

  return {
    connectionState,
    dataChannelState,
    transportMode,
    createOffer,
    handleOffer,
    handleSignal,
    sendData,
    getBufferedAmount,
    setOnMessage,
    setOnChannelOpen,
    cleanup,
    peerConnection: peerRef.current,
    dataChannel: channelRef.current
  };
}
