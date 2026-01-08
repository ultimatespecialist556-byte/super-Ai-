
import React from 'react';
import { AppMode } from '../types';

interface HeaderProps {
  onMenuClick: () => void;
  currentMode: AppMode;
}

const Header: React.FC<HeaderProps> = ({ onMenuClick, currentMode }) => {
  const getModeLabel = (mode: AppMode) => {
    switch (mode) {
      case AppMode.CHAT: return 'Core Intelligence';
      case AppMode.VOICE: return 'Voice Assistant';
      case AppMode.PROBLEM_SOLVER: return 'Live Problem Solver';
      default: return 'Assistant';
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button 
          onClick={onMenuClick}
          className="lg:hidden p-2 hover:bg-slate-100 rounded-lg text-slate-600"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="3" x2="21" y1="12" y2="12"/><line x1="3" x2="21" y1="6" y2="6"/><line x1="3" x2="21" y1="18" y2="18"/></svg>
        </button>
        <div className="flex flex-col">
          <h2 className="text-sm font-semibold text-slate-900 leading-none">Super AI</h2>
          <span className="text-xs text-blue-600 font-medium mt-1">{getModeLabel(currentMode)}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-green-50 text-green-700 px-2 py-1 rounded-full border border-green-100">
          <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
          <span className="text-[10px] font-bold uppercase tracking-wider">Live</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
