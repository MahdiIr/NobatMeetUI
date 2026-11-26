import * as React from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, MonitorUp, MessageSquare, Users, Hand, Settings, Lock, AlertCircle, MessageSquareText } from 'lucide-react';

interface MeetingControlsProps {
  isMuted: boolean;
  isVideoOff: boolean;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onHangup: () => void;
  onToggleChat: () => void;
  showChat: boolean;
  onToggleParticipants: () => void;
  showParticipants: boolean;
  onToggleScreenShare: () => void;
  isScreenSharing: boolean;
  onToggleHand: () => void;
  isHandRaised: boolean;
  onToggleCaptions: () => void;
  isCaptionsEnabled: boolean;
  onOpenSettings: () => void;
  onToggleDetails: () => void; 
  showDetails: boolean;       
  participantCount: number;   
  code?: string;
  elapsedTime?: string;
  permissions: {
    canAudio: boolean;
    canVideo: boolean;
    canScreenShare: boolean;
  };
}

const MeetingControls: React.FC<MeetingControlsProps> = ({
  isMuted,
  isVideoOff,
  onToggleMute,
  onToggleVideo,
  onHangup,
  onToggleChat,
  showChat,
  onToggleParticipants,
  showParticipants,
  onToggleScreenShare,
  isScreenSharing,
  onToggleHand,
  isHandRaised,
  onToggleCaptions,
  isCaptionsEnabled,
  onOpenSettings,
  onToggleDetails,
  showDetails,
  participantCount,
  code,
  elapsedTime,
  permissions
}) => {
  const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="h-16 sm:h-20 bg-[#202124] sm:bg-[#202124] flex items-center justify-between px-2 sm:px-6 z-50 shrink-0 mb-0 sm:mb-2 border-t sm:border-t-0 border-gray-800 sm:border-none shadow-lg">
      
      {/* Left: Time & Code (Desktop Only) */}
      <div className="hidden md:flex items-center gap-4 text-white min-w-[250px] select-none">
        <span className="text-sm font-medium tracking-wide">{currentTime}</span>
        <span className="text-gray-400 text-lg font-light">|</span>
        
        {elapsedTime && (
            <>
                <span className="text-gray-300 font-mono text-sm bg-[#3c4043] px-2 py-0.5 rounded text-xs">{elapsedTime}</span>
                <span className="text-gray-400 text-lg font-light">|</span>
            </>
        )}
        
        <span className="text-[#e8eaed] text-base font-medium tracking-normal truncate max-w-[150px]" title={code}>{code || "Meeting"}</span>
      </div>

      {/* Center: Main Controls (Scrollable on mobile) */}
      <div className="flex items-center gap-2 sm:gap-4 justify-start sm:justify-center flex-1 w-full overflow-x-auto no-scrollbar mask-gradient-sides">
        <ControlBtn
          isActive={!isMuted}
          onClick={onToggleMute}
          disabled={!permissions.canAudio}
          activeIcon={<Mic size={20} />}
          inactiveIcon={!permissions.canAudio ? <Lock size={18} className="text-gray-400" /> : <MicOff size={20} />}
          activeClass="bg-[#3c4043] hover:bg-[#434649] text-white"
          inactiveClass={!permissions.canAudio ? "bg-[#202124] border border-gray-600 cursor-not-allowed opacity-50" : "bg-[#ea4335] hover:bg-[#d93025] text-white ring-0 shadow-[0_0_10px_rgba(234,67,53,0.4)]"}
          tooltip={!permissions.canAudio ? "Microphone disabled by host" : (isMuted ? "Turn on microphone" : "Turn off microphone")}
          className="shrink-0"
        />
        
        <ControlBtn
          isActive={!isVideoOff}
          onClick={onToggleVideo}
          disabled={!permissions.canVideo}
          activeIcon={<Video size={20} />}
          inactiveIcon={!permissions.canVideo ? <Lock size={18} className="text-gray-400" /> : <VideoOff size={20} />}
          activeClass="bg-[#3c4043] hover:bg-[#434649] text-white"
          inactiveClass={!permissions.canVideo ? "bg-[#202124] border border-gray-600 cursor-not-allowed opacity-50" : "bg-[#ea4335] hover:bg-[#d93025] text-white ring-0 shadow-[0_0_10px_rgba(234,67,53,0.4)]"}
          tooltip={!permissions.canVideo ? "Camera disabled by host" : (isVideoOff ? "Turn on camera" : "Turn off camera")}
           className="shrink-0"
        />

        <ControlBtn 
            isActive={isCaptionsEnabled}
            onClick={onToggleCaptions}
            activeIcon={<MessageSquareText size={20} />}
            inactiveIcon={<MessageSquareText size={20} />}
            activeClass="bg-[#a8c7fa] text-[#0b57d0] shadow-[0_0_10px_rgba(168,199,250,0.4)]"
            inactiveClass="bg-[#3c4043] hover:bg-[#434649] text-white"
            tooltip={isCaptionsEnabled ? "Turn off captions" : "Turn on captions"}
            className="hidden sm:flex shrink-0"
         />

         <ControlBtn 
            isActive={isHandRaised}
            onClick={onToggleHand}
            activeIcon={<Hand size={20} />}
            inactiveIcon={<Hand size={20} />}
            activeClass="bg-[#a8c7fa] text-[#0b57d0] shadow-[0_0_10px_rgba(168,199,250,0.4)]"
            inactiveClass="bg-[#3c4043] hover:bg-[#434649] text-white"
            tooltip={isHandRaised ? "Lower hand" : "Raise hand"}
            className="shrink-0"
         />

         <ControlBtn 
            isActive={isScreenSharing}
            onClick={onToggleScreenShare}
            disabled={!permissions.canScreenShare}
            activeIcon={<MonitorUp size={20} />}
            inactiveIcon={!permissions.canScreenShare ? <Lock size={18} className="text-gray-400"/> : <MonitorUp size={20} />}
            activeClass="bg-[#a8c7fa] text-[#0b57d0] shadow-[0_0_10px_rgba(168,199,250,0.4)]"
            inactiveClass={!permissions.canScreenShare ? "bg-[#202124] border border-gray-600 cursor-not-allowed opacity-50" : "bg-[#3c4043] hover:bg-[#434649] text-white"}
            tooltip={!permissions.canScreenShare ? "Screen sharing disabled by host" : (isScreenSharing ? "Stop presenting" : "Present now")}
            className="hidden md:flex shrink-0"
         />

        <ControlBtn
            isActive={showChat}
            onClick={onToggleChat}
            activeIcon={<MessageSquare size={20} fill="currentColor" />}
            inactiveIcon={<MessageSquare size={20} />}
            activeClass="bg-[#a8c7fa] text-[#0b57d0]"
            inactiveClass="bg-[#3c4043] hover:bg-[#434649] text-white"
            tooltip="Chat"
            className="sm:hidden shrink-0"
        />

        <ControlBtn
          isActive={showParticipants}
          onClick={onToggleParticipants}
          activeIcon={<div className="flex items-center gap-1"><Users size={20} fill="currentColor" /><span className="text-xs font-bold">{participantCount}</span></div>}
          inactiveIcon={<div className="flex items-center gap-1"><Users size={20} /><span className="text-xs font-bold">{participantCount}</span></div>}
          activeClass="bg-[#a8c7fa] text-[#0b57d0]"
          inactiveClass="bg-[#3c4043] hover:bg-[#434649] text-white"
          tooltip="Show participants"
          className="sm:hidden shrink-0 w-12 sm:w-14" // Slightly wider for count
        />

        <div className="flex items-center shrink-0">
            <ControlBtn
                isActive={false}
                onClick={onOpenSettings}
                activeIcon={<Settings size={20} />}
                inactiveIcon={<Settings size={20} />}
                activeClass=""
                inactiveClass="bg-[#3c4043] hover:bg-[#434649] text-white"
                tooltip="Settings"
                className="mx-1 shrink-0"
            />
        </div>

        <button 
          onClick={onHangup}
          className="h-10 sm:h-11 w-14 sm:w-16 rounded-full bg-[#ea4335] hover:bg-[#d93025] text-white transition-all hover:shadow-[0_0_15px_rgba(234,67,53,0.5)] ml-2 flex items-center justify-center shrink-0"
          title="Leave call"
        >
          <PhoneOff size={22} fill="currentColor" />
        </button>
      </div>

      {/* Right: Info / Chat (Desktop) */}
      <div className="hidden sm:flex items-center gap-1 sm:gap-3 justify-end min-w-0 sm:min-w-[250px]">
        {/* Changed Info to AlertCircle (Exclamation) */}
        <button 
            onClick={onToggleDetails}
            className={`p-3 rounded-full transition-colors hidden sm:block ${showDetails ? 'bg-[#a8c7fa] text-[#0b57d0]' : 'hover:bg-[#3c4043] text-white'}`} 
            title="Meeting details"
        >
            <AlertCircle size={22} strokeWidth={1.5} />
        </button>
        
        <ControlBtn
          isActive={showParticipants}
          onClick={onToggleParticipants}
          activeIcon={<div className="flex items-center gap-1"><Users size={20} fill="currentColor" /><span className="text-xs font-bold">{participantCount}</span></div>}
          inactiveIcon={<div className="flex items-center gap-1"><Users size={20} /><span className="text-xs font-bold">{participantCount}</span></div>}
          activeClass="bg-[#a8c7fa] text-[#0b57d0]"
          inactiveClass="bg-transparent hover:bg-[#3c4043] text-white"
          tooltip="Show participants"
          className="hidden sm:flex w-auto px-2"
        />
        
         <ControlBtn
          isActive={showChat || showParticipants}
          onClick={onToggleChat}
          activeIcon={<MessageSquare size={20} fill="currentColor" />}
          inactiveIcon={<MessageSquare size={20} />}
          activeClass="bg-[#a8c7fa] text-[#0b57d0]"
          inactiveClass="bg-transparent hover:bg-[#3c4043] text-white"
          tooltip="Chat with everyone"
          className="hidden sm:flex"
        />

        <div className="hidden sm:flex items-center justify-center w-12">
             <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-transparent hover:border-gray-500 cursor-pointer">
                 {/* Placeholder for user avatar */}
             </div>
        </div>
      </div>
    </div>
  );
};

interface ControlBtnProps {
  isActive: boolean;
  onClick: () => void;
  activeIcon: React.ReactNode;
  inactiveIcon: React.ReactNode;
  activeClass: string;
  inactiveClass: string;
  tooltip: string;
  className?: string;
  disabled?: boolean;
}

const ControlBtn: React.FC<ControlBtnProps> = ({ isActive, onClick, activeIcon, inactiveIcon, activeClass, inactiveClass, tooltip, className, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-200 border border-transparent ${isActive ? activeClass : inactiveClass} ${className}`}
    title={tooltip}
  >
    {isActive ? activeIcon : inactiveIcon}
  </button>
);

export default MeetingControls;