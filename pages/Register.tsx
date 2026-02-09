import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../context/AuthContext';
import { Video, Loader2 } from 'lucide-react';

const Register: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      await api.post('/auth/register', { fullName, phoneNumber, password });
      navigate('/login');
    } catch (err) {
      setError('Registration failed. Try a different phone number.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#202124] flex flex-col items-center justify-center p-4 bg-meet-pattern">
      <div className="w-full max-w-md bg-[#303134] rounded-xl border border-[#5f6368] p-8 space-y-6 shadow-2xl animate-fade-in">
        <div className="text-center">
            <div className="flex justify-center mb-4">
                <div className="relative w-12 h-12">
                    <div className="absolute inset-0 bg-[#00ac47] rounded-lg transform rotate-6 opacity-90"></div>
                    <div className="absolute inset-0 bg-[#0b57d0] rounded-lg transform -rotate-6 opacity-90 flex items-center justify-center">
                         <Video className="text-white w-7 h-7 fill-white" />
                    </div>
                </div>
            </div>
          <h1 className="text-2xl font-normal text-white mb-2">Create your account</h1>
          <p className="text-[#9aa0a6]">Join NobatMeet today</p>
        </div>

        {error && <div className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded text-sm text-center">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <input
              type="text"
              placeholder="Full Name"
              className="w-full bg-[#202124] border border-[#5f6368] rounded px-4 py-3.5 text-white focus:outline-none focus:border-[#8ab4f8] focus:ring-1 focus:ring-[#8ab4f8] transition-all placeholder-gray-500"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div>
            <input
              type="text"
              placeholder="Phone Number"
              className="w-full bg-[#202124] border border-[#5f6368] rounded px-4 py-3.5 text-white focus:outline-none focus:border-[#8ab4f8] focus:ring-1 focus:ring-[#8ab4f8] transition-all placeholder-gray-500"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div>
            <input
              type="password"
              placeholder="Password"
              className="w-full bg-[#202124] border border-[#5f6368] rounded px-4 py-3.5 text-white focus:outline-none focus:border-[#8ab4f8] focus:ring-1 focus:ring-[#8ab4f8] transition-all placeholder-gray-500"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          <div className="flex justify-between items-center text-sm pt-4">
            <Link to="/login" className="text-[#8ab4f8] hover:underline font-medium">Sign in instead</Link>
            <button
              type="submit"
              disabled={loading}
              className="bg-[#8ab4f8] text-[#202124] px-6 py-2.5 rounded font-medium hover:bg-[#aecbfa] transition-colors disabled:opacity-70 disabled:cursor-not-allowed flex items-center gap-2 min-w-[100px] justify-center"
            >
              {loading ? <Loader2 size={20} className="animate-spin" /> : "Register"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Register;