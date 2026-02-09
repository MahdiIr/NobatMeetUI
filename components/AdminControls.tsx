import React from 'react';
import { Ban, MicOff, Shield, UserX, AlertTriangle, Mic, Video, MonitorUp, Lock, MessageSquare, Clock, ChevronDown, ChevronUp, X } from 'lucide-react';
import { Participant } from '../types';

interface AdminControlsProps {
    onTerminateMeeting: () => void;
    onMuteAll: () => void;
    onKickUser: (userId: string) => void;
    onTogglePermission: (userId: string, type: 'audio' | 'video' | 'share') => void;
    onUpdateSettings: (disabled: boolean, delay: number) => void;
    participants: Participant[];
    currentSettings: { isChatDisabled: boolean, chatDelay: number };
}

const AdminControls: React.FC<AdminControlsProps> = ({ 
    onTerminateMeeting, onMuteAll, onKickUser, onTogglePermission, onUpdateSettings, 
    participants, currentSettings 
}) => {
    const [selectedUserId, setSelectedUserId] = React.useState<string>("");
    const [delayInput, setDelayInput] = React.useState(currentSettings.chatDelay.toString());
    const [isVisible, setIsVisible] = React.useState(true); // State for visibility

    const selectedParticipant = participants.find(p => p.id === selectedUserId);

    const handleDelayChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setDelayInput(e.target.value);
    };

    const applySettings = () => {
        const delay = parseInt(delayInput) || 0;
        onUpdateSettings(currentSettings.isChatDisabled, delay);
    };

    const toggleChat = () => {
        onUpdateSettings(!currentSettings.isChatDisabled, currentSettings.chatDelay);
    };

    // Minimized View (Floating Button)
    if (!isVisible) {
        return (
            <button 
                onClick={() => setIsVisible(true)}
                className="fixed bottom-24 left-4 sm:left-6 z-50 bg-red-600 hover:bg-red-700 text-white p-3 rounded-full shadow-lg transition-all animate-in fade-in hover:shadow-[0_0_15px_rgba(220,38,38,0.6)] border border-red-400"
                title="Open Admin Controls"
            >
                <Shield size={24} />
            </button>
        );
    }

    // Maximized View (Full Panel)
    return (
        <div className="fixed bottom-24 left-4 sm:left-6 z-50 animate-slide-up origin-bottom-left">
            <div className="bg-red-950/95 backdrop-blur-md border border-red-500/50 rounded-lg shadow-2xl p-4 w-72 sm:w-80 relative">
                
                {/* Header with Minimize Button */}
                <div className="flex items-center justify-between gap-2 mb-4 text-red-100 border-b border-red-500/30 pb-2">
                    <div className="flex items-center gap-2">
                        <Shield size={20} className="text-red-500" />
                        <span className="font-bold text-sm uppercase tracking-wider">Super Admin</span>
                    </div>
                    <button onClick={() => setIsVisible(false)} className="text-red-300 hover:text-white p-1 rounded hover:bg-red-900">
                        <ChevronDown size={18} />
                    </button>
                </div>

                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1 custom-scrollbar">
                    <button 
                        onClick={onTerminateMeeting}
                        className="w-full flex items-center justify-between px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded text-sm font-medium transition-colors"
                    >
                        <span>Terminate Meeting</span>
                        <Ban size={16} />
                    </button>

                    <button 
                        onClick={onMuteAll}
                        className="w-full flex items-center justify-between px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-600 rounded text-sm font-medium transition-colors"
                    >
                        <span>Mute Everyone</span>
                        <MicOff size={16} />
                    </button>

                    {/* Chat Settings Section */}
                    <div className="pt-2 border-t border-red-500/30 space-y-2">
                        <label className="text-xs text-red-200 block mb-1 font-medium">Host Settings:</label>
                        
                        <button 
                            onClick={toggleChat}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded text-sm font-medium transition-colors border ${currentSettings.isChatDisabled ? 'bg-red-900/50 border-red-500 text-red-200' : 'bg-gray-800 border-gray-600 text-gray-200 hover:bg-gray-700'}`}
                        >
                            <span>{currentSettings.isChatDisabled ? "Enable Chat" : "Disable Chat"}</span>
                            {currentSettings.isChatDisabled ? <Lock size={16} /> : <MessageSquare size={16} />}
                        </button>

                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <Clock size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400"/>
                                <input 
                                    type="number" 
                                    min="0" 
                                    max="60"
                                    value={delayInput}
                                    onChange={handleDelayChange}
                                    className="w-full bg-black/40 border border-red-500/30 rounded text-xs text-white py-1.5 pl-7 pr-2 focus:outline-none"
                                    placeholder="Delay (s)"
                                />
                            </div>
                            <button 
                                onClick={applySettings}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1.5 rounded"
                            >
                                Set Delay
                            </button>
                        </div>
                    </div>
                    
                    <div className="pt-2 border-t border-red-500/30">
                        <label className="text-xs text-red-200 block mb-1">Manage User:</label>
                        <select 
                            className="w-full bg-black/40 border border-red-500/30 rounded text-xs text-white p-2 focus:outline-none mb-3"
                            value={selectedUserId}
                            onChange={(e) => setSelectedUserId(e.target.value)}
                        >
                            <option value="">Select user to manage...</option>
                            {participants.filter(p => p.id !== 'me').map(p => (
                                <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                        </select>
                        
                        {selectedUserId && selectedParticipant && (
                            <div className="space-y-2 bg-black/20 p-2 rounded border border-red-500/20">
                                <div className="text-xs text-gray-400 mb-2">Toggle Permissions (Hardware Lock):</div>
                                <div className="flex justify-between items-center gap-2">
                                    <PermissionBtn 
                                        active={selectedParticipant.canAudio} 
                                        onClick={() => onTogglePermission(selectedUserId, 'audio')} 
                                        icon={<Mic size={14}/>} 
                                        label="Mic"
                                    />
                                    <PermissionBtn 
                                        active={selectedParticipant.canVideo} 
                                        onClick={() => onTogglePermission(selectedUserId, 'video')} 
                                        icon={<Video size={14}/>} 
                                        label="Cam"
                                    />
                                    <PermissionBtn 
                                        active={selectedParticipant.canScreenShare} 
                                        onClick={() => onTogglePermission(selectedUserId, 'share')} 
                                        icon={<MonitorUp size={14}/>} 
                                        label="Share"
                                    />
                                    <button 
                                        onClick={() => onKickUser(selectedUserId)}
                                        className="bg-red-800 hover:bg-red-700 text-white p-1.5 rounded"
                                        title="Kick User"
                                    >
                                        <UserX size={14} />
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="mt-3 flex items-start gap-2 bg-black/40 p-2 rounded text-[10px] text-yellow-500">
                    <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                    <p>Stealth/Admin Mode Active.</p>
                </div>
            </div>
        </div>
    );
};

const PermissionBtn: React.FC<{active: boolean, onClick: () => void, icon: React.ReactNode, label: string}> = ({active, onClick, icon, label}) => (
    <button 
        onClick={onClick}
        className={`flex-1 flex flex-col items-center justify-center p-1.5 rounded text-[10px] transition-colors gap-1 ${active ? 'bg-green-900/30 text-green-400 hover:bg-green-900/50' : 'bg-red-900/30 text-red-400 hover:bg-red-900/50'}`}
    >
        {active ? icon : <Lock size={14}/>}
        <span>{label}</span>
    </button>
);

export default AdminControls;