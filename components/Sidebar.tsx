
import React from 'react';
import { AppMode } from '../types';

interface SidebarProps {
  currentMode: AppMode;
  onSwitchMode: (mode: AppMode) => void;
  isOpen: boolean;
  onClose: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ currentMode, onSwitchMode, isOpen, onClose }) => {
  const modes = [
    { 
      id: AppMode.CHAT, 
      label: 'Chat Intelligence', 
      desc: 'Expert knowledge & advice',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      )
    },
    { 
      id: AppMode.VOICE, 
      label: 'Voice Assistant', 
      desc: 'Hands-free multilingual help',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
      )
    },
    { 
      id: AppMode.PROBLEM_SOLVER, 
      label: 'Problem Solver', 
      desc: 'Step-by-step expert fix',
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
      )
    },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden" 
          onClick={onClose}
        />
      )}

      <aside className={`
        fixed lg:static inset-y-0 left-0 w-72 bg-slate-900 text-white z-50 transition-transform duration-300 transform
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        flex flex-col border-r border-slate-800
      `}>
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-blue-500/20">S</div>
          <h1 className="text-xl font-bold tracking-tight">Super AI</h1>
        </div>

        <nav className="flex-1 px-4 py-4 space-y-2">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 px-2">Modes</div>
          {modes.map((mode) => (
            <button
              key={mode.id}
              onClick={() => onSwitchMode(mode.id)}
              className={`w-full flex items-start gap-3 p-3 rounded-xl transition-all ${
                currentMode === mode.id 
                  ? 'bg-blue-600 text-white' 
                  : 'text-slate-400 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <div className="mt-1">{mode.icon}</div>
              <div className="text-left">
                <div className="font-medium text-sm">{mode.label}</div>
                <div className={`text-xs ${currentMode === mode.id ? 'text-blue-100' : 'text-slate-500'}`}>
                  {mode.desc}
                </div>
              </div>
            </button>
          ))}
        </nav>

        <div className="p-6 bg-slate-950/50">
          <div className="p-4 bg-slate-800/50 rounded-xl border border-slate-700">
            <h3 className="text-sm font-medium mb-1">AGI Orchestrator</h3>
            <p className="text-xs text-slate-400">All modes are active and synced.</p>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
