
import React, { useState, useEffect } from 'react';
import { AppMode, Message } from './types';
import Sidebar from './components/Sidebar';
import ChatInterface from './components/ChatInterface';
import VoiceInterface from './components/VoiceInterface';
import ProblemSolverInterface from './components/ProblemSolverInterface';
import Header from './components/Header';

const App: React.FC = () => {
  const [currentMode, setCurrentMode] = useState<AppMode>(AppMode.CHAT);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    const welcome: Message = {
      role: 'assistant',
      content: "Hello! I am your Super AI Assistant. I help you fix any problem. You can talk to me, share screen, or just type. I speak English and simple broken English. How I can help you today?",
      timestamp: new Date()
    };
    setMessages([welcome]);
  }, []);

  const handleSendMessage = (content: string, mode: AppMode = currentMode) => {
    const userMsg: Message = {
      role: 'user',
      content,
      timestamp: new Date(),
      mode
    };
    setMessages(prev => [...prev, userMsg]);
  };

  const handleAssistantResponse = (content: string) => {
    const assistantMsg: Message = {
      role: 'assistant',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, assistantMsg]);
  };

  const switchMode = (mode: AppMode) => {
    setCurrentMode(mode);
    setIsSidebarOpen(false);
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden text-slate-900">
      <Sidebar 
        currentMode={currentMode} 
        onSwitchMode={switchMode} 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <main className="flex-1 flex flex-col relative w-full overflow-hidden">
        <Header 
          onMenuClick={() => setIsSidebarOpen(true)} 
          currentMode={currentMode}
        />

        <div className="flex-1 overflow-hidden relative">
          {currentMode === AppMode.CHAT && (
            <ChatInterface 
              messages={messages.filter(m => !m.mode || m.mode === AppMode.CHAT)} 
              onSend={handleSendMessage}
              onResponse={handleAssistantResponse}
            />
          )}

          {currentMode === AppMode.VOICE && (
            <VoiceInterface />
          )}

          {currentMode === AppMode.PROBLEM_SOLVER && (
            <ProblemSolverInterface 
              onSend={handleSendMessage}
              onResponse={handleAssistantResponse}
              messages={messages.filter(m => m.mode === AppMode.PROBLEM_SOLVER || m.role === 'assistant')}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;
