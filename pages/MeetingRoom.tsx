import * as React from 'react';
import { createPortal } from 'react-dom';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { useVideoMeeting, NetworkQuality } from '../hooks/useVideoMeeting';
import MeetingControls from '../components/MeetingControls';
import AdminControls from '../components/AdminControls';
import VideoTile from '../components/VideoTile';
import DeviceSettingsModal from '../components/DeviceSettingsModal'; 
import { X, MicOff, Loader2, Send, Clock, Hand, Ban, Lock, MonitorUp, Settings, Mic, Video, VideoOff, UserX, UserPlus, SignalHigh, SignalLow, AlertCircle, Terminal, Wifi, Paperclip, FileIcon, Download, AlertTriangle, Copy, Check } from 'lucide-react';
import { generateAvatar } from '../utils/offline';
import { useAuth, api } from '../context/AuthContext';
import { Participant, UserRole, SubscriptionTier } from '../types';
import type { RohamMeetingSession } from './RohamJoin';

// --- Mini Control Panel Component (For PiP) ---
const MiniControlPanel = ({ 
    isMuted, isVideoOff, onToggleMute, onToggleVideo, onHangup, isHandRaised, onToggleHand 
}: {
    isMuted: boolean, isVideoOff: boolean, onToggleMute: () => void, onToggleVideo: () => void, onHangup: () => void, isHandRaised: boolean, onToggleHand: () => void
}) => {
    return (
        <div className="flex items-center justify-center gap-4 w-full h-full bg-[#202124] text-white p-4">
             <button onClick={onToggleMute} className={`p-4 rounded-full ${!isMuted ? 'bg-[#3c4043] hover:bg-[#434649]' : 'bg-[#ea4335] hover:bg-[#d93025]'} text-white transition-colors`}>
                {isMuted ? <MicOff size={24}/> : <Mic size={24}/>}
            </button>
            <button onClick={onToggleVideo} className={`p-4 rounded-full ${!isVideoOff ? 'bg-[#3c4043] hover:bg-[#434649]' : 'bg-[#ea4335] hover:bg-[#d93025]'} text-white transition-colors`}>
                {isVideoOff ? <VideoOff size={24}/> : <Video size={24}/>}
            </button>
            <button onClick={onToggleHand} className={`p-4 rounded-full ${isHandRaised ? 'bg-[#a8c7fa] text-[#0b57d0]' : 'bg-[#3c4043] hover:bg-[#434649] text-white'} transition-colors`}>
                <Hand size={24}/>
            </button>
            <button onClick={onHangup} className="p-4 rounded-full bg-[#ea4335] hover:bg-[#d93025] text-white transition-colors">
                <PhoneOffIcon size={24}/>
            </button>
        </div>
    );
};

// Helper Icon
const PhoneOffIcon = ({size}: {size: number}) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91"/><line x1="23" y1="1" x2="1" y2="23"/></svg>
);


const MeetingRoom: React.FC<{rohamSession?: RohamMeetingSession}> = ({rohamSession}) => {
  const { code: publicCode } = useParams<{ code: string }>();
  const code = rohamSession?.room ?? publicCode;
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isStealth = !rohamSession && searchParams.get('stealth') === 'true';
  const isUserAdmin = !rohamSession && (user?.role === UserRole.Admin || isStealth);

  // --- Use Custom Hook ---
  const {
      meetingState, setMeetingState,
      guestName, setGuestName,
      isHost, isMeetingLocked, knockingUsers,
      participants, messages,
      stream, remoteStreams,
      isMuted, isVideoOff, isScreenSharing, isHandRaised, isLocalSpeaking,
      myPermissions,
      mediaLoading, permissionError,
      devices, selectedAudioInput, setSelectedAudioInput, selectedVideoInput, setSelectedVideoInput, selectedAudioOutput, setSelectedAudioOutput,
      connectToRoom, getMedia, handleApplySettings,
      controls,
      connectionStatus,
      rtcLogs, 
      networkQualities,
      chatSettings,
      captions, isCaptionsEnabled, toggleCaptions
  } = useVideoMeeting(code, isStealth, rohamSession);

  // --- UI State ---
  const [showChat, setShowChat] = React.useState(false);
  const [showParticipants, setShowParticipants] = React.useState(false);
  const [showSettingsModal, setShowSettingsModal] = React.useState(false);
  const [showDetails, setShowDetails] = React.useState(false); // Meeting Details Popover
  const [inputMsg, setInputMsg] = React.useState('');
  const chatEndRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [timeLeft, setTimeLeft] = React.useState<number>(60 * 60);
  const [elapsedSeconds, setElapsedSeconds] = React.useState(0);
  const [showTimeWarning, setShowTimeWarning] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  // --- Picture-in-Picture (PiP) State ---
  const [pipWindow, setPipWindow] = React.useState<Window | null>(null);

  // --- PiP Logic ---
  const startPiP = React.useCallback(async () => {
    // Only attempt if supported and we are connected
    if (!('documentPictureInPicture' in window) || meetingState !== 'connected') return;
    
    // Check if already open
    if (pipWindow) return;

    try {
        // Request a new PiP window
        // @ts-ignore - Types might not be up to date for this API
        const win = await window.documentPictureInPicture.requestWindow({
            width: 300,
            height: 100,
        });

        // Copy styles from main window to PiP window
        [...document.styleSheets].forEach((styleSheet) => {
            try {
                const cssRules = [...styleSheet.cssRules].map((rule) => rule.cssText).join('');
                const style = document.createElement('style');
                style.textContent = cssRules;
                win.document.head.appendChild(style);
            } catch (e) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.type = styleSheet.type;
                link.media = styleSheet.media.toString(); // Convert MediaList to string
                link.href = styleSheet.href || '';
                win.document.head.appendChild(link);
            }
        });

        // Handle close
        win.addEventListener('pagehide', () => {
            setPipWindow(null);
        });

        setPipWindow(win);

    } catch (err) {
        console.error("Failed to open PiP window:", err);
    }
  }, [meetingState, pipWindow]);

  // Close PiP if we leave or stop sharing
  React.useEffect(() => {
     if (!isScreenSharing && pipWindow) {
         pipWindow.close();
         setPipWindow(null);
     }
  }, [isScreenSharing]);

  // Auto-open PiP when Screen Sharing starts (Must be triggered by user gesture usually, 
  // but since toggleScreenShare is a gesture, we try to hook into the effect or do it in the handler)
  // NOTE: Browser often blocks 'requestWindow' if not directly inside the click handler.
  // We will add a button or trigger it inside the `handleToggleScreenShare` wrapper below.


  // Timer Logic
  React.useEffect(() => {
      if (meetingState !== 'connected') return;
      const interval = setInterval(() => setElapsedSeconds(p => p + 1), 1000);
      return () => clearInterval(interval);
  }, [meetingState]);

  React.useEffect(() => {
      if (!rohamSession && user?.subscriptionTier !== SubscriptionTier.Premium && meetingState === 'connected') {
           const timer = setInterval(() => {
               setTimeLeft(p => {
                   if (p === 300) setShowTimeWarning(true);
                   if (p <= 1) { clearInterval(timer); controls.hangup(); }
                   return p - 1;
               });
           }, 1000);
           return () => clearInterval(timer);
      }
  }, [meetingState, user, controls, rohamSession]);

  React.useEffect(() => {
    if (showChat) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, showChat]);
  
  React.useEffect(() => {
      if (((!rohamSession && meetingState === 'setup') || showSettingsModal) && !mediaLoading) {
          const timeout = setTimeout(handleApplySettings, 500);
          return () => clearTimeout(timeout);
      }
  }, [selectedAudioInput, selectedVideoInput]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files.length > 0) {
          controls.uploadFile(e.target.files[0]);
      }
      if(fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownload = (fileName: string) => {
      const url = `${api.defaults.baseURL}/files/download/${fileName}`;
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const formatFileSize = (bytes: number) => {
      if (bytes < 1024) return bytes + ' B';
      else if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
      else return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const formatElapsedTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const copyJoiningInfo = () => {
      const link = `${window.location.origin}/${code}`;
      navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  };

  // Wrapper for screen share to potentially trigger PiP
  const handleScreenShareWrapper = async () => {
      await controls.toggleScreenShare();
      // If we are STARTING share (i.e. currently false), try to open PiP
      if (!isScreenSharing && 'documentPictureInPicture' in window) {
           // We need a small delay or check to ensure share started? 
           // actually requestWindow must be in the click event.
           // So we call startPiP immediately.
           startPiP();
      }
  };

  const getStatusIcon = (id: string) => {
      const status = connectionStatus[id];
      if (id === 'me') return null;
      switch (status) {
          case 'connected': return <div className="flex items-center gap-1 bg-green-900/50 text-green-400 text-[10px] px-1.5 py-0.5 rounded-full"><SignalHigh size={12}/> <span>OK</span></div>;
          case 'checking': return <div className="flex items-center gap-1 bg-yellow-900/50 text-yellow-400 text-[10px] px-1.5 py-0.5 rounded-full"><Loader2 size={12} className="animate-spin"/> <span>Connecting</span></div>;
          case 'failed': return <div className="flex items-center gap-1 bg-red-900/50 text-red-400 text-[10px] px-1.5 py-0.5 rounded-full"><AlertCircle size={12}/> <span>Blocked</span></div>;
          case 'disconnected': return <div className="flex items-center gap-1 bg-gray-900/50 text-gray-400 text-[10px] px-1.5 py-0.5 rounded-full"><SignalLow size={12}/> <span>Lost</span></div>;
          default: return null;
      }
  };

  const getNetworkStatus = (id: string) => {
      if (id === 'me') return <span className="text-green-500 text-xs flex items-center gap-1"><SignalHigh size={12}/> Excellent (You)</span>;
      const connState = connectionStatus[id];
      const netQuality = networkQualities[id];
      if (connState !== 'connected' && connState !== 'completed') {
           if(connState === 'checking') return <span className="text-yellow-500 text-xs flex items-center gap-1"><Loader2 size={12} className="animate-spin"/> Connecting...</span>;
           if(connState === 'failed') return <span className="text-red-500 text-xs flex items-center gap-1"><AlertCircle size={12}/> Failed</span>;
           return <span className="text-gray-500 text-xs flex items-center gap-1">Waiting...</span>;
      }
      switch(netQuality) {
          case 'excellent': return <span className="text-green-500 text-xs flex items-center gap-1"><SignalHigh size={12}/> Excellent</span>;
          case 'good': return <span className="text-yellow-400 text-xs flex items-center gap-1"><Wifi size={12}/> Good</span>;
          case 'poor': return <span className="text-red-500 text-xs flex items-center gap-1"><SignalLow size={12}/> Poor</span>;
          default: return <span className="text-green-500 text-xs flex items-center gap-1"><SignalHigh size={12}/> Connected</span>;
      }
  };

  const myParticipant = { 
      id: 'me', 
      name: (guestName || "You") + (isStealth ? " (Ghost)" : ""), 
      isMuted, 
      isVideoOff, 
      isScreenSharing, 
      isHandRaised, 
      isSpeaking: isLocalSpeaking, 
      avatarUrl: user ? generateAvatar(user.fullName) : undefined,
      ...myPermissions
  };
  
  const allParticipants = isStealth ? [...participants] : [myParticipant, ...participants];
  const activePresenter = allParticipants.find(p => p.isScreenSharing);
  const isSomeonePresenting = !!activePresenter;
  const count = allParticipants.length;

  let gridClass = 'grid-cols-1'; 
  if (count === 2) gridClass = 'grid-rows-2 sm:grid-rows-1 sm:grid-cols-2'; 
  else if (count >= 3 && count <= 4) gridClass = 'grid-cols-2 grid-rows-2'; 
  else if (count >= 5 && count <= 6) gridClass = 'grid-cols-2 sm:grid-cols-3';
  else if (count >= 7) gridClass = 'grid-cols-2 sm:grid-cols-4';

  const renderSetupScreen = () => (
      <div className="h-screen w-full bg-[#202124] flex flex-col items-center justify-center p-4 relative">
         <div className="w-full max-w-5xl flex flex-col md:flex-row gap-8 items-center justify-center">
             <div className="relative w-full max-w-2xl aspect-video bg-[#202124] rounded-lg overflow-hidden shadow-2xl border border-[#3c4043] group">
                {mediaLoading ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#3c4043]">
                        <Loader2 className="w-12 h-12 text-[#8ab4f8] animate-spin mb-3"/>
                        <span className="text-gray-300 font-medium">Getting ready...</span>
                    </div>
                ) : permissionError ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-[#202124] text-center p-4">
                        <VideoOff className="w-12 h-12 text-red-500 mb-3"/>
                        <h3 className="text-white font-medium mb-1">Camera/Mic Blocked</h3>
                        <p className="text-gray-400 text-sm max-w-xs">Please allow access in your browser address bar to join the meeting.</p>
                        <button onClick={()=>getMedia(true)} className="mt-4 px-4 py-2 bg-[#303134] text-blue-400 rounded hover:bg-[#3c4043] text-sm">Retry</button>
                    </div>
                ) : (
                    <div className="w-full h-full">
                       <VideoTile participant={myParticipant} isSelf={true} stream={stream} />
                    </div>
                )}
                {!mediaLoading && !permissionError && !isStealth && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-4 z-20">
                        <button onClick={controls.toggleMute} className={`p-4 rounded-full shadow-lg transition-all ${!isMuted ? 'bg-[#3c4043] hover:bg-[#434649] text-white' : 'bg-[#ea4335] text-white hover:bg-[#d93025]'}`}>
                            {isMuted ? <MicOff size={24}/> : <Mic size={24}/>}
                        </button>
                        <button onClick={controls.toggleVideo} className={`p-4 rounded-full shadow-lg transition-all ${!isVideoOff ? 'bg-[#3c4043] hover:bg-[#434649] text-white' : 'bg-[#ea4335] text-white hover:bg-[#d93025]'}`}>
                            {isVideoOff ? <VideoOff size={24}/> : <Video size={24}/>}
                        </button>
                    </div>
                )}
                <div className="absolute top-4 right-4 z-20">
                     <button onClick={() => setShowSettingsModal(true)} className="bg-[#303134]/80 p-2 rounded-full hover:bg-[#3c4043] text-white transition-colors border border-gray-600 backdrop-blur-sm">
                         <Settings size={20} />
                     </button>
                </div>
             </div>
             <div className="flex flex-col items-center md:items-start space-y-6 max-w-sm w-full">
                <div className="text-center md:text-left space-y-2">
                    <h2 className="text-2xl sm:text-3xl font-normal text-white">{rohamSession ? "ورود به جلسه رهام" : isStealth ? "Ready to spy?" : "Ready to join?"}</h2>
                    <p className="text-gray-400 text-sm">{rohamSession ? rohamSession.name : "No one else is here yet"}</p>
                </div>
                <div className="flex flex-col gap-3 w-full">
                    <button onClick={connectToRoom} disabled={mediaLoading || (permissionError && !isStealth)} className={`px-8 py-3 rounded-full font-medium transition-all shadow-lg transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${isStealth ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-[#8ab4f8] hover:bg-[#aecbfa] text-[#202124]'}`}>
                        {rohamSession ? (mediaLoading ? "در حال آماده‌سازی…" : "ورود به جلسه") : mediaLoading ? "Initializing..." : (isStealth ? "Join Stealth Mode" : "Join now")}
                    </button>
                    {!isStealth && (
                         <button onClick={() => setShowSettingsModal(true)} className="flex items-center justify-center gap-2 text-[#8ab4f8] hover:bg-[#8ab4f8]/10 py-2 rounded-full font-medium transition-colors border border-[#5f6368]">
                             <MonitorUp size={18} /> {rohamSession ? "بررسی صدا و تصویر" : "Check audio & video"}
                         </button>
                    )}
                </div>
             </div>
         </div>
      </div>
  );

  if (meetingState === 'guest-entry') {
      return (
          <div className="h-screen w-full bg-[#202124] flex flex-col items-center justify-center p-4">
              <div className="bg-[#303134] p-8 rounded-lg max-w-md w-full border border-gray-600 shadow-xl text-center">
                  <h2 className="text-2xl text-white mb-6">What's your name?</h2>
                  <input type="text" placeholder="Your Name" className="w-full bg-[#202124] border border-gray-500 rounded p-3 text-white mb-4 focus:border-blue-500 outline-none" value={guestName} onChange={e => setGuestName(e.target.value)} />
                  <button onClick={() => guestName.trim() && setMeetingState('setup')} className="w-full bg-[#8ab4f8] text-[#202124] py-2 rounded font-medium hover:bg-[#aecbfa]" disabled={!guestName.trim()}>Continue</button>
              </div>
          </div>
      );
  }

  if (meetingState === 'setup') {
      return (
          <>
            {renderSetupScreen()}
            <DeviceSettingsModal 
                isOpen={showSettingsModal} onClose={() => setShowSettingsModal(false)}
                devices={devices}
                selectedAudioInput={selectedAudioInput} setSelectedAudioInput={setSelectedAudioInput}
                selectedVideoInput={selectedVideoInput} setSelectedVideoInput={setSelectedVideoInput}
                selectedAudioOutput={selectedAudioOutput} setSelectedAudioOutput={setSelectedAudioOutput}
            />
          </>
      );
  }

  if (rohamSession && ['knocking', 'joining', 'error', 'locked', 'kicked'].includes(meetingState)) {
      const status = meetingState === 'knocking' ? 'در انتظار پذیرش دبیر جلسه…' : meetingState === 'joining' ? 'در حال ورود…' : 'ارتباط جلسه قطع شد. برای ورود دوباره به رهام برگردید.';
      return <main dir="rtl" className="h-screen bg-[#202124] flex items-center justify-center flex-col gap-4 text-white"><p role="status">{status}</p><a href="https://roham.ripfo.ir/" className="text-blue-300 underline">بازگشت به رهام</a></main>;
  }
  if (meetingState === 'knocking') return <div className="h-screen bg-[#202124] flex items-center justify-center text-white flex-col gap-4"><Loader2 className="w-12 h-12 animate-spin text-blue-400"/><p>Waiting for host to let you in...</p></div>;
  if (meetingState === 'joining') return <div className="h-screen bg-[#202124] flex items-center justify-center text-white"><Loader2 className="animate-spin mr-2"/> Joining...</div>;
  if (meetingState === 'error') return <div className="h-screen bg-[#202124] flex items-center justify-center text-red-500">Connection Failed</div>;
  if (meetingState === 'locked' || meetingState === 'kicked') return <div className="h-screen bg-[#202124] flex items-center justify-center text-white flex-col gap-4"><Ban className="w-12 h-12 text-red-500"/> <p>{meetingState === 'locked' ? 'Meeting Locked' : 'You were removed'}</p> <button onClick={()=>rohamSession ? location.assign('https://roham.ripfo.ir/') : navigate('/')} className="bg-blue-600 px-4 py-2 rounded">Home</button></div>;

  const isChatDisabledForMe = chatSettings.isChatDisabled && !isHost && !isUserAdmin;

  return (
    <div className="flex flex-col h-screen w-full bg-[#202124] text-white overflow-hidden relative">
      
      {/* --- PiP Portal --- */}
      {pipWindow && createPortal(
          <MiniControlPanel 
              isMuted={isMuted} 
              isVideoOff={isVideoOff}
              onToggleMute={controls.toggleMute}
              onToggleVideo={controls.toggleVideo}
              onHangup={controls.hangup}
              isHandRaised={isHandRaised}
              onToggleHand={controls.toggleHand}
          />,
          pipWindow.document.body
      )}

      {isUserAdmin && (
          <AdminControls 
             onTerminateMeeting={() => controls.admin.terminate(code!)}
             onMuteAll={controls.admin.muteAll}
             onKickUser={controls.admin.kickUser}
             onTogglePermission={(uid, type) => {
                 const p = participants.find(part => part.id === uid);
                 if (!p) return;
                 let newAudio = p.canAudio; let newVideo = p.canVideo; let newShare = p.canScreenShare;
                 if(type === 'audio') newAudio = !p.canAudio;
                 if(type === 'video') newVideo = !p.canVideo;
                 if(type === 'share') newShare = !p.canScreenShare;
                 controls.hubConnection?.invoke("UpdateUserPermissions", uid, newAudio, newVideo, newShare);
             }}
             onUpdateSettings={controls.admin.updateSettings} 
             participants={allParticipants}
             currentSettings={chatSettings} 
          />
      )}
      
      <DeviceSettingsModal 
        isOpen={showSettingsModal} onClose={() => setShowSettingsModal(false)}
        devices={devices}
        selectedAudioInput={selectedAudioInput} setSelectedAudioInput={setSelectedAudioInput}
        selectedVideoInput={selectedVideoInput} setSelectedVideoInput={setSelectedVideoInput}
        selectedAudioOutput={selectedAudioOutput} setSelectedAudioOutput={setSelectedAudioOutput}
      />

      {showTimeWarning && <div className="absolute top-16 sm:top-4 left-1/2 -translate-x-1/2 bg-yellow-600 px-4 py-2 rounded-full z-50 flex items-center gap-2 animate-bounce"><Clock size={16}/> <span>5 minutes remaining</span></div>}

      {/* --- Meeting Details Popover --- */}
      {showDetails && (
          <div className="absolute bottom-20 right-4 sm:right-auto sm:left-6 z-50 animate-fade-in origin-bottom-left">
              <div className="bg-white text-[#202124] rounded-lg shadow-xl w-80 overflow-hidden">
                  <div className="p-4 flex justify-between items-center border-b border-gray-200">
                      <h3 className="font-google text-lg">Joining info</h3>
                      <button onClick={() => setShowDetails(false)} className="text-gray-500 hover:bg-gray-100 p-1 rounded-full"><X size={20}/></button>
                  </div>
                  <div className="p-4">
                      <p className="text-sm text-gray-500 font-medium mb-1">Meeting link</p>
                      <div className="text-sm text-gray-700 mb-3 break-all bg-gray-100 p-2 rounded select-all">
                          {window.location.origin}/{code}
                      </div>
                      <button 
                          onClick={copyJoiningInfo} 
                          className="flex items-center gap-2 text-[#1a73e8] text-sm font-medium hover:bg-blue-50 px-3 py-2 rounded w-full justify-center transition-colors"
                      >
                          {copied ? <Check size={18}/> : <Copy size={18}/>}
                          {copied ? "Copied joining info" : "Copy joining info"}
                      </button>
                      
                      <div className="border-t border-gray-200 mt-4 pt-3">
                          <p className="text-xs text-gray-400">
                              Meeting Code: <span className="text-gray-600 font-mono select-all">{code}</span>
                          </p>
                      </div>
                  </div>
              </div>
          </div>
      )}

      {/* --- Knocking Users Notification --- */}
      {isHost && knockingUsers.length > 0 && (
          <div className="absolute top-4 left-4 z-[60] bg-[#303134] rounded-lg shadow-2xl border border-gray-600 w-80 overflow-hidden animate-slide-up">
              <div className="bg-[#202124] px-4 py-3 border-b border-gray-700 flex justify-between items-center">
                  <span className="font-medium text-sm flex items-center gap-2"><UserPlus size={16}/> Someone wants to join</span>
                  <span className="bg-blue-900/50 text-blue-200 text-xs px-2 py-0.5 rounded-full">{knockingUsers.length}</span>
              </div>
              <div className="max-h-60 overflow-y-auto">
                  {knockingUsers.map(k => (
                      <div key={k.connectionId} className="p-4 border-b border-gray-700 last:border-0 flex flex-col gap-3">
                          <div className="flex items-center gap-3">
                              <img src={k.avatarUrl || generateAvatar(k.name)} className="w-10 h-10 rounded-full" alt={k.name}/>
                              <div>
                                  <p className="font-medium text-sm text-white">{k.name}</p>
                                  <p className="text-xs text-gray-400">is waiting to join...</p>
                              </div>
                          </div>
                          <div className="flex gap-2 justify-end">
                              <button onClick={() => controls.admin.deny(k.connectionId)} className="px-4 py-1.5 text-red-400 hover:bg-red-900/20 rounded text-sm font-medium transition-colors">Deny</button>
                              <button onClick={() => controls.admin.admit(k.connectionId)} className="px-4 py-1.5 bg-[#8ab4f8] text-[#202124] hover:bg-[#aecbfa] rounded text-sm font-medium transition-colors">Admit</button>
                          </div>
                      </div>
                  ))}
              </div>
          </div>
      )}

      <div className="flex flex-1 overflow-hidden relative w-full">
          {/* --- Captions Overlay --- */}
          {captions.length > 0 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 w-full max-w-3xl px-4 pointer-events-none">
                  {captions.map((c) => (
                      <div key={c.id} className="bg-black/60 backdrop-blur-sm px-4 py-2 rounded-lg text-white animate-fade-in flex items-center gap-3 shadow-lg">
                          <img src={c.avatarUrl || generateAvatar(c.senderName)} className="w-6 h-6 rounded-full" />
                          <div className="flex flex-col">
                              <span className="text-[10px] text-gray-300 font-bold">{c.senderName}</span>
                              <span className="text-sm font-medium">{c.text}</span>
                          </div>
                      </div>
                  ))}
              </div>
          )}

          {/* ... (Video Grid Logic - Unchanged) ... */}
          <div className={`flex-1 overflow-hidden flex flex-col items-center justify-center transition-all duration-300 relative`}>
              {isSomeonePresenting ? (
                  <div className="flex flex-col sm:flex-row w-full h-full relative">
                      <div className="flex-1 bg-[#171717] flex items-center justify-center p-0 sm:p-2">
                           <div className="w-full h-full sm:max-w-6xl flex items-center justify-center relative">
                                <VideoTile participant={activePresenter!} isSelf={activePresenter!.id === 'me'} stream={activePresenter!.id === 'me' ? stream : remoteStreams.current.get(activePresenter!.id)} />
                                <div className="absolute top-2 left-2 z-20">{getStatusIcon(activePresenter!.id)}</div>
                           </div>
                      </div>
                      {!(showChat || showParticipants) && (
                          <div className="flex sm:flex-col h-24 sm:h-auto sm:w-64 bg-[#202124] sm:border-l border-gray-700 p-2 gap-2 overflow-x-auto sm:overflow-y-auto shrink-0">
                              {allParticipants.filter(p => p.id !== activePresenter!.id).map(p => (
                                  <div key={p.id} className="h-full w-32 sm:w-full sm:h-40 bg-[#3c4043] rounded-lg overflow-hidden shrink-0 relative">
                                      <VideoTile participant={p} isSelf={p.id === 'me'} stream={p.id === 'me' ? stream : remoteStreams.current.get(p.id)} />
                                      <div className="absolute top-2 left-2 z-20">{getStatusIcon(p.id)}</div>
                                  </div>
                              ))}
                          </div>
                      )}
                  </div>
              ) : (
                  <div className="p-2 sm:p-4 w-full h-full overflow-y-auto flex items-center justify-center">
                    <div className={`grid gap-2 sm:gap-4 w-full h-full content-center justify-center ${gridClass}`} style={{ maxHeight: 'calc(100vh - 80px)' }}>
                        {allParticipants.map(p => (
                            <div key={p.id} className="relative w-full h-full min-h-0 bg-[#3c4043] rounded-lg sm:rounded-xl overflow-hidden shadow-md border border-[#3c4043]">
                                <VideoTile participant={p} isSelf={p.id === 'me'} stream={p.id === 'me' ? stream : remoteStreams.current.get(p.id)} />
                                <div className="absolute top-2 left-2 z-20">{getStatusIcon(p.id)}</div>
                            </div>
                        ))}
                    </div>
                  </div>
              )}
          </div>

          {(showChat || showParticipants) && (
              <div className="absolute inset-0 sm:relative sm:inset-auto sm:w-80 bg-[#202124] sm:border-l border-gray-700 z-50 flex flex-col h-full shadow-2xl animate-in slide-in-from-bottom sm:slide-in-from-right duration-300">
                  <div className="h-14 flex items-center justify-between px-4 border-b border-gray-700">
                      <div className="flex gap-4">
                           <button onClick={() => {setShowChat(true); setShowParticipants(false)}} className={`text-sm font-medium pb-4 pt-4 border-b-2 ${showChat ? 'border-blue-400 text-blue-400' : 'border-transparent text-gray-400'}`}>Messages</button>
                           <button onClick={() => {setShowChat(false); setShowParticipants(true)}} className={`text-sm font-medium pb-4 pt-4 border-b-2 ${showParticipants ? 'border-blue-400 text-blue-400' : 'border-transparent text-gray-400'}`}>People ({allParticipants.length})</button>
                      </div>
                      <button onClick={() => {setShowChat(false); setShowParticipants(false);}}><X className="text-gray-400 hover:text-white"/></button>
                  </div>
                  
                  {showChat && (
                      <div className="flex-1 flex flex-col overflow-hidden">
                          {/* Chat Messages */}
                          <div className="flex-1 overflow-y-auto p-4 space-y-3">
                              {/* Notice if chat disabled */}
                              {isChatDisabledForMe && (
                                  <div className="bg-yellow-900/30 border border-yellow-700/50 p-3 rounded-lg flex items-center gap-2 text-xs text-yellow-200">
                                      <Lock size={14}/> Host has disabled chat.
                                  </div>
                              )}
                              
                              {messages.map((m,i) => (
                                  <div key={i} className={`flex flex-col ${m.type === 'system' ? 'items-center' : (m.isMe ? 'items-end' : 'items-start')}`}>
                                      {m.type === 'system' ? (
                                          <span className="text-[10px] bg-gray-700 text-gray-300 px-2 py-1 rounded-full my-1">{m.text}</span>
                                      ) : (
                                        <>
                                          <div className="flex items-baseline gap-2 text-xs text-gray-400 mb-1">
                                              <span className="font-bold text-gray-300">{m.sender}</span>
                                              <span>{m.time}</span>
                                          </div>
                                          
                                          {m.type === 'file' && m.fileData ? (
                                               <div className={`flex flex-col gap-2 px-3 py-2 rounded-lg text-sm border ${m.isMe ? 'bg-[#8ab4f8] text-[#202124] border-[#8ab4f8]' : 'bg-[#3c4043] text-white border-gray-600'}`}>
                                                   <div className="flex items-center gap-2">
                                                       <div className={`p-2 rounded-full ${m.isMe ? 'bg-white/30' : 'bg-black/30'}`}>
                                                            <FileIcon size={20}/>
                                                       </div>
                                                       <div className="flex flex-col overflow-hidden">
                                                            <span className="font-medium truncate max-w-[150px]">{m.fileData.fileName}</span>
                                                            <span className="text-xs opacity-70">{formatFileSize(m.fileData.fileSize)}</span>
                                                       </div>
                                                   </div>
                                                   <button 
                                                       onClick={() => handleDownload(m.fileData!.fileId)}
                                                       className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded text-xs font-medium transition-colors ${m.isMe ? 'bg-[#202124] text-white hover:bg-black' : 'bg-[#8ab4f8] text-[#202124] hover:bg-[#aecbfa]'}`}
                                                   >
                                                       <Download size={14}/> Download
                                                   </button>
                                               </div>
                                          ) : (
                                               <div className={`px-3 py-2 rounded-lg text-sm ${m.isMe ? 'bg-[#8ab4f8] text-[#202124]' : 'bg-[#3c4043] text-white'}`}>{m.text}</div>
                                          )}
                                        </>
                                      )}
                                  </div>
                              ))}
                              <div ref={chatEndRef}/>
                          </div>

                          {/* Chat Input */}
                          <form onSubmit={(e) => { e.preventDefault(); controls.sendMessage(inputMsg); setInputMsg(''); }} className="p-3 border-t border-gray-700 bg-[#202124]">
                             <div className="relative flex items-center gap-2">
                                 <input 
                                     type="text" 
                                     value={inputMsg} 
                                     onChange={e=>setInputMsg(e.target.value)} 
                                     placeholder={isChatDisabledForMe ? "Chat disabled by host" : "Send a message..."}
                                     className="flex-1 bg-[#3c4043] rounded-full py-3 pl-4 pr-10 text-sm focus:outline-none focus:ring-1 focus:ring-[#8ab4f8] text-white disabled:opacity-50 disabled:cursor-not-allowed"
                                     disabled={isChatDisabledForMe}
                                 />
                                 
                                 <input 
                                     type="file" 
                                     ref={fileInputRef} 
                                     onChange={handleFileSelect} 
                                     className="hidden" 
                                 />
                                 <button 
                                     type="button"
                                     onClick={() => fileInputRef.current?.click()}
                                     className="bg-[#3c4043] hover:bg-gray-600 rounded-full p-2.5 text-gray-400 hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                     title="Attach file (Max 20MB)"
                                     disabled={isChatDisabledForMe}
                                 >
                                     <Paperclip size={18} />
                                 </button>

                                 <button type="submit" disabled={!inputMsg.trim() || isChatDisabledForMe} className="bg-[#3c4043] hover:bg-gray-600 rounded-full p-2.5 text-[#8ab4f8] transition-colors disabled:opacity-50"><Send size={18}/></button>
                             </div>
                             {chatSettings.chatDelay > 0 && !isChatDisabledForMe && (
                                 <div className="text-[10px] text-gray-500 mt-1 flex items-center gap-1 justify-end px-2">
                                     <Clock size={10}/> Slow Mode: {chatSettings.chatDelay}s delay
                                 </div>
                             )}
                          </form>
                      </div>
                  )}

                  {showParticipants && (
                      <div className="flex-1 flex flex-col overflow-hidden">
                        <div className="flex-1 overflow-y-auto p-4">
                          {isHost && (
                              <div className="flex gap-2 mb-4 pb-4 border-b border-gray-700">
                                  <button onClick={controls.admin.muteAll} className="flex-1 bg-red-900/40 text-red-200 text-xs py-3 rounded hover:bg-red-900/60">Mute All</button>
                                  <button onClick={controls.admin.toggleLock} className={`flex-1 text-xs py-3 rounded flex items-center justify-center gap-1 ${isMeetingLocked ? 'bg-orange-700 text-white' : 'bg-gray-700'}`}>
                                      <Lock size={12}/> {isMeetingLocked ? "Locked" : "Lock"}
                                  </button>
                              </div>
                          )}
                          <div className="space-y-4">
                              {allParticipants.map(p => (
                                  <div key={p.id} className="flex items-center gap-3 bg-[#202124] p-2 rounded hover:bg-[#303134]">
                                      <img src={p.avatarUrl || generateAvatar(p.name)} className="w-10 h-10 rounded-full" alt=""/>
                                      <div className="flex-1 text-sm font-medium flex flex-col justify-center">
                                          <div className="flex items-center gap-1">
                                            {p.name}
                                          </div>
                                          <div className="mt-1">
                                             {getNetworkStatus(p.id)}
                                          </div>
                                      </div>
                                      <div className="flex gap-2 items-center">
                                          {!p.canAudio && <MicOff size={14} className="text-red-500" />}
                                          {!p.canVideo && <VideoOff size={14} className="text-red-500" />}
                                          {isHost && p.id !== 'me' && (
                                              <button onClick={() => controls.admin.kickUser(p.id)} className="text-red-400 hover:bg-red-900/40 p-1 rounded ml-1"><UserX size={14}/></button>
                                          )}
                                      </div>
                                  </div>
                              ))}
                          </div>
                        </div>
                        {/* Removed Logs UI as requested */}
                      </div>
                  )}
              </div>
          )}
      </div>

      {!isStealth && (
          <MeetingControls 
            isMuted={isMuted} isVideoOff={isVideoOff} 
            onToggleMute={controls.toggleMute} onToggleVideo={controls.toggleVideo}
            onHangup={controls.hangup} 
            showChat={showChat} onToggleChat={() => { setShowChat(!showChat); setShowParticipants(false); setShowDetails(false); }}
            showParticipants={showParticipants} onToggleParticipants={() => { setShowParticipants(!showParticipants); setShowChat(false); setShowDetails(false); }}
            onToggleScreenShare={handleScreenShareWrapper} isScreenSharing={isScreenSharing} 
            onToggleHand={controls.toggleHand} isHandRaised={isHandRaised}
            onToggleCaptions={toggleCaptions} isCaptionsEnabled={isCaptionsEnabled}
            onOpenSettings={() => setShowSettingsModal(true)} 
            onToggleDetails={() => { setShowDetails(!showDetails); setShowChat(false); setShowParticipants(false); }}
            showDetails={showDetails}
            participantCount={allParticipants.length}
            code={code} elapsedTime={formatElapsedTime(elapsedSeconds)} permissions={myPermissions}
          />
      )}
    </div>
  );
};

export default MeetingRoom;