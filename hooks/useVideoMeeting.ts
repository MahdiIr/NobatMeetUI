import type { RohamMeetingSession } from '../pages/RohamJoin';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { HubConnection, HubConnectionBuilder, HttpTransportType, HubConnectionState } from '@microsoft/signalr';
import { Participant, UserRole, User, FileData } from '../types';
import { generateAvatar } from '../utils/offline';
import { useAuth, api } from '../context/AuthContext';

// --- Types ---
export interface RtcSignal {
    senderId: string;
    type: 'offer' | 'answer' | 'candidate';
    payload: string;
}

export interface ChatMessage {
    sender: string;
    text: string;
    type?: 'text' | 'file' | 'system';
    fileData?: FileData;
    time: string;
    isMe: boolean;
}

export interface Caption {
    senderId: string;
    senderName: string;
    avatarUrl?: string;
    text: string;
    timestamp: Date;
    id: string; // Unique ID for keying
}

export interface KnockingUser {
    connectionId: string;
    name: string;
    avatarUrl: string;
}

export interface DeviceList {
    audioInput: MediaDeviceInfo[];
    videoInput: MediaDeviceInfo[];
    audioOutput: MediaDeviceInfo[];
}

export type NetworkQuality = 'excellent' | 'good' | 'poor' | 'unknown';

// --- SOUND ASSETS (Physical Files) ---
const KNOCK_SOUND_URL = "/sounds/knock.mp3";
const MESSAGE_SOUND_URL = "/sounds/message.mp3";

export const useVideoMeeting = (meetingCode: string | undefined, isStealth: boolean, rohamSession?: RohamMeetingSession) => {
    const { user, token } = useAuth();
    const navigate = useNavigate();

    // --- State ---
    const [meetingState, setMeetingState] = useState<'guest-entry' | 'setup' | 'knocking' | 'joining' | 'connected' | 'error' | 'locked' | 'kicked'>(rohamSession ? 'setup' : 'guest-entry');
    const [guestName, setGuestName] = useState(rohamSession?.name ?? '');
    const [isHost, setIsHost] = useState(false);
    const [isMeetingLocked, setIsMeetingLocked] = useState(true);
    const [knockingUsers, setKnockingUsers] = useState<KnockingUser[]>([]);
    
    // --- Chat Settings State ---
    const [chatSettings, setChatSettings] = useState({ isChatDisabled: false, chatDelay: 0 });

    // --- Captions State ---
    const [captions, setCaptions] = useState<Caption[]>([]);
    const [isCaptionsEnabled, setIsCaptionsEnabled] = useState(false);
    const recognitionRef = useRef<any>(null);

    // --- Media ---
    const localStreamRef = useRef<MediaStream | null>(null);
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [mediaLoading, setMediaLoading] = useState(false);
    const [permissionError, setPermissionError] = useState(false);
    const [isMuted, setIsMuted] = useState(isStealth);
    const [isVideoOff, setIsVideoOff] = useState(isStealth);
    const [isScreenSharing, setIsScreenSharing] = useState(false);
    const [isHandRaised, setIsHandRaised] = useState(false);
    
    // Speaking State
    const [speakingState, setSpeakingState] = useState<Record<string, boolean>>({});

    // --- Devices ---
    const [devices, setDevices] = useState<DeviceList>({ audioInput: [], videoInput: [], audioOutput: [] });
    const [selectedAudioInput, setSelectedAudioInput] = useState<string>('');
    const [selectedVideoInput, setSelectedVideoInput] = useState<string>('');
    const [selectedAudioOutput, setSelectedAudioOutput] = useState<string>('');
    
    // --- Room ---
    const [participants, setParticipants] = useState<Participant[]>([]);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [rtcLogs, setRtcLogs] = useState<string[]>([]);
    
    // --- WebRTC Refs ---
    const hubConnection = useRef<HubConnection | null>(null);
    const peerConnections = useRef<Map<string, RTCPeerConnection>>(new Map());
    const remoteStreams = useRef<Map<string, MediaStream>>(new Map());
    const [connStatusState, setConnStatusState] = useState<Record<string, string>>({}); 
    const [networkQualities, setNetworkQualities] = useState<Record<string, NetworkQuality>>({});

    // --- Perfect Negotiation State ---
    const makingOfferRef = useRef<Map<string, boolean>>(new Map());
    const ignoreOfferRef = useRef<Map<string, boolean>>(new Map());
    const signalingQueue = useRef<Map<string, Promise<void>>>(new Map());

    // --- Audio Analysis ---
    const audioContextRef = useRef<AudioContext | null>(null);
    const sourceNodesRef = useRef<Map<string, MediaStreamAudioSourceNode>>(new Map());
    const analysersRef = useRef<Map<string, AnalyserNode>>(new Map());
    
    // --- Video Mixer Refs (Canvas Composition) ---
    const screenShareMixerRef = useRef<{ stop: () => void } | null>(null);

    // Sounds
    const knockSoundRef = useRef<HTMLAudioElement | null>(null);
    const messageSoundRef = useRef<HTMLAudioElement | null>(null);

    const [myPermissions, setMyPermissions] = useState({ canAudio: true, canVideo: true, canScreenShare: true });

    // --- Helper: Logs ---
    const addLog = (msg: string) => {
        setRtcLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev].slice(0, 100));
        if (msg.includes("Error") || msg.includes("Failed") || msg.includes("State")) {
            console.log(`%c[RTC] ${msg}`, 'color: #8ab4f8');
        }
    };

    // --- Effects ---
    useEffect(() => {
        // Initialize Audio objects
        knockSoundRef.current = new Audio(KNOCK_SOUND_URL);
        knockSoundRef.current.volume = 0.5;
        
        messageSoundRef.current = new Audio(MESSAGE_SOUND_URL);
        messageSoundRef.current.volume = 0.4;
        
        const handleDeviceChange = () => {
             if(localStreamRef.current) refreshDeviceList();
        };

        navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
        const statsInterval = setInterval(checkNetworkStats, 3000);

        // --- AUDIO ACTIVITY DETECTION LOOP ---
        const speakingInterval = setInterval(() => {
            if (!analysersRef.current) return;
            
            const newSpeakingState: Record<string, boolean> = {};
            let hasChanges = false;

            analysersRef.current.forEach((analyser, id) => {
                const dataArray = new Uint8Array(analyser.frequencyBinCount);
                analyser.getByteFrequencyData(dataArray);
                const sum = dataArray.reduce((a, b) => a + b, 0);
                const avg = sum / dataArray.length;
                const isSpeakingNow = avg > 15; 
                
                newSpeakingState[id] = isSpeakingNow;
                if (speakingState[id] !== isSpeakingNow) {
                    hasChanges = true;
                }
            });

            if (hasChanges) {
                setSpeakingState(prev => ({ ...prev, ...newSpeakingState }));
            }
        }, 100);

        return () => {
            navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
            clearInterval(statsInterval);
            clearInterval(speakingInterval);
            if (screenShareMixerRef.current) screenShareMixerRef.current.stop(); // Clean up mixer
            if (localStreamRef.current) localStreamRef.current.getTracks().forEach(t => t.stop());
            if (hubConnection.current) hubConnection.current.stop();
            if (audioContextRef.current) audioContextRef.current.close();
            if (recognitionRef.current) {
                recognitionRef.current.stop(); 
            }
        };
    }, []);

    useEffect(() => {
        if (rohamSession) return;
        if (user) {
            setGuestName(user.fullName);
            if(meetingState === 'guest-entry') setMeetingState('setup');
        } else if (isStealth) {
            setGuestName("Admin Ghost");
            setMeetingState('setup');
        }
    }, [user, isStealth, rohamSession]);

    useEffect(() => {
        if (!rohamSession && meetingState === 'setup' && !localStreamRef.current && !isStealth && !mediaLoading && !permissionError) {
            getMedia(true);
        }
    }, [meetingState]);

    useEffect(() => {
        if (knockingUsers.length > 0 && isHost) {
            knockSoundRef.current?.play().catch(() => {});
        }
    }, [knockingUsers.length, isHost]);

    useEffect(() => {
        if (!localStreamRef.current) return;
        localStreamRef.current.getAudioTracks().forEach(t => { t.enabled = myPermissions.canAudio && !isMuted; });
        if (!isScreenSharing) {
            localStreamRef.current.getVideoTracks().forEach(t => { t.enabled = myPermissions.canVideo && !isVideoOff; });
        }
        
        // Stop recognition if muted
        if (isMuted && recognitionRef.current) {
            recognitionRef.current.stop();
        } else if (!isMuted && isCaptionsEnabled && !recognitionRef.current) {
            // Restart if unmuted and captions enabled (handled in toggle logic)
            startRecognition();
        }

    }, [isMuted, isVideoOff, myPermissions, isScreenSharing]);

    // --- Captions Logic (Web Speech API) ---
    const startRecognition = () => {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.warn("Speech Recognition not supported in this browser.");
            return;
        }

        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        const recognition = new SpeechRecognition();
        
        recognition.continuous = true;
        recognition.interimResults = false; // We only send final results to avoid flood
        recognition.lang = 'fa-IR'; // Default to Persian, can be made configurable

        recognition.onresult = (event: any) => {
            if (isMuted) return; // Double check

            const lastResultIndex = event.results.length - 1;
            const transcript = event.results[lastResultIndex][0].transcript;
            
            if (event.results[lastResultIndex].isFinal) {
                // Send to SignalR
                if (hubConnection.current?.state === HubConnectionState.Connected) {
                    hubConnection.current.invoke("SendCaption", transcript.trim());
                }
            }
        };

        recognition.onend = () => {
            // Auto restart if still enabled and not muted
            if (isCaptionsEnabled && !isMuted && meetingState === 'connected') {
                try {
                    recognition.start();
                } catch(e) {
                    // ignore start error
                }
            } else {
                recognitionRef.current = null;
            }
        };

        recognition.onerror = (event: any) => {
            console.warn("Speech recognition error", event.error);
        };

        try {
            recognition.start();
            recognitionRef.current = recognition;
        } catch (e) {
            console.error("Failed to start recognition", e);
        }
    };

    const toggleCaptions = () => {
        const newState = !isCaptionsEnabled;
        setIsCaptionsEnabled(newState);

        if (newState) {
            if (!isMuted) startRecognition();
        } else {
            if (recognitionRef.current) {
                recognitionRef.current.stop();
                recognitionRef.current = null;
            }
            setCaptions([]); // Clear captions on turn off
        }
    };

    // --- Network Monitoring ---
    const checkNetworkStats = async () => {
        if (peerConnections.current.size === 0) return;
        peerConnections.current.forEach(async (pc, id) => {
            try {
                if (pc.connectionState !== 'connected') {
                     if (pc.iceConnectionState === 'failed') setNetworkQualities(prev => ({...prev, [id]: 'poor'}));
                     return;
                }
                const stats = await pc.getStats();
                let rtt = 0;
                let packetsLost = 0;
                stats.forEach(report => {
                    if (report.type === 'candidate-pair' && report.state === 'succeeded' && report.currentRoundTripTime) {
                        rtt = report.currentRoundTripTime * 1000;
                    }
                    if (report.type === 'inbound-rtp' && report.kind === 'video') {
                        packetsLost = report.packetsLost || 0;
                    }
                });
                let quality: NetworkQuality = 'excellent';
                if (rtt > 300 || packetsLost > 10) quality = 'poor';
                else if (rtt > 100 || packetsLost > 2) quality = 'good';
                setNetworkQualities(prev => ({...prev, [id]: quality}));
            } catch (e) {}
        });
    };

    // --- Media & Devices ---
    const refreshDeviceList = async () => {
        try {
            const deviceInfos = await navigator.mediaDevices.enumerateDevices();
            const audioIn: MediaDeviceInfo[] = [];
            const videoIn: MediaDeviceInfo[] = [];
            const audioOut: MediaDeviceInfo[] = [];
            deviceInfos.forEach(d => {
                if (d.kind === 'audioinput') audioIn.push(d);
                else if (d.kind === 'videoinput') videoIn.push(d);
                else if (d.kind === 'audiooutput') audioOut.push(d);
            });
            setDevices({ audioInput: audioIn, videoInput: videoIn, audioOutput: audioOut });
            if (audioIn.length > 0) setSelectedAudioInput(prev => prev || audioIn[0].deviceId);
            if (videoIn.length > 0) setSelectedVideoInput(prev => prev || videoIn[0].deviceId);
            if (audioOut.length > 0) setSelectedAudioOutput(prev => prev || audioOut[0].deviceId);
        } catch (e) { console.error("Error listing devices", e); }
    };

    const getMedia = async (initial = false) => {
        if (isStealth) return null;
        setMediaLoading(true);
        addLog("Requesting User Media...");
        try {
            if (localStreamRef.current) {
                // IMPORTANT: Don't stop tracks if we are just switching inputs in some cases,
                // but here for full refresh we do.
                localStreamRef.current.getTracks().forEach(t => t.stop());
            }

            const constraints = {
                video: selectedVideoInput 
                    ? { deviceId: { exact: selectedVideoInput }, width: { ideal: 1280 }, height: { ideal: 720 } } 
                    : { width: { ideal: 1280 }, height: { ideal: 720 } },
                audio: selectedAudioInput 
                    ? { deviceId: { exact: selectedAudioInput }, echoCancellation: true, noiseSuppression: true } 
                    : true
            };
            
            const s = await navigator.mediaDevices.getUserMedia(constraints);
            localStreamRef.current = s;
            setStream(s);
            addLog("Media stream acquired.");
            
            if (initial) {
                setIsMuted(false);
                setIsVideoOff(false);
            } else {
                s.getAudioTracks().forEach(t => t.enabled = !isMuted);
                s.getVideoTracks().forEach(t => t.enabled = !isVideoOff);
            }
            
            setupAudioAnalysis(s, 'me');
            setPermissionError(false);
            await refreshDeviceList();

            if (peerConnections.current.size > 0) {
                 syncTracksToAllPeers(s);
            }

            return s;
        } catch (err: any) {
            console.error("Media Error:", err);
            addLog(`Media Error: ${err.message}`);
            setPermissionError(true);
            return null;
        } finally {
            setMediaLoading(false);
        }
    };

    const setupAudioAnalysis = (stream: MediaStream, id: string) => {
        if (stream.getAudioTracks().length === 0) return;
        
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        
        if (audioContextRef.current.state === 'suspended') {
            audioContextRef.current.resume();
        }

        try {
            if (sourceNodesRef.current.has(id)) sourceNodesRef.current.get(id)?.disconnect();
            if (analysersRef.current.has(id)) analysersRef.current.get(id)?.disconnect();

            const source = audioContextRef.current.createMediaStreamSource(stream);
            const analyser = audioContextRef.current.createAnalyser();
            analyser.fftSize = 512;
            analyser.smoothingTimeConstant = 0.5;
            
            source.connect(analyser);
            
            sourceNodesRef.current.set(id, source);
            analysersRef.current.set(id, analyser);
        } catch (err) {
            console.error("Audio Analysis Setup Error", err);
        }
    };

    // --- WebRTC Logic (Updated) ---
    const syncTracksToPC = (pc: RTCPeerConnection, stream: MediaStream | null) => {
        if (isStealth) return;
        const transceivers = pc.getTransceivers();
        
        // Grab audio track regardless of video track status (screen share vs camera)
        const audioTrack = stream?.getAudioTracks()[0] || null;
        const videoTrack = stream?.getVideoTracks()[0] || null;

        transceivers.forEach(t => {
            const isAudio = t.receiver.track.kind === 'audio';
            const isVideo = t.receiver.track.kind === 'video';
            
            if (isAudio && audioTrack) {
                t.sender.replaceTrack(audioTrack).catch(e => console.error("Replace Audio Error", e));
                if (t.direction !== 'sendrecv') t.direction = 'sendrecv';
            } else if (isVideo && videoTrack) {
                t.sender.replaceTrack(videoTrack).catch(e => console.error("Replace Video Error", e));
                if (t.direction !== 'sendrecv') t.direction = 'sendrecv';
            }
        });
    };

    const syncTracksToAllPeers = (stream: MediaStream | null) => {
        peerConnections.current.forEach(pc => syncTracksToPC(pc, stream));
    };

    const isPolite = (myId: string, otherId: string) => {
        return myId.localeCompare(otherId) < 0; 
    };

    const createPeerConnection = (targetId: string, connection: HubConnection, isInitiator: boolean) => {
        if (peerConnections.current.has(targetId)) return peerConnections.current.get(targetId)!;

        const rtcDomain = 'nobatpro.shop';
        const rtcIp = '87.248.131.2';

        const pc = new RTCPeerConnection({
            iceServers: [
                { urls: `turn:${rtcIp}:3478?transport=udp`, username: 'nobat', credential: 'nobat123' },
                { urls: `turn:${rtcIp}:3478?transport=tcp`, username: 'nobat', credential: 'nobat123' },
                { urls: `stun:${rtcIp}:3478` },
                { urls: `turn:${rtcDomain}:3478`, username: 'nobat', credential: 'nobat123' },
                { urls: `stun:${rtcDomain}:3478` },
                { urls: 'stun:stun.l.google.com:19302' }
            ],
            iceCandidatePoolSize: 10,
            bundlePolicy: 'max-bundle'
        });

        peerConnections.current.set(targetId, pc);

        if (isInitiator) {
             const initDirection = isStealth ? 'recvonly' : 'sendrecv';
             pc.addTransceiver('audio', { direction: initDirection });
             pc.addTransceiver('video', { direction: initDirection });
             if (localStreamRef.current && !isStealth) syncTracksToPC(pc, localStreamRef.current);
        }

        pc.onicecandidate = ({ candidate }) => {
            if (candidate && connection.state === HubConnectionState.Connected) {
                connection.invoke("SendSignal", targetId, "candidate", JSON.stringify(candidate))
                    .catch(e => addLog(`Signal Send Error: ${e.message}`));
            }
        };

        pc.oniceconnectionstatechange = () => {
            const state = pc.iceConnectionState;
            setConnStatusState(prev => ({ ...prev, [targetId]: state }));
            if (state === 'failed') pc.restartIce();
        };

        pc.ontrack = (e) => {
            const kind = e.track.kind;
            let stream = remoteStreams.current.get(targetId);
            if (!stream) {
                stream = new MediaStream();
                remoteStreams.current.set(targetId, stream);
            }
            stream.addTrack(e.track);
            setParticipants(prev => [...prev]); 
            if (kind === 'audio') setupAudioAnalysis(stream, targetId);
        };

        pc.onnegotiationneeded = async () => {
            try {
                if (!isInitiator) return;
                if (pc.signalingState !== 'stable') return;
                makingOfferRef.current.set(targetId, true);
                await pc.setLocalDescription();
                if (connection.state === HubConnectionState.Connected) {
                    await connection.invoke("SendSignal", targetId, "offer", JSON.stringify(pc.localDescription));
                }
            } catch (err: any) {
                addLog(`Negotiation Error (${targetId}): ${err.message}`);
            } finally {
                makingOfferRef.current.set(targetId, false);
            }
        };

        return pc;
    };

    const processSignal = (senderId: string, operation: () => Promise<void>) => {
        const currentPromise = signalingQueue.current.get(senderId) || Promise.resolve();
        const nextPromise = currentPromise.then(operation).catch(err => {
            addLog(`Signal Queue Error (${senderId}): ${err.message}`);
        });
        signalingQueue.current.set(senderId, nextPromise);
    };

    // --- File Sharing Logic ---
    const handleUploadFile = async (file: File) => {
        if (!file) return;
        if (file.size > 20 * 1024 * 1024) {
            alert("File is too large. Max size is 20MB.");
            return;
        }

        const formData = new FormData();
        formData.append("file", file);

        try {
            // Upload to API
            const response = await api.post('/files/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            
            const { fileId, originalName, size } = response.data;

            // Send signal to chat
            await hubConnection.current?.invoke("ShareFile", fileId, originalName, size);
        } catch (error) {
            console.error("Upload failed", error);
            alert("Failed to upload file.");
        }
    };


    const connectToRoom = async () => {
        if (hubConnection.current) return;
        setMeetingState('joining');
        addLog("Connecting to room...");

        if (!localStreamRef.current && !isStealth) {
            await getMedia(true);
        }

        const backendUrl = import.meta.env.VITE_API_URL || 'https://api.nobatpro.shop';
        const cleanBackendUrl = backendUrl.replace(/\/$/, ""); 
        const hubUrl = rohamSession ? '/hubs/meeting' : `${cleanBackendUrl}/hubs/meeting`;
        
        const builder = new HubConnectionBuilder()
            .withUrl(hubUrl, {
                accessTokenFactory: () => rohamSession ? '' : token || '',
                skipNegotiation: true,
                transport: HttpTransportType.WebSockets
            });
        if (!rohamSession) builder.withAutomaticReconnect();
        const connection = builder.build();
        if (rohamSession) connection.onclose(() => {
            peerConnections.current.forEach(peer => peer.close());
            peerConnections.current.clear();
            localStreamRef.current?.getTracks().forEach(track => track.stop());
            remoteStreams.current.clear();
            setParticipants([]);
            setMeetingState('kicked');
        });

        connection.on("ReceiveSignal", (data) => {
            const { senderId, type, payload } = data;
            const description = JSON.parse(payload);
            const pc = createPeerConnection(senderId, connection, false); 
            
            processSignal(senderId, async () => {
                try {
                    if (type === 'candidate') {
                        try { await pc.addIceCandidate(description); } 
                        catch (err) { if (!ignoreOfferRef.current.get(senderId)) console.warn("Candidate error", err); }
                        return;
                    }
                    const isMakingOffer = makingOfferRef.current.get(senderId) || false;
                    const offerCollision = type === "offer" && (isMakingOffer || pc.signalingState !== "stable");
                    const polite = isPolite(connection.connectionId || "", senderId);
                    
                    ignoreOfferRef.current.set(senderId, !polite && offerCollision);
                    if (ignoreOfferRef.current.get(senderId)) return;

                    if (offerCollision) {
                        if (pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: "rollback" });
                    }

                    if (type === "offer") {
                        await pc.setRemoteDescription(description);
                        if (localStreamRef.current && !isStealth) syncTracksToPC(pc, localStreamRef.current);
                        await pc.setLocalDescription();
                        await connection.invoke("SendSignal", senderId, "answer", JSON.stringify(pc.localDescription));
                    } else if (type === "answer") {
                        if (pc.signalingState === "have-local-offer") await pc.setRemoteDescription(description);
                    }
                } catch (err: any) {
                    addLog(`Signal Processing Error (${senderId}): ${err.message}`);
                }
            });
        });

        connection.on("RoomState", (state) => {
            setIsMeetingLocked(state.isLocked);
            setIsHost(state.isHost);
            // Updated to handle Chat Settings
            if (state.chatSettings) {
                setChatSettings(state.chatSettings);
            }
            setMeetingState('connected');
            setParticipants(state.participants.map((p: any) => ({ ...p, id: p.connectionId })));
            state.participants.forEach((p: any) => { createPeerConnection(p.connectionId, connection, false); });
        });

        connection.on("UserKnocking", (user: KnockingUser) => {
            setKnockingUsers(prev => prev.some(u => u.connectionId === user.connectionId) ? prev : [...prev, user]);
            knockSoundRef.current?.play().catch(e => console.warn("Knock play failed", e));
        });

        connection.on("WaitingForApproval", () => setMeetingState('knocking'));
        connection.on("UserJoined", (p) => {
            setParticipants(prev => prev.some(x => x.id === p.connectionId) ? prev : [...prev, { ...p, id: p.connectionId }]);
            setKnockingUsers(prev => prev.filter(u => u.connectionId !== p.connectionId));
            createPeerConnection(p.connectionId, connection, true);
        });

        connection.on("UserLeft", (id) => {
            const pc = peerConnections.current.get(id);
            if (pc) pc.close();
            peerConnections.current.delete(id);
            remoteStreams.current.delete(id);
            signalingQueue.current.delete(id); 
            if(analysersRef.current.has(id)) analysersRef.current.get(id)?.disconnect();
            analysersRef.current.delete(id);
            setParticipants(prev => prev.filter(p => p.id !== id));
            setNetworkQualities(prev => { const n = {...prev}; delete n[id]; return n; });
        });

        connection.on("UserStatusUpdated", (d) => setParticipants(p => p.map(x => x.id === d.userId ? { ...x, ...d } : x)));
        
        connection.on("PermissionsUpdated", (d) => {
            if (d.userId === connection.connectionId) {
                setMyPermissions({ canAudio: d.canAudio, canVideo: d.canVideo, canScreenShare: d.canScreenShare });
            } else {
                setParticipants(p => p.map(x => x.id === d.userId ? { ...x, canAudio: d.canAudio, canVideo: d.canVideo, canScreenShare: d.canScreenShare } : x));
            }
        });

        // Chat & System Messages
        connection.on("ReceiveMessage", (m) => {
            setMessages(p => [...p, { ...m, isMe: m.senderId === connection.connectionId }]);
            if (m.senderId !== connection.connectionId) {
                messageSoundRef.current?.play().catch(e => console.warn("Message play failed", e));
            }
        });

        // Captions Handler
        connection.on("ReceiveCaption", (c: any) => {
            // Add ID for React keys
            const newCaption: Caption = { ...c, id: Math.random().toString(36).substr(2, 9) };
            
            setCaptions(prev => {
                // Keep only last 2 messages for display
                const updated = [...prev, newCaption].slice(-2);
                return updated;
            });

            // Auto remove after 5 seconds to clear screen
            setTimeout(() => {
                setCaptions(prev => prev.filter(caption => caption.id !== newCaption.id));
            }, 6000);
        });

        connection.on("ReceiveSystemMessage", (text) => {
             setMessages(p => [...p, { 
                 sender: "System", 
                 text: text, 
                 type: 'system', 
                 time: new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}), 
                 isMe: false 
             }]);
        });
        
        // Settings Updates
        connection.on("MeetingSettingsUpdated", (settings) => {
            setChatSettings(settings);
            addLog(`Meeting settings updated. Chat disabled: ${settings.isChatDisabled}, Delay: ${settings.chatDelay}s`);
        });

        connection.on("AccessDenied", () => {
            setMeetingState('kicked');
            if (rohamSession) { void connection.stop(); return; }
            alert("The host denied your request to join.");
            navigate('/');
        });

        connection.on("Kicked", () => handleHangup());
        if (rohamSession) connection.on("MeetingTerminated", () => void connection.stop());
        
        connection.on("MutedByHost", () => {
            if (localStreamRef.current) {
                setIsMuted(true);
                connection.invoke("UpdateUserStatus", true, isVideoOff, isScreenSharing, isHandRaised);
            }
        });

        connection.on("MeetingLockStatusChanged", (locked: boolean) => setIsMeetingLocked(locked));
        connection.on("YouAreHost", () => setIsHost(true));

        try {
            await connection.start();
            hubConnection.current = connection;
            addLog("SignalR Connected");
            const avatar = user ? generateAvatar(user.fullName) : "";
            if (rohamSession) await connection.invoke("JoinRohamMeeting", meetingCode, rohamSession.token);
            else await connection.invoke("JoinMeeting", meetingCode, guestName || "Guest", user?.id.toString() || "guest", avatar, isStealth);
        } catch (e: any) { 
            if (rohamSession) {
                await connection.stop();
                setMeetingState('error');
                return;
            }
            console.error("SignalR Connection Error:", e);
            addLog(`SignalR Error: ${e.message}`);
            setMeetingState('error'); 
        }
    };

    // --- Controls ---

    const handleToggleMute = () => {
        if (!localStreamRef.current || !myPermissions.canAudio) return;
        setIsMuted(prev => {
            const newVal = !prev;
            localStreamRef.current?.getAudioTracks().forEach(t => t.enabled = !newVal);
            hubConnection.current?.invoke("UpdateUserStatus", newVal, isVideoOff, isScreenSharing, isHandRaised);
            return newVal;
        });
    };

    const handleToggleVideo = () => {
        if (!localStreamRef.current || !myPermissions.canVideo) return;
        setIsVideoOff(prev => {
            const newVal = !prev;
            localStreamRef.current?.getVideoTracks().forEach(t => t.enabled = !newVal);
            hubConnection.current?.invoke("UpdateUserStatus", isMuted, newVal, isScreenSharing, isHandRaised);
            return newVal;
        });
    };

    const handleToggleHand = () => {
        const newVal = !isHandRaised;
        setIsHandRaised(newVal);
        hubConnection.current?.invoke("UpdateUserStatus", isMuted, isVideoOff, isScreenSharing, newVal);
    };

    // --- Screen Sharing Logic with Proper Cleanup and Video Mixing ---
    const stopScreenSharingRef = useRef<() => Promise<void>>(async () => {});

    const stopScreenSharing = async () => {
        try {
            // Stop mixing if active
            if (screenShareMixerRef.current) {
                screenShareMixerRef.current.stop();
                screenShareMixerRef.current = null;
            }

            const constraints = {
                video: selectedVideoInput ? { deviceId: { exact: selectedVideoInput }, width: {ideal: 1280}, height: {ideal: 720} } : true,
                audio: selectedAudioInput ? { deviceId: { exact: selectedAudioInput } } : true
            };
            const cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
            
            // Stop previous tracks (screen/mixed)
            localStreamRef.current?.getVideoTracks().forEach(t => {
                t.stop();
            });

            localStreamRef.current = cameraStream;
            setStream(cameraStream);
            setIsScreenSharing(false);

            cameraStream.getAudioTracks().forEach(t => t.enabled = !isMuted);
            cameraStream.getVideoTracks().forEach(t => t.enabled = !isVideoOff);

            syncTracksToAllPeers(cameraStream);
            hubConnection.current?.invoke("UpdateUserStatus", isMuted, isVideoOff, false, isHandRaised);
        } catch(e) { console.error("Error stopping screen share:", e); }
    };

    useEffect(() => {
        stopScreenSharingRef.current = stopScreenSharing;
    });

    const handleToggleScreenShare = async () => {
        if (isStealth || (!myPermissions.canScreenShare && !isScreenSharing) || !localStreamRef.current) return;

        if (isScreenSharing) {
            await stopScreenSharing();
        } else {
            try {
                // 1. Get Screen Stream
                const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
                const screenTrack = displayStream.getVideoTracks()[0];
                
                screenTrack.onended = () => {
                     stopScreenSharingRef.current();
                };

                let finalVideoTrack = screenTrack;

                // 2. If Camera is ON, create a Mixed Stream (Canvas)
                if (!isVideoOff && localStreamRef.current) {
                    const cameraTrack = localStreamRef.current.getVideoTracks()[0];
                    if (cameraTrack && cameraTrack.readyState === 'live') {
                         
                        const canvas = document.createElement('canvas');
                        const ctx = canvas.getContext('2d');
                        
                        // Hidden video elements for source
                        const screenVideo = document.createElement('video');
                        screenVideo.srcObject = new MediaStream([screenTrack]);
                        screenVideo.autoplay = true;
                        screenVideo.muted = true;
                        await screenVideo.play();

                        const cameraVideo = document.createElement('video');
                        const cameraStreamForMix = new MediaStream([cameraTrack.clone()]); // Clone track for mixing
                        cameraVideo.srcObject = cameraStreamForMix;
                        cameraVideo.autoplay = true;
                        cameraVideo.muted = true;
                        await cameraVideo.play();

                        // Set canvas size to match screen share
                        canvas.width = screenVideo.videoWidth || 1920;
                        canvas.height = screenVideo.videoHeight || 1080;

                        let isActive = true;

                        const draw = () => {
                            if (!isActive || !ctx) return;
                            
                            // Adjust canvas size if stream changes
                            if (canvas.width !== screenVideo.videoWidth || canvas.height !== screenVideo.videoHeight) {
                                canvas.width = screenVideo.videoWidth;
                                canvas.height = screenVideo.videoHeight;
                            }

                            // Draw Screen (Full)
                            ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);

                            // Draw Camera (Bottom Right, 20% width)
                            const camW = canvas.width * 0.2;
                            const camH = (camW / (cameraVideo.videoWidth || 1)) * (cameraVideo.videoHeight || 1);
                            const margin = 20;

                            // Save context for mirroring if needed, or just draw
                            ctx.drawImage(cameraVideo, canvas.width - camW - margin, canvas.height - camH - margin, camW, camH);

                            requestAnimationFrame(draw);
                        };
                        
                        draw();

                        const mixedStream = canvas.captureStream(30); // 30 FPS
                        finalVideoTrack = mixedStream.getVideoTracks()[0];

                        // Ensure we cleanup when sharing stops
                        screenShareMixerRef.current = {
                            stop: () => {
                                isActive = false;
                                screenVideo.pause();
                                screenVideo.srcObject = null;
                                cameraVideo.pause();
                                cameraVideo.srcObject = null;
                                cameraStreamForMix.getTracks().forEach(t => t.stop());
                                // screenTrack is stopped by global stop logic
                            }
                        };
                    }
                }

                // 3. Setup New Stream
                const currentAudioTrack = localStreamRef.current.getAudioTracks()[0];
                const newStream = new MediaStream([finalVideoTrack]);
                if(currentAudioTrack) newStream.addTrack(currentAudioTrack);

                localStreamRef.current = newStream;
                setStream(newStream);
                setIsScreenSharing(true);
                
                // 4. Send to Peers
                syncTracksToAllPeers(newStream);
                
                hubConnection.current?.invoke("UpdateUserStatus", isMuted, isVideoOff, true, isHandRaised);
            } catch(e) { console.error(e); }
        }
    };

    const handleHangup = () => {
        if (localStreamRef.current) localStreamRef.current.getTracks().forEach(t => t.stop());
        hubConnection.current?.stop();
        if (rohamSession) window.location.assign('https://roham.ripfo.ir/');
        else { navigate('/dashboard'); window.location.reload(); }
    };

    const handleApplySettings = async () => {
        const s = await getMedia(false);
    };

    const participantsWithAudioState = participants.map(p => ({
        ...p,
        isSpeaking: speakingState[p.id] || false
    }));

    return {
        meetingState, setMeetingState, guestName, setGuestName, isHost, isMeetingLocked, knockingUsers, 
        participants: participantsWithAudioState, 
        messages, stream, remoteStreams,
        isMuted, isVideoOff, isScreenSharing, isHandRaised, 
        isLocalSpeaking: speakingState['me'] || false, 
        myPermissions, mediaLoading, permissionError,
        devices, selectedAudioInput, setSelectedAudioInput, selectedVideoInput, setSelectedVideoInput, selectedAudioOutput, setSelectedAudioOutput,
        connectToRoom, getMedia, handleApplySettings,
        rtcLogs, 
        networkQualities, 
        chatSettings, 
        captions, isCaptionsEnabled, toggleCaptions, // Export Captions
        controls: {
            toggleMute: handleToggleMute, toggleVideo: handleToggleVideo, 
            toggleScreenShare: handleToggleScreenShare, 
            toggleHand: handleToggleHand,
            sendMessage: (t: string) => hubConnection.current?.invoke("SendMessage", t),
            uploadFile: handleUploadFile, 
            hangup: handleHangup,
            admin: {
                terminate: (c: string) => hubConnection.current?.invoke("TerminateMeeting", c),
                muteAll: () => hubConnection.current?.invoke("MuteAll"),
                kickUser: (id: string) => hubConnection.current?.invoke("KickUser", id),
                toggleLock: () => hubConnection.current?.invoke("ToggleMeetingLock", !isMeetingLocked),
                updateSettings: (disabled: boolean, delay: number) => hubConnection.current?.invoke("UpdateMeetingSettings", disabled, delay),
                admit: (id: string) => {
                    setKnockingUsers(prev => prev.filter(u => u.connectionId !== id));
                    hubConnection.current?.invoke("RespondToKnock", id, true);
                },
                deny: (id: string) => {
                    setKnockingUsers(prev => prev.filter(u => u.connectionId !== id));
                    hubConnection.current?.invoke("RespondToKnock", id, false);
                }
            },
            hubConnection: hubConnection.current
        },
        connectionStatus: connStatusState
    };
};