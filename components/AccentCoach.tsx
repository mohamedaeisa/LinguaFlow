
import React, { useEffect, useState, useRef } from 'react';
import { Activity, Info, Award } from 'lucide-react';

interface AccentCoachProps {
  currentText: string;
  isUserSpeaking: boolean;
  audioLevel: number;
}

type PhonemeType = 'TH' | 'R' | 'L' | 'SH' | 'NEUTRAL';

interface PhonemeStats {
  value: number;
  status: 'excellent' | 'good' | 'needs_work';
  feedback: string;
}

const PHONEME_DATA: Record<PhonemeType, {
  label: string;
  symbol: string;
  tip: string;
  tonguePath: string;
  highlightPath: string;
  color: string;
  commonErrors: string[];
  praises: string[];
}> = {
  NEUTRAL: {
    label: 'Listening...',
    symbol: '...',
    tip: 'Speak naturally to analyze pronunciation.',
    tonguePath: "M 30,90 Q 60,90 85,88", 
    highlightPath: "",
    color: "text-slate-400",
    commonErrors: [],
    praises: []
  },
  TH: {
    label: 'TH Sound',
    symbol: '/θ/',
    tip: 'Tongue tip between teeth.',
    tonguePath: "M 30,90 Q 75,85 98,63",
    highlightPath: "M 82,75 Q 92,70 98,63", // Highlight Tip
    color: "text-emerald-500",
    commonErrors: ["Substituting /f/", "Substituting /s/", "Stopping airflow"],
    praises: ["Perfect placement", "Clear airflow", "Distinct sound"]
  },
  R: {
    label: 'R Sound',
    symbol: '/r/',
    tip: 'Pull tongue back, lips unrounded.',
    tonguePath: "M 30,90 Q 55,55 65,65", 
    highlightPath: "M 45,72 Q 55,55 65,65", // Highlight Curl
    color: "text-indigo-500",
    commonErrors: ["Lip rounding (/w/)", "Tapping roof", "Tongue too flat"],
    praises: ["Strong retroflex", "Rich rhotic quality", "No rounding"]
  },
  L: {
    label: 'L Sound',
    symbol: '/l/',
    tip: 'Tip touches ridge behind teeth.',
    tonguePath: "M 30,90 Q 65,70 82,55",
    highlightPath: "M 70,62 Q 78,56 82,55", // Highlight Ridge Contact
    color: "text-rose-500",
    commonErrors: ["Confusing with /r/", "Missed ridge", "Dark 'L' usage"],
    praises: ["Precise contact", "Clear distinction", "Sharp onset"]
  },
  SH: {
    label: 'SH Sound',
    symbol: '/ʃ/',
    tip: 'Sides of tongue to upper teeth.',
    tonguePath: "M 30,90 Q 60,50 85,65",
    highlightPath: "M 50,65 Q 60,50 78,60", // Highlight Palatal Arch
    color: "text-amber-500",
    commonErrors: ["Subbing /s/", "No rounding", "Diffuse airflow"],
    praises: ["Good palatal", "Hushing quality", "Correct length"]
  }
};

const AccentCoach: React.FC<AccentCoachProps> = ({ currentText, isUserSpeaking, audioLevel }) => {
  const [detectedPhoneme, setDetectedPhoneme] = useState<PhonemeType>('NEUTRAL');
  const [manualPhoneme, setManualPhoneme] = useState<PhonemeType>('NEUTRAL');
  
  const [scores, setScores] = useState<Record<string, PhonemeStats>>({
    TH: { value: 42, status: 'needs_work', feedback: "Watch /f/ sub" },
    R: { value: 65, status: 'good', feedback: "Minimize rounding" },
    L: { value: 30, status: 'needs_work', feedback: "Touch the ridge" },
    SH: { value: 78, status: 'excellent', feedback: "Clear and sharp" }
  });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overallScore = Math.round(
    (scores.TH.value + scores.R.value + scores.L.value + scores.SH.value) / 4
  );

  const getEstimatedCefr = (score: number) => {
    if (score >= 90) return { code: 'C2', label: 'Mastery', color: 'bg-emerald-500 text-white' };
    if (score >= 80) return { code: 'C1', label: 'Advanced', color: 'bg-emerald-400 text-white' };
    if (score >= 70) return { code: 'B2', label: 'Upper Int.', color: 'bg-amber-400 text-amber-900' };
    if (score >= 60) return { code: 'B1', label: 'Intermediate', color: 'bg-amber-300 text-amber-900' };
    if (score >= 40) return { code: 'A2', label: 'Elementary', color: 'bg-rose-400 text-white' };
    return { code: 'A1', label: 'Beginner', color: 'bg-rose-500 text-white' };
  };

  const cefr = getEstimatedCefr(overallScore);

  useEffect(() => {
    if (!currentText || !isUserSpeaking) {
      const timer = setTimeout(() => setDetectedPhoneme('NEUTRAL'), 1500);
      return () => clearTimeout(timer);
    }
    const cleanText = currentText.toLowerCase().replace(/[^a-z ]/g, '');
    const words = cleanText.split(' ').filter(w => w.length > 0);
    if (words.length === 0) return;
    const lastWord = words[words.length - 1];

    const targets = [
        { type: 'TH', pattern: /th/g },
        { type: 'SH', pattern: /sh|tion|sion|sure|che/g },
        { type: 'R', pattern: /r/g },
        { type: 'L', pattern: /l/g }
    ];

    let bestMatch: PhonemeType = 'NEUTRAL';
    let maxIndex = -1;

    targets.forEach(t => {
        let match;
        while ((match = t.pattern.exec(lastWord)) !== null) {
             if (match.index >= maxIndex) {
                 maxIndex = match.index;
                 bestMatch = t.type as PhonemeType;
             }
        }
    });

    if (bestMatch !== 'NEUTRAL') {
      setDetectedPhoneme(bestMatch);
      setScores(prev => {
        const currentStats = prev[bestMatch as string];
        const increment = 0.5 + (Math.random() * 1.5); 
        const newValue = Math.min(100, currentStats.value + increment);
        let newStatus: PhonemeStats['status'] = 'needs_work';
        if (newValue > 80) newStatus = 'excellent';
        else if (newValue > 50) newStatus = 'good';

        let newFeedback = currentStats.feedback;
        
        // Update feedback logic
        if (currentStats.status !== newStatus || Math.random() < 0.3) {
            const data = PHONEME_DATA[bestMatch as PhonemeType];
            if (newStatus === 'excellent') {
                const options = [`Great job on the ${data.label}!`, `You nailed the ${data.symbol}!`, ...data.praises];
                newFeedback = options[Math.floor(Math.random() * options.length)];
            } else if (newStatus === 'good') {
                const options = [`Good progress on ${data.symbol}.`, `Getting better at ${data.label}.`, "Keep it up!"];
                newFeedback = options[Math.floor(Math.random() * options.length)];
            } else {
                const options = [`Keep working on the ${data.label}!`, `Focus on ${data.symbol}.`, ...data.commonErrors];
                newFeedback = options[Math.floor(Math.random() * options.length)];
            }
        }

        return { ...prev, [bestMatch as string]: { value: newValue, status: newStatus, feedback: newFeedback } };
      });
    }
  }, [currentText, isUserSpeaking]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let offset = 0;
    const draw = () => {
      const width = canvas.width;
      const height = canvas.height;
      const centerY = height / 2;
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 2;
      const color = detectedPhoneme !== 'NEUTRAL' ? '#10b981' : '#cbd5e1';
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let x = 0; x < width; x++) {
        const currentAmp = isUserSpeaking ? (audioLevel * 60) : 1;
        const y = centerY + Math.sin((x + offset) * 0.1) * currentAmp * Math.sin(x / width * Math.PI);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      offset += 2;
      animationId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animationId);
  }, [audioLevel, isUserSpeaking, detectedPhoneme]);

  const activePhoneme = detectedPhoneme !== 'NEUTRAL' ? detectedPhoneme : manualPhoneme;
  const currentData = PHONEME_DATA[activePhoneme];
  const isLiveDetection = detectedPhoneme !== 'NEUTRAL';
  const targetPhonemes: PhonemeType[] = ['TH', 'R', 'L', 'SH'];

  const getStatusColor = (status: string) => {
      switch(status) {
          case 'excellent': return 'text-emerald-600 bg-emerald-500';
          case 'good': return 'text-amber-600 bg-amber-500';
          default: return 'text-rose-600 bg-rose-500';
      }
  };

  const showCorrectionHighlight = activePhoneme !== 'NEUTRAL' && scores[activePhoneme]?.status === 'needs_work' && currentData.highlightPath;

  return (
    <div className="flex flex-col h-full w-full gap-2 max-w-7xl mx-auto overflow-hidden">
      
      {/* 1. TOP DASHBOARD ROW: Visualizer + Score + Tips (Very Compact) */}
      <div className="flex flex-col sm:flex-row gap-2 h-auto shrink-0">
          
          {/* A. VISUALIZER & SCORE GROUP */}
          <div className="flex flex-1 gap-2">
              {/* Mouth Visualizer - LARGER AREA, BUT SHORTER */}
              <div className="flex-1 min-h-[42px] shrink-0 bg-white rounded-lg shadow-sm border border-slate-200 flex flex-col relative overflow-hidden">
                  <div className="px-2 py-0.5 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                        <span className="text-[8px] font-bold text-slate-500 uppercase flex items-center gap-1">
                            <Activity size={8} /> Mouth
                        </span>
                        {isLiveDetection && (
                            <span className="text-[7px] font-bold text-emerald-600 animate-pulse">LIVE</span>
                        )}
                  </div>
                  <div className="flex-1 flex items-center justify-center p-0.5">
                        <div className="relative h-full aspect-square max-h-[80px]">
                            <svg viewBox="0 0 120 120" className="w-8 h-8 md:w-14 md:h-14 drop-shadow-sm mx-auto">
                                <circle cx="60" cy="60" r="55" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="1" />
                                <path d="M 100,20 L 90,35 Q 85,45 95,50 Q 100,52 95,55 L 95,65 Q 100,68 95,70 Q 85,75 80,95 L 30,95" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
                                <path d="M 30,50 Q 60,30 90,52" fill="none" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
                                <path 
                                    d={currentData.tonguePath} 
                                    fill="none" 
                                    stroke={activePhoneme !== 'NEUTRAL' ? '#f43f5e' : '#fda4af'} 
                                    strokeWidth="8" 
                                    strokeLinecap="round" 
                                    strokeLinejoin="round" 
                                    className="transition-all duration-300 ease-out"
                                />
                                {showCorrectionHighlight && (
                                    <path 
                                        d={currentData.highlightPath} 
                                        fill="none" 
                                        stroke="#e11d48" 
                                        strokeWidth="8" 
                                        strokeLinecap="round" 
                                        strokeLinejoin="round"
                                        className="animate-pulse opacity-80"
                                    />
                                )}
                            </svg>
                            <div className={`absolute bottom-0 left-0 right-0 text-center font-bold text-[6px] ${currentData.color}`}>
                                {currentData.label}
                            </div>
                        </div>
                  </div>
                  {/* Mini Oscilloscope */}
                  <div className="h-2 bg-slate-50 border-t border-slate-100 relative">
                      <canvas ref={canvasRef} width={200} height={8} className="w-full h-full" />
                  </div>
              </div>

              {/* Score Card - COMPACTED & SMALLER */}
              <div className="w-[90px] md:w-[140px] shrink-0 bg-white rounded-lg border border-slate-200 p-1 flex flex-col items-center justify-center text-center shadow-sm">
                 <span className="text-[7px] font-bold text-slate-400 uppercase mb-0">Score</span>
                 <div className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">{overallScore}</div>
                 
                 {/* Prominent CEFR Display */}
                 <div className={`w-full px-1 py-1 rounded flex items-center justify-center gap-1 ${cefr.color} shadow-sm`}>
                    <span className="text-[8px] font-bold uppercase tracking-wider">Level {cefr.code}</span>
                 </div>
              </div>
          </div>

          {/* B. INFO / TIP CARD */}
          <div className="flex-1 bg-indigo-50/50 rounded-lg border border-indigo-100 p-1.5 flex gap-1.5 items-start min-h-[50px] sm:min-h-0">
             <div className="bg-white p-1 rounded text-indigo-500 shadow-sm shrink-0 mt-0.5">
                <Info size={12} />
             </div>
             <div className="overflow-y-auto max-h-[60px] scrollbar-hide">
                <h4 className="text-[9px] font-bold text-indigo-900 mb-0.5 flex items-center gap-1">
                    {currentData.tip}
                    {showCorrectionHighlight && <span className="text-[5px] bg-rose-500 text-white px-1 rounded-full">Fix!</span>}
                </h4>
                <p className="text-[8px] text-indigo-700/80 leading-relaxed">
                    {scores[activePhoneme]?.feedback || "Listen for feedback..."}
                </p>
                <div className="mt-0.5 flex flex-wrap gap-1">
                     {activePhoneme !== 'NEUTRAL' && (
                         <span className={`text-[6px] font-bold px-1 py-px rounded border ${
                             scores[activePhoneme].status === 'excellent' ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                             scores[activePhoneme].status === 'good' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                             'bg-rose-100 text-rose-700 border-rose-200'
                         }`}>
                            {scores[activePhoneme].status.replace('_', ' ').toUpperCase()}
                         </span>
                     )}
                </div>
             </div>
          </div>
      </div>

      {/* 2. BOTTOM ROW: Progress List (Full Width) */}
      <div className="flex-1 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
             <div className="px-3 py-1 border-b border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
                 <h3 className="text-[9px] font-bold text-slate-500 uppercase flex items-center gap-1">
                    <Award size={10} /> Phoneme Mastery
                 </h3>
                 {/* Quick Selector */}
                 <div className="flex gap-1">
                    {targetPhonemes.map(p => (
                        <button 
                            key={p} 
                            onClick={() => setManualPhoneme(p)}
                            className={`px-1.5 py-px text-[7px] font-bold rounded border transition-all ${manualPhoneme === p && detectedPhoneme === 'NEUTRAL' ? 'bg-indigo-100 text-indigo-700 border-indigo-200 shadow-sm' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}
                        >
                            {p}
                        </button>
                    ))}
                 </div>
             </div>
             
             <div className="flex-1 overflow-y-auto p-2 space-y-2 scrollbar-hide">
                 {targetPhonemes.map((phoneme) => {
                    const stat = scores[phoneme];
                    const statusColors = getStatusColor(stat.status);
                    const textColor = statusColors.split(' ')[0];
                    const bgColor = statusColors.split(' ')[1];
                    const isFocus = detectedPhoneme === phoneme || manualPhoneme === phoneme;

                    return (
                        <div key={phoneme} className={`p-2 rounded-lg border transition-all duration-300 ${isFocus ? 'bg-indigo-50/30 border-indigo-200 shadow-sm ring-1 ring-indigo-50' : 'bg-white border-slate-100 hover:border-slate-200'}`}>
                            <div className="flex justify-between items-center mb-1">
                                <div className="flex items-center gap-2">
                                    <div className={`w-5 h-5 rounded flex items-center justify-center font-bold text-[10px] bg-slate-50 border border-slate-100 ${PHONEME_DATA[phoneme].color}`}>
                                        {PHONEME_DATA[phoneme].symbol}
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-700">{PHONEME_DATA[phoneme].label}</div>
                                        <div className="text-[8px] text-slate-400 leading-tight">{stat.feedback}</div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <span className={`text-[10px] font-bold ${textColor}`}>{Math.floor(stat.value)}%</span>
                                </div>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                <div className={`h-full transition-all duration-1000 ease-out ${bgColor}`} style={{ width: `${stat.value}%` }}></div>
                            </div>
                        </div>
                    );
                 })}
             </div>
      </div>
    </div>
  );
};

export default AccentCoach;
