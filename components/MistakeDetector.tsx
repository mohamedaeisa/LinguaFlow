import React, { useEffect, useState, useRef } from 'react';
import { AlertTriangle, CheckCircle, ArrowRight, Activity, ScanLine, X, History, Trash2, ChevronRight } from 'lucide-react';

interface MistakeDetectorProps {
  transcripts: { role: string; text: string }[];
  currentInput: string;
}

interface DetectedError {
  id: string;
  original: string;
  correction: string;
  explanation: string;
  timestamp: number;
  status: 'detected' | 'correcting' | 'fixed';
}

const ERROR_PATTERNS = [
  {
    regex: /\b(close|open) the (light|fire)\b/i,
    correction: "Turn off/on the light",
    explanation: "Use 'turn on/off' for electronics, not open/close."
  },
  {
    regex: /\b(make) a party\b/i,
    correction: "Throw a party",
    explanation: "We don't 'make' parties in English, we 'throw' or 'host' them."
  },
  {
    regex: /\b(married) with\b/i,
    correction: "Married to",
    explanation: "You get married 'to' a person, not 'with' them."
  },
  {
    regex: /\b(discuss) about\b/i,
    correction: "Discuss [something]",
    explanation: "'Discuss' already means 'talk about'. Don't add 'about'."
  },
  {
    regex: /\b(informations|homeworks|advices)\b/i,
    correction: "Information/Homework",
    explanation: "This is a non-count noun. It has no plural form."
  },
  {
    regex: /\b(very much)\b$/i,
    correction: "A lot",
    explanation: "At the end of a sentence, 'a lot' is more natural than 'very much'."
  },
  {
    regex: /\b(listen) (me|him|her|them|us)\b/i,
    correction: "Listen to...",
    explanation: "The verb 'listen' is almost always followed by 'to'."
  },
  {
    regex: /\b(explain) (me|him|her)\b/i,
    correction: "Explain to...",
    explanation: "You cannot explain a person. You explain [something] *to* a person."
  },
  {
    regex: /\b(lose) (the )?weight\b/i,
    correction: "Lose weight",
    explanation: "We don't usually use 'the' before weight in this context."
  },
  {
    regex: /\b(bored) (about|from)\b/i,
    correction: "Bored with / by",
    explanation: "We say bored 'with' or 'by' something, rarely 'about'."
  },
  {
    regex: /\b(depend) (of)\b/i,
    correction: "Depend on",
    explanation: "Always 'depend on', never 'depend of'."
  }
];

const MistakeDetector: React.FC<MistakeDetectorProps> = ({ transcripts, currentInput }) => {
  const [errors, setErrors] = useState<DetectedError[]>([]);
  const processedTextRef = useRef<Set<string>>(new Set());
  const [isScanning, setIsScanning] = useState(false);

  // Function to scan text and add errors
  const scanText = (text: string) => {
    if (!text || text.length < 3) {
        setIsScanning(false);
        return;
    }
    
    setIsScanning(true);

    ERROR_PATTERNS.forEach(pattern => {
      const match = text.match(pattern.regex);
      if (match) {
        // Create a unique key using the match index + text length to capture it once per occurrence stream
        const key = `${match[0]}-${match.index}-${text.length}`; 
        const generalKey = `${match[0]}-${match.index}`;
        
        const alreadyFound = Array.from(processedTextRef.current).some((k: string) => k.startsWith(generalKey));

        if (!alreadyFound) {
          processedTextRef.current.add(key);
          
          const newError: DetectedError = {
            id: Date.now().toString() + Math.random(),
            original: match[0],
            correction: pattern.correction,
            explanation: pattern.explanation,
            timestamp: Date.now(),
            status: 'detected'
          };

          setErrors(prev => [newError, ...prev]);

          // Trigger animation sequence for the new error
          setTimeout(() => {
            setErrors(prev => prev.map(e => e.id === newError.id ? { ...e, status: 'correcting' } : e));
            setTimeout(() => {
                setErrors(prev => prev.map(e => e.id === newError.id ? { ...e, status: 'fixed' } : e));
            }, 1500);
          }, 2000);
        }
      }
    });
  };

  // Monitor live input
  useEffect(() => {
    scanText(currentInput);
  }, [currentInput]);

  // Monitor committed transcripts
  useEffect(() => {
    transcripts.filter(t => t.role === 'user').forEach(t => scanText(t.text));
  }, [transcripts]);

  const latestError = errors[0]; // The most recent error is always at index 0

  return (
    <div className="flex flex-col gap-6 h-full max-w-4xl mx-auto w-full">
      
      {/* 1. TOP HALF: Header & Live Detection */}
      <div className="flex-none flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div>
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <span className="p-2 bg-rose-100 text-rose-600 rounded-lg"><AlertTriangle size={20}/></span>
                    Mistake Detector
                </h2>
                <p className="text-slate-500 text-sm mt-1">Real-time scanner for common English errors.</p>
            </div>
            {isScanning && (
                <div className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold border border-emerald-100 flex items-center gap-2 animate-pulse">
                    <Activity size={14} /> ACTIVE
                </div>
            )}
          </div>

          {/* Live Analysis Box */}
          <div className="bg-slate-900 rounded-xl p-4 shadow-lg border border-slate-700 relative overflow-hidden min-h-[80px] flex flex-col justify-center">
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent opacity-50 animate-pulse"></div>
             <p className="font-mono text-lg text-slate-200 leading-relaxed break-words">
                {currentInput ? (
                    <>
                       {currentInput}
                       <span className="inline-block w-2 h-5 bg-emerald-500 ml-1 align-middle animate-pulse"></span>
                    </>
                ) : (
                    <span className="text-slate-600 italic text-sm">Listening... try saying "I want to close the light"</span>
                )}
             </p>
          </div>

          {/* ACTIVE SPOTLIGHT (Most Recent Error) */}
          {latestError && latestError.status !== 'fixed' && (
              <div className="relative overflow-hidden bg-white rounded-xl shadow-lg border border-rose-100 animate-in slide-in-from-top-4 duration-500 ring-4 ring-rose-50/50">
                   <div className="p-5 flex flex-col items-center text-center gap-3">
                        <span className="text-xs font-bold text-rose-500 uppercase tracking-widest animate-pulse">
                            Mistake Detected!
                        </span>
                        <div className="text-xl font-medium text-slate-800 line-through decoration-rose-400 decoration-2 opacity-70">
                            "{latestError.original}"
                        </div>
                        <ArrowRight className="text-slate-300 rotate-90" />
                        <div className={`text-2xl font-bold text-emerald-600 transition-all duration-500 ${latestError.status === 'correcting' ? 'opacity-100 scale-110' : 'opacity-0 scale-90'}`}>
                            "{latestError.correction}"
                        </div>
                   </div>
              </div>
          )}
      </div>

      {/* 2. BOTTOM HALF: Summary List (The Fixes) */}
      <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
          <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between shrink-0">
             <h3 className="font-bold text-slate-700 flex items-center gap-2 text-sm uppercase tracking-wider">
                <History size={16} /> Session Summary
             </h3>
             <div className="flex items-center gap-3">
                 <span className="text-xs font-medium text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                    {errors.length} Found
                 </span>
                 {errors.length > 0 && (
                     <button 
                        onClick={() => { setErrors([]); processedTextRef.current.clear(); }}
                        className="text-slate-400 hover:text-rose-500 transition-colors"
                        title="Clear History"
                     >
                        <Trash2 size={16} />
                     </button>
                 )}
             </div>
          </div>
          
          <div className="flex-1 overflow-y-auto p-0">
             {errors.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8 space-y-3">
                    <ScanLine size={32} className="opacity-20"/>
                    <p className="text-sm">Speak naturally. Mistakes will be listed here.</p>
                </div>
             ) : (
                <div className="divide-y divide-slate-50">
                    {errors.map((error) => (
                        <div key={error.id} className="p-4 hover:bg-slate-50 transition-colors group">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                {/* Problem -> Solution */}
                                <div className="flex-1 flex items-center gap-4">
                                    <div className="flex items-center gap-2 text-rose-500 font-medium line-through decoration-rose-300 opacity-80 shrink-0">
                                        <X size={14} /> "{error.original}"
                                    </div>
                                    <ChevronRight size={16} className="text-slate-300 shrink-0" />
                                    <div className="flex items-center gap-2 text-emerald-600 font-bold shrink-0">
                                        <CheckCircle size={14} /> "{error.correction}"
                                    </div>
                                </div>
                                
                                {/* Explanation */}
                                <div className="text-xs text-slate-500 border-l-2 border-indigo-100 pl-3 md:max-w-xs italic">
                                    {error.explanation}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
             )}
          </div>
      </div>

    </div>
  );
};

export default MistakeDetector;