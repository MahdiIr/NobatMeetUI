import React from 'react';
import { X, Mic, Video, Volume2, Check, AlertTriangle } from 'lucide-react';

interface DeviceSettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
    devices: {
        audioInput: MediaDeviceInfo[];
        videoInput: MediaDeviceInfo[];
        audioOutput: MediaDeviceInfo[];
    };
    selectedAudioInput: string;
    setSelectedAudioInput: (id: string) => void;
    selectedVideoInput: string;
    setSelectedVideoInput: (id: string) => void;
    selectedAudioOutput: string;
    setSelectedAudioOutput: (id: string) => void;
}

const DeviceSettingsModal: React.FC<DeviceSettingsModalProps> = ({
    isOpen, onClose, devices,
    selectedAudioInput, setSelectedAudioInput,
    selectedVideoInput, setSelectedVideoInput,
    selectedAudioOutput, setSelectedAudioOutput
}) => {
    if (!isOpen) return null;

    const noDevices = devices.audioInput.length === 0 && devices.videoInput.length === 0;

    return (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-[#303134] w-full max-w-md rounded-xl shadow-2xl border border-gray-600 flex flex-col max-h-[90vh]">
                <div className="flex justify-between items-center p-5 border-b border-gray-600">
                    <h2 className="text-xl text-white font-medium">Settings</h2>
                    <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <X size={24} />
                    </button>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto">
                    
                    {noDevices && (
                        <div className="bg-yellow-900/20 border border-yellow-700/50 p-3 rounded-lg flex gap-3 items-start">
                            <AlertTriangle className="text-yellow-500 shrink-0 mt-1" size={18}/>
                            <div>
                                <p className="text-sm text-yellow-100 font-medium">No devices detected</p>
                                <p className="text-xs text-yellow-200/70 mt-1">Please allow camera/microphone permissions in your browser address bar and try again.</p>
                            </div>
                        </div>
                    )}

                    {/* Audio Input */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[#8ab4f8] mb-1">
                            <Mic size={18} />
                            <span className="text-sm font-medium uppercase tracking-wide">Microphone</span>
                        </div>
                        <div className="relative">
                            <select
                                value={selectedAudioInput}
                                onChange={(e) => setSelectedAudioInput(e.target.value)}
                                className="w-full bg-[#202124] border border-gray-500 text-white text-sm rounded-lg p-3 focus:outline-none focus:border-[#8ab4f8] appearance-none"
                            >
                                {devices.audioInput.map(device => (
                                    <option key={device.deviceId} value={device.deviceId}>
                                        {device.label || `Microphone ${device.deviceId.slice(0, 5)}...`}
                                    </option>
                                ))}
                                {devices.audioInput.length === 0 && <option disabled>No microphones found</option>}
                            </select>
                             <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                            </div>
                        </div>
                    </div>

                    {/* Audio Output */}
                    <div className="space-y-2">
                         <div className="flex items-center gap-2 text-[#8ab4f8] mb-1">
                            <Volume2 size={18} />
                            <span className="text-sm font-medium uppercase tracking-wide">Speakers</span>
                        </div>
                        <div className="relative">
                            <select
                                value={selectedAudioOutput}
                                onChange={(e) => setSelectedAudioOutput(e.target.value)}
                                className="w-full bg-[#202124] border border-gray-500 text-white text-sm rounded-lg p-3 focus:outline-none focus:border-[#8ab4f8] appearance-none"
                                disabled={devices.audioOutput.length === 0} // Firefox often has 0 outputs listed
                            >
                                {devices.audioOutput.map(device => (
                                    <option key={device.deviceId} value={device.deviceId}>
                                        {device.label || `Speaker ${device.deviceId.slice(0, 5)}...`}
                                    </option>
                                ))}
                                {devices.audioOutput.length === 0 && <option value="">System Default (Browser managed)</option>}
                            </select>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                            </div>
                        </div>
                        <p className="text-xs text-gray-500">Note: Audio output selection might not be supported in all browsers.</p>
                    </div>

                    {/* Video Input */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[#8ab4f8] mb-1">
                            <Video size={18} />
                            <span className="text-sm font-medium uppercase tracking-wide">Camera</span>
                        </div>
                        <div className="relative">
                            <select
                                value={selectedVideoInput}
                                onChange={(e) => setSelectedVideoInput(e.target.value)}
                                className="w-full bg-[#202124] border border-gray-500 text-white text-sm rounded-lg p-3 focus:outline-none focus:border-[#8ab4f8] appearance-none"
                            >
                                {devices.videoInput.map(device => (
                                    <option key={device.deviceId} value={device.deviceId}>
                                        {device.label || `Camera ${device.deviceId.slice(0, 5)}...`}
                                    </option>
                                ))}
                                {devices.videoInput.length === 0 && <option disabled>No cameras found</option>}
                            </select>
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-5 border-t border-gray-600 flex justify-end">
                    <button 
                        onClick={onClose}
                        className="bg-[#8ab4f8] text-[#202124] px-6 py-2 rounded font-medium hover:bg-[#aecbfa] transition-colors"
                    >
                        Done
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeviceSettingsModal;