import * as React from 'react';
import { api } from '../context/AuthContext';
import { User, UserRole } from '../types';
import { 
    Search, Trash2, Shield, ShieldOff, UserCheck, UserX, 
    MoreVertical, Loader2, RefreshCw 
} from 'lucide-react';

const UserManagement: React.FC = () => {
    const [users, setUsers] = React.useState<User[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [search, setSearch] = React.useState('');
    const [actionLoading, setActionLoading] = React.useState<number | null>(null);

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const res = await api.get('/admin/users');
            setUsers(res.data);
        } catch (e) {
            console.error("Failed to fetch users", e);
            alert("Error fetching users list.");
        } finally {
            setLoading(false);
        }
    };

    React.useEffect(() => {
        fetchUsers();
    }, []);

    const handleToggleStatus = async (id: number) => {
        if(!window.confirm("Are you sure you want to change this user's status?")) return;
        setActionLoading(id);
        try {
            const res = await api.put(`/admin/users/${id}/status`);
            setUsers(prev => prev.map(u => u.id === id ? { ...u, isActive: res.data.isActive } : u));
        } catch (e) {
            alert("Failed to update status.");
        } finally {
            setActionLoading(null);
        }
    };

    const handleChangeRole = async (id: number, currentRole: UserRole) => {
        // Simple cycle for demo: Customer -> Business -> Admin -> Customer
        let newRole = UserRole.Customer;
        if (currentRole === UserRole.Customer) newRole = UserRole.BusinessOwner;
        else if (currentRole === UserRole.BusinessOwner) newRole = UserRole.Admin;
        
        if(!window.confirm(`Promote/Demote user to ${UserRole[newRole]}?`)) return;

        setActionLoading(id);
        try {
            const res = await api.put(`/admin/users/${id}/role`, newRole, { headers: { 'Content-Type': 'application/json' }});
            setUsers(prev => prev.map(u => u.id === id ? { ...u, role: res.data.role } : u));
        } catch (e) {
            alert("Failed to change role.");
        } finally {
            setActionLoading(null);
        }
    };

    const handleDelete = async (id: number) => {
        if(!window.confirm("CRITICAL: Are you sure you want to DELETE this user? This cannot be undone.")) return;
        setActionLoading(id);
        try {
            await api.delete(`/admin/users/${id}`);
            setUsers(prev => prev.filter(u => u.id !== id));
        } catch (e) {
            alert("Failed to delete user. Ensure they are not an Admin.");
        } finally {
            setActionLoading(null);
        }
    };

    const filteredUsers = users.filter(u => 
        u.fullName.toLowerCase().includes(search.toLowerCase()) || 
        u.phoneNumber.includes(search)
    );

    return (
        <div className="bg-[#303134] rounded-xl border border-gray-700 overflow-hidden shadow-xl animate-fade-in">
            {/* Toolbar */}
            <div className="p-5 border-b border-gray-700 flex flex-col sm:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-2">
                    <h2 className="text-lg font-medium text-white flex items-center gap-2">
                        <UserCheck size={20} className="text-blue-400"/>
                        User Directory
                    </h2>
                    <span className="bg-gray-700 text-xs px-2 py-0.5 rounded text-gray-300">{users.length}</span>
                </div>
                
                <div className="flex w-full sm:w-auto gap-3">
                    <div className="relative w-full sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input 
                            type="text" 
                            placeholder="Search by name or phone..." 
                            className="w-full bg-[#202124] border border-gray-600 rounded-lg pl-9 pr-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <button onClick={fetchUsers} className="p-2 bg-[#202124] hover:bg-gray-600 rounded-lg border border-gray-600 transition-colors">
                        <RefreshCw size={18} className={`text-gray-300 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-400">
                    <thead className="bg-[#202124] text-gray-200 uppercase text-xs font-semibold">
                        <tr>
                            <th className="px-6 py-4">User</th>
                            <th className="px-6 py-4">Role</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4 text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-700">
                        {loading ? (
                             <tr><td colSpan={4} className="px-6 py-8 text-center"><Loader2 className="animate-spin mx-auto"/></td></tr>
                        ) : filteredUsers.length === 0 ? (
                             <tr><td colSpan={4} className="px-6 py-8 text-center">No users found.</td></tr>
                        ) : (
                            filteredUsers.map((user) => (
                                <tr key={user.id} className="hover:bg-[#3c4043] transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-gray-700 to-gray-600 flex items-center justify-center text-white font-bold uppercase">
                                                {user.fullName.charAt(0)}
                                            </div>
                                            <div>
                                                <div className="text-white font-medium">{user.fullName}</div>
                                                <div className="text-xs text-gray-500">{user.phoneNumber}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <button 
                                            onClick={() => handleChangeRole(user.id, user.role)}
                                            className={`px-2 py-1 rounded text-xs border transition-colors ${
                                                user.role === UserRole.Admin ? 'bg-red-900/30 border-red-500/30 text-red-400 hover:bg-red-900/50' : 
                                                user.role === UserRole.BusinessOwner ? 'bg-blue-900/30 border-blue-500/30 text-blue-400 hover:bg-blue-900/50' : 
                                                'bg-gray-700 border-gray-600 text-gray-300 hover:bg-gray-600'
                                            }`}
                                            title="Click to change role"
                                        >
                                            {user.role === UserRole.Admin ? 'Admin' : 
                                             user.role === UserRole.BusinessOwner ? 'Business' : 'Customer'}
                                        </button>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`flex items-center gap-1.5 text-xs ${user.isActive ? 'text-green-400' : 'text-red-400'}`}>
                                            <div className={`w-1.5 h-1.5 rounded-full ${user.isActive ? 'bg-green-400' : 'bg-red-400'}`}></div>
                                            {user.isActive ? 'Active' : 'Banned'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center gap-2">
                                            {actionLoading === user.id ? (
                                                <Loader2 size={16} className="animate-spin text-gray-400"/>
                                            ) : (
                                                <>
                                                    <button 
                                                        onClick={() => handleToggleStatus(user.id)}
                                                        className={`p-1.5 rounded transition-colors ${
                                                            user.isActive ? 'hover:bg-red-900/30 text-gray-400 hover:text-red-400' : 'hover:bg-green-900/30 text-red-400 hover:text-green-400'
                                                        }`}
                                                        title={user.isActive ? "Ban User" : "Activate User"}
                                                    >
                                                        {user.isActive ? <UserX size={18}/> : <UserCheck size={18}/>}
                                                    </button>
                                                    <button 
                                                        onClick={() => handleDelete(user.id)}
                                                        className="p-1.5 hover:bg-red-900/30 rounded text-gray-400 hover:text-red-500 transition-colors"
                                                        title="Delete User"
                                                    >
                                                        <Trash2 size={18}/>
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default UserManagement;
