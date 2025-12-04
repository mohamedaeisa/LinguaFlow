
import React, { useState } from 'react';
import { GoogleLogin, CredentialResponse } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { Sparkles, ShieldCheck, X, AlertTriangle, UserCircle, ArrowRight, ArrowLeft } from 'lucide-react';

interface LoginModalProps {
  onClose?: () => void;
}

const LoginModal: React.FC<LoginModalProps> = ({ onClose }) => {
  const { login } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [guestName, setGuestName] = useState('');

  // Check if Client ID is configured
  // We check both standard process.env (Next.js/CRA) and import.meta.env (Vite) patterns safely
  const getClientId = () => {
    if (typeof process !== 'undefined' && process.env?.NEXT_PUBLIC_GOOGLE_CLIENT_ID) {
      return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
    }
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_CLIENT_ID) {
      // @ts-ignore
      return import.meta.env.VITE_GOOGLE_CLIENT_ID;
    }
    // Hardcoded fallback for immediate usage
    return "982385101968-fm39d6972pni8l027o8vjjbqn2v2d4tv.apps.googleusercontent.com";
  };

  const clientId = getClientId();
  const isConfigured = clientId && clientId !== "mock_client_id_placeholder";

  const handleSuccess = async (credentialResponse: CredentialResponse) => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/google', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: credentialResponse.credential }),
      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Login failed');

      login(data.user, data.onboarding?.message);
      if (onClose) onClose();
      
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!guestName.trim()) return;

      const guestUser = {
          name: guestName.trim(),
          email: "guest@example.com",
          picture: ""
      };
      
      login(guestUser, `Welcome, ${guestUser.name}! You are in Guest Mode.`);
      if (onClose) onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-100 relative">
        {onClose && (
            <button onClick={onClose} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 z-10">
                <X size={20} />
            </button>
        )}
        
        {/* Header */}
        <div className="bg-gradient-to-br from-indigo-600 to-violet-600 p-8 text-center text-white">
           <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mx-auto mb-4 backdrop-blur-sm shadow-inner">
             <Sparkles size={24} className="text-white animate-pulse" />
           </div>
           <h2 className="text-2xl font-bold mb-1">Welcome to LinguaFlow</h2>
           <p className="text-indigo-100 text-sm">Sign in to save your progress & get AI coaching.</p>
        </div>

        {/* Content */}
        <div className="p-8">
            {loading ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-4">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-slate-500 text-sm font-medium">Verifying & personalizing...</p>
                </div>
            ) : showGuestForm ? (
                /* GUEST NAME FORM */
                <form onSubmit={handleGuestSubmit} className="flex flex-col gap-4 animate-in slide-in-from-right duration-300">
                    <button 
                        type="button" 
                        onClick={() => setShowGuestForm(false)}
                        className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-indigo-600 transition-colors mb-2"
                    >
                        <ArrowLeft size={12} /> BACK TO LOGIN
                    </button>
                    
                    <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">What should we call you?</label>
                        <input 
                            type="text" 
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="Enter your name"
                            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                            autoFocus
                        />
                    </div>

                    <button 
                        type="submit"
                        disabled={!guestName.trim()}
                        className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-2 mt-2"
                    >
                        Start Learning <ArrowRight size={18} />
                    </button>
                    
                    <p className="text-xs text-center text-slate-400">
                        Guest data is temporary and won't be saved across devices.
                    </p>
                </form>
            ) : (
                /* MAIN LOGIN OPTIONS */
                <>
                    <div className="flex flex-col items-center justify-center mb-6 gap-4">
                        {isConfigured ? (
                            <div className="w-full flex justify-center">
                                <GoogleLogin
                                    onSuccess={handleSuccess}
                                    onError={() => setError('Google Login Failed. Origin may not be authorized.')}
                                    useOneTap
                                    auto_select
                                    shape="pill"
                                    size="large"
                                    text="continue_with"
                                    use_fedcm_for_prompt={false}
                                />
                            </div>
                        ) : (
                            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-center max-w-sm">
                                <div className="flex justify-center mb-2 text-amber-500">
                                    <AlertTriangle size={24} />
                                </div>
                                <h3 className="text-amber-800 font-bold text-sm mb-1">Configuration Required</h3>
                                <p className="text-amber-700 text-xs">
                                    Please set <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code>.
                                </p>
                            </div>
                        )}
                        
                        {/* Guest Bypass */}
                        <div className="relative w-full flex items-center gap-2">
                             <div className="h-px bg-slate-200 flex-1"></div>
                             <span className="text-[10px] text-slate-400 uppercase font-bold">OR</span>
                             <div className="h-px bg-slate-200 flex-1"></div>
                        </div>

                        <button 
                            onClick={() => setShowGuestForm(true)}
                            className="w-full py-2.5 rounded-full border border-slate-200 text-slate-600 text-sm font-medium hover:bg-slate-50 hover:text-indigo-600 transition-colors flex items-center justify-center gap-2"
                        >
                            <UserCircle size={18} />
                            Continue as Guest
                        </button>
                    </div>

                    {error && (
                        <div className="mb-6 p-3 bg-rose-50 border border-rose-100 text-rose-600 text-sm rounded-lg text-center">
                            <p className="font-bold mb-1">Login Error</p>
                            {error}
                            {error.includes('Origin') && (
                                <p className="mt-1 text-xs opacity-80">
                                    Check "Authorized Javascript Origins" in Google Cloud Console.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="space-y-3">
                        <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                            <ShieldCheck className="text-emerald-500 shrink-0 mt-0.5" size={16} />
                            <div className="text-xs text-slate-500">
                                <strong>Secure Login:</strong> We use Google securely. We never see your password.
                            </div>
                        </div>
                        <p className="text-[10px] text-center text-slate-400 leading-tight">
                            By signing in, you agree to allow LinguaFlow to process your profile data to personalize your learning plan using AI.
                        </p>
                    </div>
                </>
            )}
        </div>
      </div>
    </div>
  );
};

export default LoginModal;
