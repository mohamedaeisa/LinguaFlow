import React, { useState, useEffect, useRef, useCallback } from 'react';
import { LiveClient } from './services/liveService';
import { ACCENT_OPTIONS, MODEL_NAME } from './constants';
import { AccentOption, ChatTurn, ConnectionState, AppView } from './types';
import AudioVisualizer from './components/AudioVisualizer';
import ChatMessage from './components/ChatMessage';
import AccentCoach from './components/AccentCoach';
import ThinkSwitch from './components/ThinkSwitch';
import MistakeDetector from './components/MistakeDetector';
import PlacementTest from './components/PlacementTest';
import LoginModal from './components/LoginModal'; // New Import
import { useAuth } from './context/AuthContext'; // New Import
import { 
  Mic, 
  Settings, 
  Globe, 
  MessageSquare, 
  AlertCircle, 
  Sparkles, 
  ChevronDown, 
  Send, 
  X,
  Pause,
  Play,
  Square,
  PanelRightOpen,
  Activity,
  Mic2,
  GraduationCap,
  Lightbulb,
  AlertTriangle,
  LogOut,
  User as UserIcon
} from 'lucide-react';

const liveClient = new LiveClient();

const App: React.FC = () => {
  const { user, isLoading: isAuthLoading, welcomeMsg, logout } = useAuth(); // Auth Hook
  const [showLogin, setShowLogin] = useState(false);
  const [hasShownWelcome, setHasShownWelcome] = useState(false);

  // Existing State
  const [selectedAccent, setSelectedAccent] = useState<AccentOption>(ACCENT_OPTIONS[0]);
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [transcripts, setTranscripts] = useState<ChatTurn[]>([]);
  const [currentInput, setCurrentInput] = useState<string>('');
  const [currentOutput, setCurrentOutput] = useState<string>('');
  const [isAccentDropdownOpen, setIsAccentDropdownOpen] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [isPaused, setIsPaused] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  
  const [currentView, setCurrentView] = useState<AppView>('studio');

  const scrollRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Require Login on Mount if not loading
  useEffect(() => {
    if (!isAuthLoading && !user) {
        setShowLogin(true);
    }
  }, [isAuthLoading, user]);

  // Show Welcome Toast when AI Message arrives
  useEffect(() => {
      if (welcomeMsg && !hasShownWelcome) {
          // Could implement a toast here, for now using errorMsg logic or console
          console.log("AI Welcome:", welcomeMsg);
          setHasShownWelcome(true);
      }
  }, [welcomeMsg, hasShownWelcome]);

  // Auto-scroll transcript
  useEffect(() => {
    if (isTranscriptOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts, currentInput, currentOutput, isTranscriptOpen]);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsAccentDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAudioLevel = useCallback((level: number) => {
      setAudioLevel(prev => prev * 0.8 + level * 0.2);
  }, []);

  const handleAiSpeakingChange = useCallback((speaking: boolean) => {
      setIsAiSpeaking(speaking);
  }, []);

  useEffect(() => {
    liveClient.playbackRate = playbackSpeed;
  }, [playbackSpeed]);

  useEffect(() => {
      liveClient.onAudioLevel = handleAudioLevel;
      liveClient.onAiSpeaking = handleAiSpeakingChange;
      
      liveClient.onTranscriptUpdate = (turn) => {
        if (turn.role === 'user') {
            setCurrentInput(prev => prev + turn.text);
        } else {
            setCurrentOutput(prev => prev + turn.text);
        }
      };

      liveClient.onDisconnect = () => {
          setConnectionState(ConnectionState.DISCONNECTED);
          setIsAiSpeaking(false);
          setIsPaused(false);
      };

      return () => {
          liveClient.disconnect();
      };
  }, [handleAudioLevel, handleAiSpeakingChange]);

  useEffect(() => {
      if (currentInput.length > 0 && currentOutput.length > 0) {
           setTranscripts(prev => [...prev, { role: 'user', text: currentInput, timestamp: Date.now() }]);
           setCurrentInput('');
      }
  }, [currentOutput]);

  useEffect(() => {
     if (currentOutput.length > 0 && currentInput.length > 0) {
         setTranscripts(prev => [...prev, { role: 'model', text: currentOutput, timestamp: Date.now() }]);
         setCurrentOutput('');
     }
  }, [currentInput]);

  const toggleConnection = async () => {
    try {
        if (connectionState === ConnectionState.CONNECTED) {
          await liveClient.disconnect();
          setConnectionState(ConnectionState.DISCONNECTED);
          if (currentInput) setTranscripts(prev => [...prev, { role: 'user', text: currentInput, timestamp: Date.now() }]);
          if (currentOutput) setTranscripts(prev => [...prev, { role: 'model', text: currentOutput, timestamp: Date.now() }]);
          setCurrentInput('');
          setCurrentOutput('');
          setIsPaused(false);
        } else {
          setConnectionState(ConnectionState.CONNECTING);
          setErrorMsg(null);
          setTranscripts([]);
          setCurrentInput('');
          setCurrentOutput('');
          
          const config = {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: selectedAccent.voiceName } },
            },
            systemInstruction: selectedAccent.instruction,
            inputAudioTranscription: {}, 
            outputAudioTranscription: {},
          };

          await liveClient.connect(MODEL_NAME, config);
          setConnectionState(ConnectionState.CONNECTED);
        }
    } catch (e: any) {
        console.error(e);
        setConnectionState(ConnectionState.ERROR);
        setErrorMsg(e.message || "Failed to connect to Gemini Live API");
    }
  };

  const togglePause = async () => {
      const newState = !isPaused;
      setIsPaused(newState);
      if (newState) {
          await liveClient.pause();
      } else {
          await liveClient.resume();
      }
  };

  const handleAccentChange = async (accent: AccentOption) => {
      setSelectedAccent(accent);
      setIsAccentDropdownOpen(false);
      if (connectionState === ConnectionState.CONNECTED) {
          await toggleConnection(); 
      }
  };

  const handleSendText = async () => {
    if (!textInput.trim() || connectionState !== ConnectionState.CONNECTED) return;
    const textToSend = textInput.trim();
    setTextInput('');
    setTranscripts(prev => [...prev, { role: 'user', text: textToSend, timestamp: Date.now() }]);
    await liveClient.sendText(textToSend);
  };

  if (isAuthLoading) {
      return (
          <div className="h-screen w-full flex items-center justify-center bg-slate-50">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
      );
  }

  const lastMessage = transcripts.length > 0 ? transcripts[transcripts.length - 1] : null;
  const tickerText = currentOutput || currentInput || (lastMessage ? lastMessage.text : "Ready to practice.");

  return (
    <div className="flex flex-col h-screen bg-slate-50 overflow-hidden font-sans text-slate-900 relative">
      
      {/* AUTH MODAL */}
      {showLogin && <LoginModal onClose={user ? () => setShowLogin(false) : undefined} />}

      {/* 1. TOP SECTION: Header & Controls (Fixed Height) */}
      <header className="shrink-0 bg-white/80 backdrop-blur-md border-b border-indigo-50 shadow-sm z-30 sticky top-0">
        <div className="max-w-[1920px] mx-auto px-4 py-3 flex flex-col gap-3">
          
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Logo Section */}
            <div className="flex items-center gap-3 group cursor-default">
              <div className="relative bg-gradient-to-br from-indigo-600 to-violet-600 p-2.5 rounded-2xl text-white shadow-lg shadow-indigo-200 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                 <Sparkles size={22} className="animate-pulse" />
                 <div className="absolute inset-0 bg-white opacity-20 rounded-2xl animate-ping" style={{ animationDuration: '3s' }}></div>
              </div>
              <div className="flex flex-col">
                <div className="flex items-baseline gap-2">
                    <h1 className="text-xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-700 to-violet-700 leading-none tracking-tight">
                      LinguaFlow
                    </h1>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                   <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap">Developed by <span className="text-indigo-600 font-bold">Mohamed Eisa</span></span>
                   <span className="text-slate-300">•</span>
                   <div className="flex items-center gap-1">
                       {connectionState === ConnectionState.CONNECTED ? (
                         <>
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                            </span>
                            <span className="text-[10px] font-medium text-emerald-600">Online</span>
                         </>
                       ) : (
                         <>
                            <span className="h-2 w-2 rounded-full bg-slate-300"></span>
                            <span className="text-[10px] font-medium text-slate-400">Offline</span>
                         </>
                       )}
                    </div>
                </div>
              </div>
            </div>

            {/* Central Controls */}
            <div className="flex items-center gap-3">
               {/* Accent Selector */}
               <div className="relative" ref={dropdownRef}>
                <button 
                  onClick={() => setIsAccentDropdownOpen(!isAccentDropdownOpen)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 shadow-sm transition-all text-sm font-medium"
                >
                   <span className="text-lg">{selectedAccent.flag}</span>
                   <span className="hidden md:inline text-slate-700">{selectedAccent.name}</span>
                   <ChevronDown size={14} className="text-slate-400" />
                </button>
                {isAccentDropdownOpen && (
                  <div className="absolute top-full mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 p-1 z-50 animate-in fade-in zoom-in-95 duration-100">
                      {ACCENT_OPTIONS.map(accent => (
                          <button
                              key={accent.id}
                              onClick={() => handleAccentChange(accent)}
                              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm flex items-center gap-3 hover:bg-slate-50 transition-colors ${selectedAccent.id === accent.id ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-700'}`}
                          >
                              <span className="text-lg">{accent.flag}</span>
                              <span>{accent.name}</span>
                          </button>
                      ))}
                  </div>
                )}
              </div>

               {/* Main Action Button */}
               <button
                  type="button"
                  onClick={toggleConnection}
                  disabled={connectionState === ConnectionState.CONNECTING}
                  className={`group flex items-center gap-2 px-5 py-2.5 rounded-full font-bold shadow-md transition-all duration-300 ${
                    connectionState === ConnectionState.CONNECTED
                      ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 hover:shadow-rose-100'
                      : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:shadow-lg hover:shadow-indigo-200 hover:-translate-y-0.5'
                  }`}
               >
                  {connectionState === ConnectionState.CONNECTED ? (
                       <Square size={18} fill="currentColor" className="group-hover:scale-110 transition-transform"/> 
                  ) : (
                       <Mic size={20} className="group-hover:scale-110 transition-transform" />
                  )}
                  <span className="whitespace-nowrap">
                      {connectionState === ConnectionState.CONNECTED ? 'End Session' : "Let's Practice"}
                  </span>
               </button>

               {/* Pause Control (Only when connected) */}
               {connectionState === ConnectionState.CONNECTED && (
                  <button
                    type="button"
                    onClick={togglePause}
                    className={`p-2.5 rounded-full border transition-all ${
                       isPaused 
                        ? 'bg-amber-50 border-amber-200 text-amber-600' 
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-indigo-600'
                    }`}
                  >
                     {isPaused ? <Play size={20} fill="currentColor"/> : <Pause size={20} fill="currentColor"/>}
                  </button>
               )}
            </div>

            {/* Right Actions - USER PROFILE */}
            <div className="flex items-center gap-3">
               {/* Mini Visualizer */}
               <div className="hidden md:flex h-9 w-28 items-center justify-center bg-slate-50/50 rounded-xl border border-slate-100 px-2 backdrop-blur-sm">
                  <AudioVisualizer 
                      isActive={connectionState === ConnectionState.CONNECTED && !isPaused} 
                      audioLevel={isPaused ? 0 : audioLevel} 
                      barCount={8} 
                      minHeight={4}
                      maxHeight={18}
                  />
               </div>
               
               {user ? (
                   <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                      {user.picture ? (
                        <img src={user.picture} alt="Profile" className="w-8 h-8 rounded-full border border-slate-200" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center"><UserIcon size={16}/></div>
                      )}
                      <button 
                        onClick={logout} 
                        className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-rose-500 transition-colors"
                        title="Sign Out"
                      >
                          <LogOut size={18} />
                      </button>
                   </div>
               ) : (
                   <button 
                    onClick={() => setShowLogin(true)}
                    className="text-sm font-bold text-indigo-600 hover:text-indigo-700"
                   >
                       Sign In
                   </button>
               )}

               <button 
                 onClick={() => setIsTranscriptOpen(true)}
                 className="p-2.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 rounded-xl transition-colors relative border border-transparent hover:border-indigo-100"
                 title="Open Transcript"
               >
                 <PanelRightOpen size={20} />
                 {transcripts.length > 0 && (
                   <span className="absolute top-2 right-2 w-2 h-2 bg-indigo-500 rounded-full border border-white"></span>
                 )}
               </button>
            </div>
          </div>

          {/* Live Ticker Bar */}
          <div className="bg-slate-50/80 backdrop-blur-sm rounded-lg border border-slate-200/60 px-4 py-2 flex items-center gap-3 shadow-inner">
             <div className="shrink-0 flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider border-r border-slate-200 pr-3">
                <Activity size={14} /> Live
             </div>
             <p className="text-sm text-slate-600 truncate font-medium">
                {connectionState === ConnectionState.CONNECTED ? (
                   <span className={isAiSpeaking ? "text-indigo-600" : "text-slate-600"}>
                     {isAiSpeaking ? "AI: " : "You: "} {tickerText}
                   </span>
                ) : (
                  "Session disconnected. Press Let's Practice to begin."
                )}
             </p>
          </div>

        </div>
      </header>

      {/* 2. MAIN CONTENT AREA (Scrollable) */}
      <main className="flex-1 relative overflow-y-auto pb-28 bg-white/50 min-h-full">
          
          {welcomeMsg && hasShownWelcome && (
             <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-indigo-600 text-white px-6 py-2 rounded-full shadow-lg shadow-indigo-200/50 text-sm font-medium animate-in slide-in-from-top-4 fade-out duration-5000">
                ✨ {welcomeMsg}
             </div>
          )}

          {currentView === 'studio' && (
              <div className="h-full flex flex-col p-4 max-w-7xl mx-auto animate-in fade-in duration-300">
                  {/* Accent Coach takes center stage */}
                  <div className="flex-1 min-h-[500px]">
                      <AccentCoach 
                        currentText={currentInput || lastMessage?.text || ""}
                        isUserSpeaking={connectionState === ConnectionState.CONNECTED && !isAiSpeaking} 
                        audioLevel={audioLevel}
                      />
                  </div>
              </div>
          )}

          {currentView === 'logic' && (
              <div className="min-h-full p-4 max-w-7xl mx-auto animate-in fade-in duration-300">
                  <ThinkSwitch />
              </div>
          )}

          {currentView === 'mistakes' && (
              <div className="min-h-full p-4 max-w-7xl mx-auto animate-in fade-in duration-300">
                  <MistakeDetector 
                     currentInput={currentInput}
                     transcripts={transcripts}
                  />
              </div>
          )}

          {currentView === 'placement' && (
              <div className="min-h-full p-4 max-w-7xl mx-auto animate-in fade-in duration-300">
                  <PlacementTest />
              </div>
          )}

      </main>

      {/* 3. FIXED BOTTOM NAVIGATION BAR */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-40 safe-area-bottom">
          <div className="max-w-lg mx-auto flex justify-around p-2">
              <button 
                onClick={() => setCurrentView('studio')}
                className={`flex flex-col items-center gap-1 p-2 rounded-xl w-20 transition-all ${currentView === 'studio' ? 'text-indigo-600 bg-indigo-50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
              >
                  <Mic2 size={24} className={currentView === 'studio' ? 'fill-current' : ''} />
                  <span className="text-[10px] font-bold">Studio</span>
              </button>
              
              <button 
                onClick={() => setCurrentView('logic')}
                className={`flex flex-col items-center gap-1 p-2 rounded-xl w-20 transition-all ${currentView === 'logic' ? 'text-rose-600 bg-rose-50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
              >
                  <Lightbulb size={24} className={currentView === 'logic' ? 'fill-current' : ''} />
                  <span className="text-[10px] font-bold">Logic</span>
              </button>

              <button 
                onClick={() => setCurrentView('mistakes')}
                className={`flex flex-col items-center gap-1 p-2 rounded-xl w-20 transition-all ${currentView === 'mistakes' ? 'text-amber-600 bg-amber-50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
              >
                  <AlertTriangle size={24} className={currentView === 'mistakes' ? 'fill-current' : ''} />
                  <span className="text-[10px] font-bold">Mistakes</span>
              </button>

               <button 
                onClick={() => setCurrentView('placement')}
                className={`flex flex-col items-center gap-1 p-2 rounded-xl w-20 transition-all ${currentView === 'placement' ? 'text-purple-600 bg-purple-50' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50'}`}
              >
                  <GraduationCap size={24} className={currentView === 'placement' ? 'fill-current' : ''} />
                  <span className="text-[10px] font-bold">Placement</span>
              </button>
          </div>
      </div>

      {/* 4. TRANSCRIPT DRAWER (Overlay) */}
      {isTranscriptOpen && (
        <>
          <div 
             className="absolute inset-0 bg-black/20 backdrop-blur-sm z-50 transition-opacity"
             onClick={() => setIsTranscriptOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-[60] flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
             
             {/* Drawer Header */}
             <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-2">
                   <MessageSquare size={18} className="text-indigo-600" />
                   <h2 className="font-semibold text-slate-800">Transcript</h2>
                </div>
                <button 
                  onClick={() => setIsTranscriptOpen(false)}
                  className="p-1.5 hover:bg-slate-200 rounded-full text-slate-500 transition-colors"
                >
                   <X size={18} />
                </button>
             </div>

             {/* Transcript List */}
             <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50" ref={scrollRef}>
                {transcripts.length === 0 ? (
                   <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-2">
                      <MessageSquare size={32} className="opacity-20" />
                      <p className="text-sm">No conversation yet.</p>
                   </div>
                ) : (
                    transcripts.map((turn, i) => (
                        <ChatMessage key={i} turn={turn} />
                    ))
                )}
                {/* Live Partial Bubbles */}
                {currentInput && (
                    <ChatMessage turn={{ role: 'user', text: currentInput, timestamp: Date.now(), isPartial: true }} />
                )}
                {(currentOutput || (isAiSpeaking && !currentOutput)) && (
                    <ChatMessage 
                        turn={{ role: 'model', text: currentOutput, timestamp: Date.now(), isPartial: true }} 
                        isSpeaking={isAiSpeaking}
                    />
                )}
             </div>

             {/* Chat Input */}
             {connectionState === ConnectionState.CONNECTED && (
                 <div className="p-4 border-t border-slate-200 bg-white">
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full px-3 py-2 border border-slate-200 focus-within:border-indigo-300 focus-within:ring-2 focus-within:ring-indigo-100 transition-all">
                       <input 
                          type="text" 
                          value={textInput}
                          onChange={(e) => setTextInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
                          placeholder={isPaused ? "Paused..." : "Type message..."}
                          disabled={isPaused}
                          className="flex-1 bg-transparent border-none focus:ring-0 text-sm placeholder:text-slate-400"
                       />
                       <button 
                          onClick={handleSendText}
                          disabled={!textInput.trim() || isPaused}
                          className="p-1.5 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors"
                       >
                          <Send size={14} />
                       </button>
                    </div>
                 </div>
             )}
          </div>
        </>
      )}

      {/* Global Error Toast */}
      {errorMsg && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[70] bg-rose-50 border border-rose-200 text-rose-600 px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-4">
           <AlertCircle size={20} />
           <span className="text-sm font-medium">{errorMsg}</span>
           <button onClick={() => setErrorMsg(null)} className="ml-2 hover:bg-rose-100 p-1 rounded-full">
              <X size={14} />
           </button>
        </div>
      )}

    </div>
  );
};

export default App;