import * as React from 'react';
import { MicOff, Hand, MonitorUp, Loader2 } from 'lucide-react';
import { Participant } from '../types';
import { generateAvatar } from '../utils/offline';

interface VideoTileProps {
  participant: Participant;
  isSelf?: boolean;
  stream?: MediaStream | null;
}

const VideoTile: React.FC<VideoTileProps> = ({ participant, isSelf, stream }) => {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  
  // Determine if we should show the video element based on participant state
  const showVideo = !participant.isVideoOff || participant.isScreenSharing;

  React.useEffect(() => {
    const videoEl = videoRef.current;
    
    if (videoEl && stream) {
      // Prevent reloading srcObject if it hasn't changed to avoid flicker
      if(videoEl.srcObject !== stream) {
          videoEl.srcObject = stream;
      }
      
      const playVideo = async () => {
          try {
              if (videoEl.paused) {
                  await videoEl.play();
              }
          } catch (e: any) {
              // Ignore AbortError which happens if play is interrupted by a new load
              if (e.name !== "AbortError") {
                  console.warn("Autoplay blocked or failed:", e);
              }
          }
      };

      if (showVideo || (!isSelf && stream.getAudioTracks().length > 0)) {
           playVideo();
      }
    }
  }, [stream, showVideo, isSelf]);

  const avatarSrc = participant.avatarUrl || generateAvatar(participant.name);
  const shouldMirror = isSelf && !participant.isScreenSharing;

  // Added Border logic here based on isSpeaking
  const borderClass = (participant.isSpeaking && !participant.isMuted) 
    ? 'border-4 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.5)]' 
    : 'border border-gray-600'; // Default border added

  // Fix zoom on mobile: Use object-contain for phones to see full field of view, 
  // object-cover on desktop to fill the tile.
  const objectFitClass = participant.isScreenSharing 
    ? 'object-contain' 
    : 'object-contain sm:object-cover';

  // Changed bg-[#202124] to bg-[#3c4043] (Lighter Gray)
  return (
    <div className={`relative w-full h-full bg-[#3c4043] flex items-center justify-center group transition-all duration-200 rounded-lg ${borderClass}`}>
      
      {/* Video Element (Handles Audio as well) */}
      {stream && (
           <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted={isSelf} 
              className={`w-full h-full ${objectFitClass} ${shouldMirror ? 'transform -scale-x-100' : ''} ${!showVideo ? 'hidden' : ''} rounded-lg`} 
           />
      )}

      {/* Avatar Fallback (Shown when video is off or stream missing) */}
      {(!stream || !showVideo) && (
          <div className="flex flex-col items-center justify-center animate-in fade-in">
              {(!isSelf && !stream && showVideo) ? (
                 <div className="flex flex-col items-center text-gray-400">
                    <Loader2 className="w-10 h-10 animate-spin mb-2" />
                    <span className="text-xs">Connecting...</span>
                 </div>
              ) : (
                 <img src={avatarSrc} className="w-20 h-20 sm:w-28 sm:h-28 rounded-full shadow-lg object-cover" alt={participant.name}/>
              )}
          </div>
      )}

      {/* Name Tag */}
      <div className="absolute bottom-3 left-3 bg-black/50 text-white text-xs sm:text-sm font-medium px-2 py-1 rounded-md flex items-center gap-2 backdrop-blur-sm z-10">
        <span>{participant.name}</span>
        {participant.isScreenSharing && <MonitorUp size={12} className="text-blue-300"/>}
      </div>

      {/* Status Icons */}
      <div className="absolute top-3 right-3 flex gap-2 z-10">
        {participant.isMuted && (
          <div className="bg-[#202124]/70 p-1.5 rounded-full text-white backdrop-blur-sm">
            <MicOff size={16} />
          </div>
        )}
      </div>

      {/* Hand Raised */}
      {participant.isHandRaised && (
          <div className="absolute top-3 left-3 bg-[#fbbc04] p-2 rounded-full text-black shadow-lg animate-bounce z-10">
              <Hand size={20} />
          </div>
      )}
    </div>
  );
};

export default VideoTile;