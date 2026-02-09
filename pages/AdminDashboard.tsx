import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, api } from '../context/AuthContext';
import { 
  Activity, Users, Video, Server, Eye, Ban, Trash2, 
  LogOut, RefreshCw, ShieldAlert, PlayCircle, UserCog, LayoutDashboard 
} from 'lucide-react';
import { ActiveMeeting, AdminStats } from '../types';
import UserManagement from '../components/UserManagement';

const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  
  // Navigation State
  const [activeTab, setActiveTab] = React.useState<'overview' | 'users'>('overview');

  const [stats, setStats] = React.useState<AdminStats>({
    totalUsers: 0,
    activeMeetings: 0,
    totalMeetingsToday: 0,
    serverLoad: 0
  });
  const [meetings, setMeetings] = React.useState<ActiveMeeting[]>([]);
  const [loading, setLoading] = React.useState(true);

  // Fetch Real Data from API
  const fetchData = async () => {
    if (activeTab !== 'overview') return; // Only fetch stats when in overview
    setLoading(true);
    try {
      const statsRes = await api.get('/admin/stats');
      setStats(statsRes.data);
      
      const meetingsRes = await api.get('/admin/meetings');
      setMeetings(meetingsRes.data);
    } catch (e) {
      console.error("Failed to fetch admin stats", e);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); 
    return () => clearInterval(interval);
  }, [activeTab]);

  const handleGhostJoin = (code: string) => {
    navigate(`/${code}?stealth=true`);
  };

  const handleTerminate = async (code: string) => {
    if(!window.confirm(`Are you sure you want to terminate meeting ${code}? Everyone will be disconnected.`)) return;
    
    try {
        await api.post(`/admin/terminate/${code}`);
        setMeetings(prev => prev.filter(m => m.code !== code));
        alert(`Meeting ${code} terminated.`);
    } catch (error) {
        alert("Failed to terminate meeting.");
    }
  };

  return (
    <div className="flex h-screen bg-[#202124] text-white font-sans overflow-hidden">
        
      {/* Sidebar Navigation */}
      <aside className="w-20 lg:w-64 bg-[#202124] border-r border-gray-700 flex flex-col items-center lg:items-start py-6 shrink-0 z-20">
         <div className="px-0 lg:px-6 mb-8 flex items-center gap-3">
             <div className="bg-red-900/30 p-2 rounded-lg border border-red-500/50">
                <ShieldAlert className="text-red-500" size={24} />
             </div>
             <div className="hidden lg:block">
                <h1 className="text-lg font-bold text-gray-100 leading-tight">Admin</h1>
                <p className="text-[10px] text-gray-400 uppercase tracking-widest">Console</p>
             </div>
         </div>

         <nav className="flex-1 w-full space-y-2 px-2 lg:px-4">
             <SidebarItem 
                active={activeTab === 'overview'} 
                onClick={() => setActiveTab('overview')} 
                icon={<LayoutDashboard size={20}/>} 
                label="Dashboard" 
             />
             <SidebarItem 
                active={activeTab === 'users'} 
                onClick={() => setActiveTab('users')} 
                icon={<UserCog size={20}/>} 
                label="User Management" 
             />
         </nav>

         <div className="w-full px-2 lg:px-4 mt-auto">
             <div className="border-t border-gray-700 pt-4 pb-2 flex flex-col lg:flex-row items-center gap-3 px-2">
                 <img src={`https://ui-avatars.com/api/?name=${user?.fullName}&background=random`} className="w-8 h-8 rounded-full border border-gray-500"/>
                 <div className="hidden lg:block overflow-hidden">
                     <p className="text-sm font-medium truncate w-32">{user?.fullName}</p>
                     <p className="text-xs text-gray-500">Super Admin</p>
                 </div>
                 <button onClick={logout} className="ml-auto text-red-400 hover:text-red-300 p-1.5 hover:bg-red-900/20 rounded transition-colors">
                    <LogOut size={18} />
                 </button>
             </div>
         </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Top Bar (Mobile/Header) */}
          <header className="h-16 bg-[#202124] border-b border-gray-700 flex items-center justify-between px-6 lg:hidden">
             <span className="font-bold">NobatMeet Admin</span>
             <button onClick={logout}><LogOut size={20}/></button>
          </header>

          <main className="flex-1 overflow-y-auto p-6 lg:p-10 scroll-smooth">
              <div className="max-w-[1600px] mx-auto space-y-8">
                  
                  {/* Header Title */}
                  <div className="flex justify-between items-end">
                      <div>
                          <h2 className="text-2xl font-semibold text-white">
                              {activeTab === 'overview' ? 'System Overview' : 'User Management'}
                          </h2>
                          <p className="text-gray-400 text-sm mt-1">
                              {activeTab === 'overview' ? 'Real-time monitoring of meetings and server status.' : 'Manage registered users, roles, and access permissions.'}
                          </p>
                      </div>
                      {activeTab === 'overview' && (
                          <button onClick={fetchData} className="p-2 hover:bg-gray-700 rounded-lg transition-colors bg-[#303134] border border-gray-600">
                             <RefreshCw size={18} className={loading ? "animate-spin text-blue-400" : "text-gray-400"} />
                          </button>
                      )}
                  </div>

                  {/* Render Content Based on Tab */}
                  {activeTab === 'overview' ? (
                      <div className="space-y-8 animate-fade-in">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                           <StatCard icon={<Users className="text-blue-400"/>} title="Total Users" value={stats.totalUsers.toLocaleString()} trend="Registered" />
                           <StatCard icon={<Video className="text-green-400"/>} title="Active Meetings" value={stats.activeMeetings} trend="Live now" />
                           <StatCard icon={<Activity className="text-purple-400"/>} title="Meetings Today" value={stats.totalMeetingsToday} trend="Since midnight" />
                           <StatCard icon={<Server className="text-orange-400"/>} title="Server Load" value={`${stats.serverLoad}%`} trend="Simulated" />
                        </div>

                        {/* Active Meetings Table */}
                        <div className="bg-[#303134] rounded-xl border border-gray-700 overflow-hidden shadow-xl">
                            <div className="p-5 border-b border-gray-700 flex justify-between items-center">
                                <h3 className="text-lg font-medium flex items-center gap-2">
                                    <Video size={20} className="text-gray-400"/>
                                    Live Sessions
                                </h3>
                                <div className="flex gap-2 text-xs">
                                    <span className="px-2 py-1 bg-green-900/30 text-green-400 rounded border border-green-500/20">Active: {meetings.length}</span>
                                </div>
                            </div>
                            
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm text-gray-400">
                                    <thead className="bg-[#202124] text-gray-200 uppercase text-xs font-semibold">
                                        <tr>
                                            <th className="px-6 py-4">Meeting Code</th>
                                            <th className="px-6 py-4">Host</th>
                                            <th className="px-6 py-4 text-center">Peak Participants</th>
                                            <th className="px-6 py-4">Started At</th>
                                            <th className="px-6 py-4">Status</th>
                                            <th className="px-6 py-4 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-700">
                                        {meetings.map((meeting) => (
                                            <tr key={meeting.code} className="hover:bg-[#3c4043] transition-colors group">
                                                <td className="px-6 py-4 font-mono text-white">{meeting.code}</td>
                                                <td className="px-6 py-4">{meeting.hostName}</td>
                                                <td className="px-6 py-4 text-center">
                                                    <span className="bg-gray-700 px-2 py-1 rounded text-white">{meeting.participantCount}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    {new Date(meeting.startTime).toLocaleTimeString()}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`flex items-center gap-1.5 ${meeting.status === 'Active' ? 'text-green-400' : 'text-yellow-400'}`}>
                                                        <div className={`w-2 h-2 rounded-full ${meeting.status === 'Active' ? 'bg-green-400 animate-pulse' : 'bg-yellow-400'}`}></div>
                                                        {meeting.status}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-right flex justify-end gap-3">
                                                    <button 
                                                        onClick={() => handleGhostJoin(meeting.code)}
                                                        className="flex items-center gap-1 bg-gray-700 hover:bg-gray-600 text-white px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-gray-600"
                                                    >
                                                        <Eye size={14}/> Stealth Join
                                                    </button>
                                                    <button 
                                                        onClick={() => handleTerminate(meeting.code)}
                                                        className="flex items-center gap-1 bg-red-900/40 hover:bg-red-900/60 text-red-200 px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-red-800"
                                                    >
                                                        <Ban size={14}/> Terminate
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                        {meetings.length === 0 && !loading && (
                                            <tr>
                                                <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                                                    No active meetings found.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                      </div>
                  ) : (
                      <div className="animate-fade-in">
                          <UserManagement />
                      </div>
                  )}

              </div>
          </main>
      </div>
    </div>
  );
};

const SidebarItem: React.FC<{active: boolean, onClick: () => void, icon: React.ReactNode, label: string}> = ({active, onClick, icon, label}) => (
    <button 
        onClick={onClick}
        className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-all duration-200 group ${active ? 'bg-[#8ab4f8] text-[#202124] shadow-md' : 'text-gray-400 hover:bg-gray-800 hover:text-gray-200'}`}
    >
        <div className={`${active ? 'text-[#202124]' : 'text-gray-400 group-hover:text-gray-200'}`}>
            {icon}
        </div>
        <span className="font-medium text-sm hidden lg:block">{label}</span>
        {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#202124] hidden lg:block"></div>}
    </button>
);

const StatCard: React.FC<{ icon: React.ReactNode, title: string, value: string | number, trend: string }> = ({ icon, title, value, trend }) => (
    <div className="bg-[#303134] p-5 rounded-xl border border-gray-700 shadow-lg flex items-start justify-between hover:border-gray-500 transition-colors cursor-default">
        <div>
            <p className="text-gray-400 text-sm font-medium mb-1">{title}</p>
            <h3 className="text-3xl font-bold text-white mb-1">{value}</h3>
            <p className="text-xs text-gray-500">{trend}</p>
        </div>
        <div className="p-3 bg-[#202124] rounded-lg border border-gray-600">
            {icon}
        </div>
    </div>
);

export default AdminDashboard;