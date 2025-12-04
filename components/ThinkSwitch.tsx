import React, { useState } from 'react';
import { ArrowRight, Lightbulb, Check, ChevronLeft, ChevronRight, BrainCircuit, Info, X } from 'lucide-react';

interface LogicExample {
  id: string;
  category: string;
  arabicConcept: string;
  literalTranslation: string;
  englishCorrect: string;
  explanation: string;
}

const EXAMPLES: LogicExample[] = [
  {
    id: '1',
    category: 'Collocations',
    arabicConcept: 'يصنع حفلة',
    literalTranslation: 'Make a party',
    englishCorrect: 'Throw a party',
    explanation: 'We "throw" or "host" social events, never "make" them.'
  },
  {
    id: '2',
    category: 'Phrasals',
    arabicConcept: 'افتح النور',
    literalTranslation: 'Open the light',
    englishCorrect: 'Turn on the light',
    explanation: 'Electronics have active states (on/off), not physical openings.'
  },
  {
    id: '3',
    category: 'Sensory',
    arabicConcept: 'يسمع كلام',
    literalTranslation: 'Hear speech',
    englishCorrect: 'Listen to advice',
    explanation: '"Hear" is passive. "Listen" implies following instructions.'
  },
  {
    id: '4',
    category: 'Physical',
    arabicConcept: 'أغلق الهاتف',
    literalTranslation: 'Close the phone',
    englishCorrect: 'Hang up',
    explanation: 'Relic from landlines where you physically hung the receiver.'
  }
];

const ThinkSwitch: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);

  const nextSlide = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % EXAMPLES.length);
        setIsAnimating(false);
    }, 200);
  };

  const prevSlide = () => {
    if (isAnimating) return;
    setIsAnimating(true);
    setTimeout(() => {
        setCurrentIndex((prev) => (prev - 1 + EXAMPLES.length) % EXAMPLES.length);
        setIsAnimating(false);
    }, 200);
  };

  const current = EXAMPLES[currentIndex];

  return (
    <div className="h-full w-full max-w-7xl mx-auto flex flex-col md:flex-row bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      
      {/* 1. Header & Controls (Left/Top) */}
      <div className="w-full md:w-64 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-4 flex flex-row md:flex-col justify-between shrink-0">
         <div>
            <div className="flex items-center gap-2 mb-1">
                <div className="p-1.5 bg-rose-100 text-rose-600 rounded-lg">
                    <BrainCircuit size={16} />
                </div>
                <h3 className="font-bold text-slate-800 text-sm">Logic Lab</h3>
            </div>
            <p className="text-xs text-slate-500 leading-tight hidden md:block">
               Rewire from Arabic literal translation to English idioms.
            </p>
         </div>

         <div className="flex items-center gap-2 bg-white rounded-lg border border-slate-200 p-1">
             <button onClick={prevSlide} className="p-1 hover:bg-slate-100 rounded text-slate-500"><ChevronLeft size={16} /></button>
             <span className="text-xs font-mono text-slate-400 w-8 text-center">{currentIndex + 1}/{EXAMPLES.length}</span>
             <button onClick={nextSlide} className="p-1 hover:bg-slate-100 rounded text-slate-500"><ChevronRight size={16} /></button>
         </div>
      </div>

      {/* 2. Main Visual Area */}
      <div className="flex-1 relative overflow-hidden flex flex-col">
         <div className={`flex-1 flex flex-col md:flex-row items-center justify-center gap-4 p-4 transition-opacity duration-200 ${isAnimating ? 'opacity-0' : 'opacity-100'}`}>
            
            {/* Source (Arabic) */}
            <div className="flex-1 w-full flex flex-col items-center p-4 rounded-xl bg-rose-50/30 border border-rose-100 border-dashed">
                <span className="text-[10px] font-bold text-rose-400 uppercase tracking-wider mb-2">Native Logic</span>
                <h4 className="text-xl font-medium text-slate-800 mb-1" dir="rtl">"{current.arabicConcept}"</h4>
                <div className="flex items-center gap-1 text-rose-600 text-xs mt-1">
                    <X size={12} />
                    <span className="line-through opacity-70">{current.literalTranslation}</span>
                </div>
            </div>

            {/* Arrow */}
            <div className="text-slate-300 shrink-0">
                <ArrowRight size={24} className="rotate-90 md:rotate-0"/>
            </div>

            {/* Target (English) */}
            <div className="flex-1 w-full flex flex-col items-center p-4 rounded-xl bg-emerald-50/30 border border-emerald-100 shadow-sm">
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-wider mb-2">English Think</span>
                <div className="flex items-center gap-2">
                    <Lightbulb size={20} className="text-emerald-500" />
                    <h4 className="text-xl font-bold text-emerald-800">"{current.englishCorrect}"</h4>
                </div>
            </div>

         </div>

         {/* Footer Explanation */}
         <div className="px-6 py-3 bg-indigo-50/50 border-t border-indigo-100 flex items-start gap-3">
            <Info size={16} className="text-indigo-500 mt-0.5 shrink-0" />
            <p className="text-sm text-indigo-900/80 leading-relaxed">
               <span className="font-semibold text-indigo-700 mr-1">Why?</span>
               {current.explanation}
            </p>
         </div>
      </div>

    </div>
  );
};

export default ThinkSwitch;