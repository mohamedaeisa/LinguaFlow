import React from 'react';
import { ChatTurn } from '../types';
import { User, Sparkles, Volume2 } from 'lucide-react';

interface ChatMessageProps {
  turn: ChatTurn;
  isSpeaking?: boolean;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ turn, isSpeaking }) => {
  const isUser = turn.role === 'user';
  const showTypingIndicator = isSpeaking && !isUser;
  
  return (
    <div className={`flex w-full mb-4 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[80%] ${isUser ? 'flex-row-reverse' : 'flex-row'} items-end gap-3`}>
        {/* Avatar with Ring Animation */}
        <div className="relative shrink-0">
          {isSpeaking && !isUser && (
            <>
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-30"></span>
               <div className="absolute -top-1 -right-1 z-10 bg-emerald-500 text-white rounded-full p-0.5 border border-white shadow-sm animate-bounce">
                <Volume2 size={10} />
              </div>
            </>
          )}
          <div className={`relative w-8 h-8 rounded-full flex items-center justify-center ${
              isUser 
                ? 'bg-indigo-100 text-indigo-600' 
                : isSpeaking 
                    ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-200' 
                    : 'bg-emerald-100 text-emerald-600'
            } transition-all duration-300`}>
            {isUser ? <User size={16} /> : <Sparkles size={16} />}
          </div>
        </div>

        {/* Message Bubble */}
        <div className={`p-3 rounded-2xl text-sm leading-relaxed transition-all duration-300 ${
          isUser 
            ? 'bg-indigo-600 text-white rounded-tr-none' 
            : `bg-white border rounded-tl-none shadow-sm ${
                isSpeaking 
                  ? 'border-emerald-300 shadow-md shadow-emerald-100/50 ring-2 ring-emerald-50/50 translate-x-1' 
                  : 'border-slate-200 text-slate-700'
              }`
        }`}>
           {/* Content or Typing Indicator */}
           <div className={showTypingIndicator ? "min-w-[40px] flex items-center justify-center py-1" : ""}>
             {showTypingIndicator ? (
                 <div className="flex gap-1">
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce"></div>
                 </div>
             ) : (
                turn.text
             )}
           </div>
        </div>
      </div>
    </div>
  );
};

export default ChatMessage;