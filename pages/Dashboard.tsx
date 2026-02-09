import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Video, Keyboard, Link as LinkIcon, Plus, Check, LogOut, Calendar, Settings } from 'lucide-react';
import { useAuth, api } from '../context/AuthContext';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [inputCode, setInputCode] = React.useState('');
  const [showNewMeetingMenu, setShowNewMeetingMenu] = React.useState(false);
  const [generatedLink, setGeneratedLink] = React.useState<string | null>(null);
  const [customCode, setCustomCode] = React.useState('');
  const [showCustomModal, setShowCustomModal] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  // Close menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = () => setShowNewMeetingMenu(false);
    if(showNewMeetingMenu) window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, [showNewMeetingMenu]);

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputCode.trim().length > 0) {
        let cleanCode = inputCode.trim();
        cleanCode = cleanCode.replace(/https?:\/\/[^\/]+\//, "");
        cleanCode = cleanCode.replace("#/", "");
        cleanCode = cleanCode.replace("meet/", "");
        navigate(`/${cleanCode}`);
    }
  };

  const createInstantMeeting = async () => {
    try {
        setLoading(true);
        const response = await api.post('/meeting/create');
        navigate(`/${response.data.code}`);
    } catch (error) {
        console.error("Failed to create meeting", error);
        alert("Error creating meeting. Please check your connection.");
    } finally {
        setLoading(false);
    }
  };

  const createMeetingForLater = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
        setLoading(true);
        const response = await api.post('/meeting/create');
        const code = response.data.code;
        const link = `${window.location.origin}/${code}`;
        setGeneratedLink(link);
        setShowNewMeetingMenu(false);
    } catch (error) {
        console.error("Failed to create meeting link", error);
    } finally {
        setLoading(false);
    }
  };

  const handleCustomMeeting = () => {
      if(!customCode) return;
      navigate(`/${customCode}`);
  };

  // Get current date/time for display
  const now = new Date();
  const timeString = now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const dateString = now.toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'});

  return (
    <div className="h-full w-full bg-[#202124] text-[#e8eaed] font-sans flex flex-col overflow-y-auto bg-meet-pattern relative">
      
      {/* Navbar */}
      <header className="flex justify-between items-center px-4 py-3 sm:px-6 fixed w-full top-0 z-50 bg-[#202124]/90 backdrop-blur-md border-b border-transparent">
        <div className="flex items-center gap-2">
            <div className="w-10 h-10 flex items-center justify-center">
                <div className="relative w-8 h-8 group transition-transform hover:scale-105 duration-300">
                    <div className="absolute inset-0 bg-[#00ac47] rounded-lg transform rotate-6 opacity-90 group-hover:rotate-12 transition-transform"></div>
                    <div className="absolute inset-0 bg-[#0b57d0] rounded-lg transform -rotate-6 opacity-90 flex items-center justify-center group-hover:-rotate-12 transition-transform shadow-lg">
                         <Video className="text-white w-5 h-5 fill-white" />
                    </div>
                </div>
            </div>
            <span className="text-[22px] text-[#5f6368] font-medium tracking-tight select-none">Nobat<span className="text-white">Meet</span></span>
        </div>
        
        <div className="flex items-center gap-4">
            <div className="text-lg text-[#5f6368] hidden md:flex items-center gap-1">
                <span>{timeString}</span>
                <span className="mx-1">•</span>
                <span>{dateString}</span>
            </div>
            <div className="flex items-center gap-3 pl-4">
              <div className="hidden sm:flex flex-col items-end mr-2">
                 <span className="text-sm font-medium text-gray-200">{user?.fullName}</span>
                 <span className="text-xs text-gray-400">Basic Account</span>
              </div>
              <div 
                className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-sm font-bold text-white shadow-md ring-2 ring-[#202124] cursor-pointer hover:ring-gray-600 transition-all" 
                title={user?.fullName}
              >
                  {user?.fullName.charAt(0)}
              </div>
              <button onClick={logout} className="p-2 rounded-full hover:bg-[#3c4043] text-gray-400 hover:text-white transition-colors" title="Logout">
                  <LogOut size={20} />
              </button>
            </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col md:flex-row items-center justify-center px-4 sm:px-8 gap-8 md:gap-24 max-w-[1400px] mx-auto w-full pt-24 pb-10">
        
        {/* Left Side: Actions */}
        <div className="flex flex-col gap-8 max-w-[540px] text-center md:text-left w-full animate-slide-up">
            <div className="space-y-4">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-normal leading-tight tracking-tight">
                    Premium video meetings. <br/>
                    Now free for everyone.
                </h1>
                <p className="text-lg text-[#9aa0a6] leading-relaxed font-light max-w-lg mx-auto md:mx-0">
                    We re-engineered the service we built for secure business meetings, NobatMeet, to make it free and available for all.
                </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-center w-full mt-4">
                {/* New Meeting Button */}
                <div className="relative w-full sm:w-auto">
                    <button 
                        onClick={(e) => { e.stopPropagation(); setShowNewMeetingMenu(!showNewMeetingMenu); }}
                        disabled={loading}
                        className="w-full sm:w-auto flex items-center justify-center gap-3 bg-[#8ab4f8] text-[#202124] px-5 py-3.5 rounded-lg font-medium hover:bg-[#aecbfa] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 shadow-md disabled:opacity-70 text-[15px]"
                    >
                        <Video size={20} className="fill-[#202124]" />
                        {loading ? 'Creating...' : 'New meeting'}
                    </button>

                    {showNewMeetingMenu && (
                        <div className="absolute top-16 left-0 w-full sm:w-80 bg-[#303134] rounded-lg shadow-2xl py-2 flex flex-col text-left z-50 border border-[#5f6368]/50 animate-fade-in origin-top-left overflow-hidden">
                            <button onClick={createMeetingForLater} className="flex items-center gap-4 px-4 py-3.5 hover:bg-[#3c4043] transition-colors text-white text-[15px]">
                                <LinkIcon size={20} className="text-white"/>
                                <span>Create a meeting for later</span>
                            </button>
                            <button onClick={createInstantMeeting} className="flex items-center gap-4 px-4 py-3.5 hover:bg-[#3c4043] transition-colors text-white text-[15px]">
                                <Plus size={20} className="text-white"/>
                                <span>Start an instant meeting</span>
                            </button>
                            <button onClick={() => {setShowCustomModal(true); setShowNewMeetingMenu(false);}} className="flex items-center gap-4 px-4 py-3.5 hover:bg-[#3c4043] transition-colors text-white text-[15px] border-t border-[#3c4043]">
                                <Calendar size={20} className="text-white"/>
                                <span>Schedule in Calendar</span>
                            </button>
                        </div>
                    )}
                </div>

                {/* Join Input */}
                <form onSubmit={handleJoinByCode} className="flex items-center gap-3 w-full sm:max-w-xs relative group">
                    <div className="relative w-full">
                         <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[#9aa0a6] group-focus-within:text-[#8ab4f8] transition-colors">
                            <Keyboard size={20} />
                        </div>
                        <input 
                            type="text" 
                            placeholder="Enter a code or link" 
                            className="w-full bg-transparent border border-[#5f6368] rounded-lg py-3.5 pl-12 pr-4 text-white focus:outline-none focus:border-[#8ab4f8] focus:ring-1 focus:ring-[#8ab4f8] transition-all placeholder-gray-500 text-[15px]"
                            value={inputCode}
                            onChange={(e) => setInputCode(e.target.value)}
                        />
                    </div>
                    <button 
                        disabled={inputCode.length === 0} 
                        className={`font-medium px-6 py-3.5 rounded-lg transition-colors text-[15px] ${inputCode.length > 0 ? 'text-[#8ab4f8] hover:bg-[#8ab4f8]/10' : 'text-[#5f6368] cursor-default hidden sm:block opacity-0'}`}
                    >
                        Join
                    </button>
                </form>
                {/* Mobile Join Button (Visible only when typing) */}
                 {inputCode.length > 0 && (
                     <button onClick={handleJoinByCode} className="w-full sm:hidden bg-[#202124] border border-[#5f6368] text-[#8ab4f8] py-3.5 rounded-lg font-medium mt-[-10px] active:bg-[#3c4043]">
                         Join
                     </button>
                 )}
            </div>
            
            <div className="border-t border-[#5f6368]/50 pt-6 mt-4 max-w-sm mx-auto md:mx-0 w-full text-center md:text-left">
                 <p className="text-[#9aa0a6] text-sm"><a href="#" className="text-[#8ab4f8] hover:underline">Learn more</a> about NobatMeet</p>
            </div>

            {/* Generated Link Modal/Toast */}
            {generatedLink && (
                <div className="bg-[#303134] p-4 rounded-lg mt-2 flex items-center justify-between animate-fade-in text-left w-full border border-[#8ab4f8]/50 shadow-lg">
                    <div className="text-sm overflow-hidden flex-1 mr-4">
                        <p className="text-white mb-1 font-medium">Here's the link to your meeting</p>
                        <p className="text-[#9aa0a6] text-xs mb-2">Copy this link and send it to people you want to meet with.</p>
                        <div className="bg-[#202124] p-2.5 rounded-md border border-[#5f6368]/50 flex items-center justify-between group cursor-pointer hover:border-[#8ab4f8] transition-colors" onClick={() => {navigator.clipboard.writeText(generatedLink);}}>
                            <span className="font-mono text-white text-xs sm:text-sm truncate select-all">{generatedLink}</span>
                            <Check size={16} className="text-[#8ab4f8] opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                    </div>
                    <button 
                        onClick={() => {navigator.clipboard.writeText(generatedLink); setGeneratedLink(null);}}
                        className="p-3 bg-[#202124] hover:bg-[#3c4043] rounded-full shrink-0 transition-colors shadow-sm"
                        title="Copy link"
                    >
                        <LinkIcon size={20} className="text-[#8ab4f8]" />
                    </button>
                </div>
            )}
        </div>

        {/* Right Side: Visual */}
        <div className="hidden md:flex flex-col items-center justify-center max-w-md w-full animate-slide-up" style={{animationDelay: '0.1s'}}>
             <div className="relative w-full aspect-square max-w-[350px] flex items-center justify-center mb-6">
                 {/* Abstract Circles simulating connection */}
                 <div className="absolute w-[90%] h-[90%] border border-[#8ab4f8]/20 rounded-full animate-pulse"></div>
                 <div className="absolute w-[70%] h-[70%] border border-[#8ab4f8]/10 rounded-full animate-pulse delay-100"></div>
                 
                 {/* Carousel Card */}
                 <div className="z-10 bg-[#303134] p-6 rounded-2xl shadow-2xl border border-[#3c4043] flex flex-col items-center gap-6 w-72 transform hover:scale-105 transition-transform duration-500">
                      <div className="relative w-32 h-32 bg-[#202124] rounded-full flex items-center justify-center mb-2 overflow-hidden border-4 border-[#3c4043]">
                           <div className="absolute w-full h-full bg-gradient-to-tr from-blue-500/20 to-purple-500/20"></div>
                           <Calendar size={48} className="text-[#8ab4f8]" strokeWidth={1.5} />
                      </div>
                      <div className="text-center space-y-2">
                           <h3 className="text-xl font-medium text-white">Plan ahead</h3>
                           <p className="text-sm text-[#9aa0a6] leading-relaxed">
                               Click <span className="font-bold text-white">New meeting</span> to schedule meetings in Google Calendar and send invites to participants.
                           </p>
                      </div>
                      <div className="flex gap-1.5 pt-2">
                          <div className="w-2 h-2 rounded-full bg-[#8ab4f8]"></div>
                          <div className="w-2 h-2 rounded-full bg-[#5f6368]"></div>
                          <div className="w-2 h-2 rounded-full bg-[#5f6368]"></div>
                      </div>
                 </div>
             </div>
        </div>
      </main>

      {/* Custom Modal */}
      {showCustomModal && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in">
              <div className="bg-[#303134] p-6 rounded-xl w-full max-w-sm shadow-2xl border border-[#5f6368]">
                  <h3 className="text-xl font-normal mb-6 text-white">Create with custom alias</h3>
                  <div className="relative mb-6">
                    <input 
                        type="text" 
                        placeholder="e.g. daily-standup" 
                        value={customCode}
                        onChange={e => setCustomCode(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                        className="w-full bg-[#202124] border border-[#5f6368] rounded-md p-3 focus:border-[#8ab4f8] focus:outline-none text-white text-lg placeholder-gray-600 transition-colors"
                        autoFocus
                    />
                    <span className="absolute -bottom-5 left-0 text-xs text-gray-500">Only letters, numbers, and dashes.</span>
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                      <button onClick={() => setShowCustomModal(false)} className="px-5 py-2.5 text-[#8ab4f8] hover:bg-[#8ab4f8]/10 rounded-md font-medium transition-colors">Cancel</button>
                      <button onClick={handleCustomMeeting} disabled={!customCode} className="px-5 py-2.5 bg-[#8ab4f8] text-[#202124] rounded-md font-medium disabled:opacity-50 hover:bg-[#aecbfa] transition-colors shadow-sm">Create</button>
                  </div>
              </div>
          </div>
      )}

    </div>
  );
};

export default Dashboard;