
import React, { useState, useRef, useEffect } from 'react';
import { Mic, Clock, Zap, CheckCircle2, BarChart3, Loader2, ArrowRight, BookOpen, Target, Volume2, StopCircle, RefreshCw } from 'lucide-react';
import { generatePlacementContent, evaluatePlacement } from '../services/liveService';

const CEFR_DATA: Record<string, { label: string; color: string; height: string; plan: string[] }> = {
  'A1': { 
    label: 'Beginner', 
    color: 'bg-emerald-300', 
    height: 'h-16',
    plan: ['Basic Greetings & Introductions', 'Present Simple Tense', 'Numbers & Common Nouns']
  },
  'A2': { 
    label: 'Elementary', 
    color: 'bg-emerald-400', 
    height: 'h-24',
    plan: ['Daily Routines Description', 'Past Simple Tense', 'Shopping & Travel Vocab']
  },
  'B1': { 
    label: 'Intermediate', 
    color: 'bg-amber-300', 
    height: 'h-32',
    plan: ['Opinions & Future Plans', 'Conditionals (First/Second)', 'Professional Email Writing']
  },
  'B2': { 
    label: 'Upper Int.', 
    color: 'bg-amber-400', 
    height: 'h-40',
    plan: ['Complex Arguments', 'Phrasal Verbs Mastery', 'Nuance & Idioms']
  },
  'C1': { 
    label: 'Advanced', 
    color: 'bg-rose-400', 
    height: 'h-48',
    plan: ['Academic Discourse', 'Subtlety & Humor', 'Abstract Concepts']
  },
  'C2': { 
    label: 'Mastery', 
    color: 'bg-purple-500', 
    height: 'h-56',
    plan: ['Native-level Fluency', 'Literary Analysis', 'Dialect Nuances']
  },
};

type TestStage = 'intro' | 'reading_intro' | 'reading_record' | 'speaking_intro' | 'speaking_record' | 'analyzing' | 'results';

const PlacementTest: React.FC = () => {
  const [stage, setStage] = useState<TestStage>('intro');
  const [audioLevel, setAudioLevel] = useState(0);
  const [progress, setProgress] = useState(0);
  const [resultLevel, setResultLevel] = useState<string>('B1');
  const [customPlan, setCustomPlan] = useState<string[]>([]);
  const [reasoning, setReasoning] = useState<string>('');
  
  // Dynamic Content State
  const [readingPassage, setReadingPassage] = useState<string>('');
  const [speakingTopic, setSpeakingTopic] = useState<string>('');
  const [isLoadingContent, setIsLoadingContent] = useState(false);
  
  // Audio capture state
  const [readingAudioBlob, setReadingAudioBlob] = useState<string | null>(null);
  const [speakingAudioBlob, setSpeakingAudioBlob] = useState<string | null>(null);

  // Use a ref to track stage in async callbacks (prevents stale closure issues)
  const stageRef = useRef<TestStage>(stage);
  useEffect(() => { stageRef.current = stage; }, [stage]);
  
  // Audio Analysis Refs
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  
  // Recorder Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>('audio/webm'); // Store mimeType to persist across cleanup

  const cleanupAudio = () => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    
    // Stop Recorder
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
    }
    
    // Stop tracks
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    
    // Close context
    if (audioContextRef.current) audioContextRef.current.close();
    
    streamRef.current = null;
    audioContextRef.current = null;
    analyserRef.current = null;
    mediaRecorderRef.current = null;
  };

  useEffect(() => {
    return () => cleanupAudio();
  }, []);

  const handleStartTest = async () => {
      setIsLoadingContent(true);
      try {
          const content = await generatePlacementContent();
          setReadingPassage(content.readingPassage);
          setSpeakingTopic(content.speakingTopic);
          setStage('reading_intro');
      } catch (e) {
          console.error("Failed to generate content", e);
          setReadingPassage("Learning a new language opens up a world of opportunities. It allows you to connect with people from different cultures. Consistency is key.");
          setSpeakingTopic("Describe your favorite hobby.");
          setStage('reading_intro');
      } finally {
          setIsLoadingContent(false);
      }
  };

  // Helper to convert Blob to base64 string
  const blobToBase64 = (blob: Blob): Promise<string> => {
      return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
              const base64 = reader.result as string;
              // Remove data url prefix (e.g. "data:audio/webm;base64,")
              const base64Data = base64.split(',')[1];
              resolve(base64Data);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
      });
  };

  const finishRecording = () => {
    // This function triggers the recorder stop logic
    // The actual state transition happens in the recorder's onstop event
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
    } else {
        // Fallback if recorder wasn't running for some reason
        transitionStage();
    }
  };

  const transitionStage = async (audioBase64?: string) => {
      cleanupAudio();
      const currentStage = stageRef.current;

      if (currentStage === 'reading_record') {
          if (audioBase64) setReadingAudioBlob(audioBase64);
          setStage('speaking_intro');
      } else if (currentStage === 'speaking_record') {
          if (audioBase64) setSpeakingAudioBlob(audioBase64);
          // Small delay to ensure state update before analysis
          setTimeout(() => analyzeResults(audioBase64), 100);
      }
  };

  const handleManualStop = () => {
      finishRecording();
  };

  const getSupportedMimeType = (): string | undefined => {
      const types = [
          'audio/webm',
          'audio/mp4',
          'audio/ogg',
          'audio/wav',
          'audio/webm;codecs=opus'
      ];
      for (const type of types) {
          if (MediaRecorder.isTypeSupported(type)) {
              return type;
          }
      }
      return undefined;
  };

  const startRecording = async (nextStage: TestStage, durationMs: number) => {
    try {
      cleanupAudio(); // Ensure clean slate
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioContext;
      
      // Visualizer setup
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      // Recorder setup
      const mimeType = getSupportedMimeType();
      const options = mimeType ? { mimeType } : undefined;
      const mediaRecorder = new MediaRecorder(stream, options);
      
      mediaRecorderRef.current = mediaRecorder;
      // Capture the actual mimeType being used, fallback to detection, then default
      mimeTypeRef.current = mediaRecorder.mimeType || mimeType || 'audio/webm';
      
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
              chunksRef.current.push(e.data);
          }
      };

      mediaRecorder.onstop = async () => {
          const blob = new Blob(chunksRef.current, { type: mimeTypeRef.current });
          const base64 = await blobToBase64(blob);
          transitionStage(base64);
      };

      mediaRecorder.start();

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      setStage(nextStage);
      
      const startTime = Date.now();
      
      const analyze = () => {
        analyser.getByteFrequencyData(dataArray);
        
        // Calculate RMS for visualizer
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i] * dataArray[i];
        }
        const rms = Math.sqrt(sum / dataArray.length);
        const normalized = Math.min(1, rms / 128); 
        
        setAudioLevel(normalized);

        // Progress Update
        const elapsed = Date.now() - startTime;
        const p = Math.min(100, (elapsed / durationMs) * 100);
        setProgress(p);

        if (elapsed < durationMs) {
          animationFrameRef.current = requestAnimationFrame(analyze);
        } else {
          finishRecording();
        }
      };

      analyze();

    } catch (err) {
      console.error("Microphone access denied", err);
      alert("Microphone access is required for the placement test.");
    }
  };

  const analyzeResults = async (finalSpeakingAudio?: string) => {
    setStage('analyzing');
    
    // We need both audio files
    const sAudio = finalSpeakingAudio || speakingAudioBlob;
    const rAudio = readingAudioBlob;

    if (!sAudio || !rAudio) {
        console.error("Missing audio data");
        // Fallback simulation
        setResultLevel('B1');
        setCustomPlan(CEFR_DATA['B1'].plan);
        setReasoning("Audio capture failed. Showing fallback results.");
        setStage('results');
        return;
    }

    try {
        const result = await evaluatePlacement(
            rAudio, 
            sAudio, 
            readingPassage, 
            speakingTopic,
            mimeTypeRef.current || 'audio/webm' // Ensure no empty string
        );
        
        setResultLevel(result.level);
        setCustomPlan(result.plan);
        setReasoning(result.reasoning);
        setStage('results');
    } catch (e) {
        console.error("Analysis failed", e);
        setResultLevel('B1');
        setCustomPlan(CEFR_DATA['B1'].plan);
        setReasoning("Could not complete AI analysis. Please check your connection.");
        setStage('results');
    }
  };

  const resetTest = () => {
    cleanupAudio();
    setStage('intro');
    setProgress(0);
    setAudioLevel(0);
    setReadingAudioBlob(null);
    setSpeakingAudioBlob(null);
  };

  return (
    <div className="min-h-full w-full max-w-4xl mx-auto p-4 flex flex-col pb-12">
      
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
         <div>
            <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <span className="p-2 bg-indigo-100 text-indigo-600 rounded-lg"><Zap size={20}/></span>
                Smart Placement Test
            </h2>
            <p className="text-slate-500 text-sm mt-1">AI-powered analysis to find your exact CEFR level.</p>
         </div>
         {stage !== 'intro' && stage !== 'results' && (
             <button onClick={resetTest} className="text-slate-400 hover:text-rose-500 transition-colors">
                 <RefreshCw size={18} />
             </button>
         )}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center min-h-[400px]">
        
        {/* 1. INTRO */}
        {stage === 'intro' && (
           <div className="w-full max-w-2xl bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center animate-in fade-in zoom-in-95 duration-300">
               <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Mic size={32} className="text-indigo-600" />
               </div>
               
               <h3 className="text-2xl font-bold text-slate-900 mb-3">Ready to find your level?</h3>
               <p className="text-slate-600 mb-8 max-w-lg mx-auto leading-relaxed">
                  This test has two parts: <strong>Reading</strong> (to check pronunciation) and <strong>Free Speech</strong> (to check vocabulary). It takes about 2 minutes.
               </p>

               <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 text-left">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                     <Clock className="text-emerald-500 mb-2" size={20} />
                     <div className="font-bold text-slate-900">2 Minutes</div>
                     <div className="text-xs text-slate-500">Quick assessment</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                     <BarChart3 className="text-amber-500 mb-2" size={20} />
                     <div className="font-bold text-slate-900">Instant Result</div>
                     <div className="text-xs text-slate-500">CEFR Level (A1-C2)</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                     <Target className="text-purple-500 mb-2" size={20} />
                     <div className="font-bold text-slate-900">Custom Plan</div>
                     <div className="text-xs text-slate-500">Tailored curriculum</div>
                  </div>
               </div>

               <button 
                  onClick={handleStartTest}
                  disabled={isLoadingContent}
                  className="px-8 py-3.5 bg-indigo-600 text-white rounded-full font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:scale-105 transition-all flex items-center gap-2 mx-auto text-sm sm:text-base disabled:opacity-70 disabled:hover:scale-100"
               >
                  {isLoadingContent ? (
                      <>
                        <Loader2 size={18} className="animate-spin" /> Generating Test...
                      </>
                  ) : (
                      <>Start Assessment <ArrowRight size={18} /></>
                  )}
               </button>
           </div>
        )}

        {/* 2. READING STAGE */}
        {(stage === 'reading_intro' || stage === 'reading_record') && (
            <div className="w-full max-w-2xl animate-in slide-in-from-right duration-300">
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="bg-indigo-50 px-6 py-4 border-b border-indigo-100 flex justify-between items-center">
                        <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">Part 1: Reading</span>
                        <div className="text-xs text-indigo-400 font-mono">Fluency Check</div>
                    </div>
                    <div className="p-8 text-center">
                        <p className="text-slate-500 text-sm mb-6">Read the following passage aloud clearly.</p>
                        <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 text-lg md:text-xl font-medium text-slate-800 leading-relaxed mb-8 font-serif">
                            "{readingPassage}"
                        </div>

                        {stage === 'reading_intro' ? (
                            <button 
                                onClick={() => startRecording('reading_record', 60000)} // 60s
                                className="w-full sm:w-auto px-8 py-3 bg-indigo-600 text-white rounded-full font-bold hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2 mx-auto"
                            >
                                <Mic size={18} /> Start Recording
                            </button>
                        ) : (
                            <div className="flex flex-col items-center gap-4">
                                <div className="flex items-center gap-2 text-rose-500 font-bold animate-pulse">
                                    <span className="w-3 h-3 bg-rose-500 rounded-full"></span>
                                    Recording...
                                </div>
                                {/* Visualizer Bar */}
                                <div className="flex items-end justify-center gap-1 h-12 w-32 mb-2">
                                    {[...Array(8)].map((_, i) => (
                                        <div 
                                            key={i} 
                                            className="w-2 bg-rose-400 rounded-full transition-all duration-75"
                                            style={{ height: `${Math.max(4, audioLevel * (Math.random() * 40 + 10))}px` }}
                                        />
                                    ))}
                                </div>
                                
                                <button 
                                    onClick={handleManualStop}
                                    className="px-6 py-2 bg-slate-100 text-slate-600 rounded-full text-sm font-semibold hover:bg-rose-50 hover:text-rose-600 border border-slate-200 transition-all flex items-center gap-2"
                                >
                                    <StopCircle size={16} /> I'm Done
                                </button>

                                <div className="w-full bg-slate-100 rounded-full h-2 mt-4 overflow-hidden">
                                    <div 
                                        className="bg-rose-500 h-full transition-all duration-1000 ease-linear" 
                                        style={{ width: `${progress}%` }}
                                    ></div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* 3. SPEAKING STAGE */}
        {(stage === 'speaking_intro' || stage === 'speaking_record') && (
            <div className="w-full max-w-2xl animate-in slide-in-from-right duration-300">
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="bg-purple-50 px-6 py-4 border-b border-purple-100 flex justify-between items-center">
                        <span className="text-xs font-bold text-purple-600 uppercase tracking-wider">Part 2: Speaking</span>
                        <div className="text-xs text-purple-400 font-mono">Vocabulary Check</div>
                    </div>
                    <div className="p-8 text-center">
                        <p className="text-slate-500 text-sm mb-6">Answer the following question freely (speak for at least 20s).</p>
                        <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 text-lg font-bold text-slate-800 mb-8">
                            "{speakingTopic}"
                        </div>

                        {stage === 'speaking_intro' ? (
                            <button 
                                onClick={() => startRecording('speaking_record', 60000)} // 60s
                                className="w-full sm:w-auto px-8 py-3 bg-purple-600 text-white rounded-full font-bold hover:bg-purple-700 transition-colors flex items-center justify-center gap-2 mx-auto"
                            >
                                <Mic size={18} /> Start Answer
                            </button>
                        ) : (
                            <div className="flex flex-col items-center gap-4">
                                <div className="flex items-center gap-2 text-rose-500 font-bold animate-pulse">
                                    <span className="w-3 h-3 bg-rose-500 rounded-full"></span>
                                    Recording...
                                </div>
                                {/* Visualizer Bar */}
                                <div className="flex items-end justify-center gap-1 h-12 w-32 mb-2">
                                    {[...Array(8)].map((_, i) => (
                                        <div 
                                            key={i} 
                                            className="w-2 bg-purple-400 rounded-full transition-all duration-75"
                                            style={{ height: `${Math.max(4, audioLevel * (Math.random() * 40 + 10))}px` }}
                                        />
                                    ))}
                                </div>
                                
                                <button 
                                    onClick={handleManualStop}
                                    className="px-6 py-2 bg-slate-100 text-slate-600 rounded-full text-sm font-semibold hover:bg-rose-50 hover:text-rose-600 border border-slate-200 transition-all flex items-center gap-2"
                                >
                                    <StopCircle size={16} /> I'm Done
                                </button>

                                <div className="w-full bg-slate-100 rounded-full h-2 mt-4 overflow-hidden">
                                    <div 
                                        className="bg-purple-500 h-full transition-all duration-1000 ease-linear" 
                                        style={{ width: `${progress}%` }}
                                    ></div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        )}

        {/* 4. ANALYZING */}
        {stage === 'analyzing' && (
            <div className="text-center animate-in fade-in duration-500">
                <div className="relative w-24 h-24 mx-auto mb-6">
                    <div className="absolute inset-0 border-4 border-slate-100 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-indigo-600 rounded-full border-t-transparent animate-spin"></div>
                    <Zap className="absolute inset-0 m-auto text-indigo-600 animate-pulse" size={32} />
                </div>
                <h3 className="text-xl font-bold text-slate-800 mb-2">Analyzing your speech...</h3>
                <p className="text-slate-500">Checking phonemes, grammar, and fluency.</p>
            </div>
        )}

        {/* 5. RESULTS */}
        {stage === 'results' && (
            <div className="w-full animate-in slide-in-from-bottom-8 duration-500">
                <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
                    {/* Result Header */}
                    <div className={`${CEFR_DATA[resultLevel].color} p-8 text-center relative overflow-hidden`}>
                        <div className="relative z-10">
                            <div className="text-xs font-bold text-white/80 uppercase tracking-widest mb-2">Your CEFR Level</div>
                            <div className="text-6xl font-black text-white mb-2 tracking-tighter shadow-sm">{resultLevel}</div>
                            <div className="text-2xl font-medium text-white/90">{CEFR_DATA[resultLevel].label}</div>
                        </div>
                        <div className="absolute top-0 left-0 w-full h-full opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white to-transparent"></div>
                    </div>

                    <div className="p-8">
                        {/* Reasoning */}
                        <div className="mb-8 p-4 bg-slate-50 rounded-xl border border-slate-100">
                             <h4 className="font-bold text-slate-700 mb-2 flex items-center gap-2">
                                <BookOpen size={18} /> Analysis
                             </h4>
                             <p className="text-slate-600 text-sm leading-relaxed">{reasoning}</p>
                        </div>

                        {/* Chart */}
                        <div className="mb-8">
                            <h4 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                                <BarChart3 size={18} /> Proficiency Scale
                            </h4>
                            <div className="flex items-end gap-2 h-40">
                                {Object.keys(CEFR_DATA).map((level) => {
                                    const isCurrent = level === resultLevel;
                                    const data = CEFR_DATA[level];
                                    return (
                                        <div key={level} className="flex-1 flex flex-col items-center gap-2 group">
                                            <div className={`w-full rounded-t-lg transition-all duration-500 ${isCurrent ? data.color : 'bg-slate-100'} ${data.height} group-hover:bg-opacity-80 relative`}>
                                                {isCurrent && (
                                                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded shadow-lg whitespace-nowrap animate-bounce">
                                                        You are here
                                                    </div>
                                                )}
                                            </div>
                                            <span className={`text-xs font-bold ${isCurrent ? 'text-slate-800' : 'text-slate-400'}`}>{level}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Custom Plan */}
                        <div>
                            <h4 className="font-bold text-slate-700 mb-4 flex items-center gap-2">
                                <Target size={18} /> Your Custom Plan
                            </h4>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {customPlan.map((item, i) => (
                                    <div key={i} className="p-4 rounded-xl border border-slate-100 bg-white hover:border-indigo-200 hover:shadow-md transition-all group">
                                        <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold mb-3 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                            {i + 1}
                                        </div>
                                        <p className="text-sm font-medium text-slate-700">{item}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="mt-8 text-center">
                            <button 
                                onClick={handleStartTest}
                                className="px-6 py-3 bg-slate-800 text-white rounded-full font-bold hover:bg-slate-900 transition-colors inline-flex items-center gap-2"
                            >
                                <RefreshCw size={16} /> Retake Test
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        )}

      </div>
    </div>
  );
};

export default PlacementTest;
