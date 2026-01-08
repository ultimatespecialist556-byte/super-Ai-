
import React, { useState } from 'react';
import { Message, AppMode } from '../types';
import { GoogleGenAI } from '@google/genai';

interface ProblemSolverProps {
  onSend: (content: string, mode: AppMode) => void;
  onResponse: (content: string) => void;
  messages: Message[];
}

const ProblemSolverInterface: React.FC<ProblemSolverProps> = ({ onSend, onResponse, messages }) => {
  const [issue, setIssue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issue.trim() || isProcessing) return;

    const userText = issue;
    setIssue('');
    onSend(userText, AppMode.PROBLEM_SOLVER);
    setIsProcessing(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-3-pro-preview',
        contents: [
          {
            role: 'user',
            parts: [{ text: `
              Issue: ${userText}
              Instructions: Diagnose, ask only simple English questions, then give easy fixes.
            `}]
          }
        ],
        config: {
          systemInstruction: `You are in Live Problem Solving Mode. 
          Talk in simple, sometimes broken English. 
          Do NOT use Hindi or Hinglish. 
          Break solution into numbered steps. 
          Tone is calm and helpful like friend.`,
          temperature: 0.1,
        }
      });

      onResponse(response.text || "I look for fix, wait one minute.");
    } catch (err) {
      console.error(err);
      onResponse("Sorry, error happened. But don't worry, I stay with you.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50">
      <div className="p-6 border-b border-slate-200 bg-white">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v4"/><path d="m16.2 4.2-2.8 2.8"/><path d="M22 12h-4"/><path d="m19.8 16.2-2.8-2.8"/><path d="M12 22v-4"/><path d="m7.8 19.8 2.8-2.8"/><path d="M2 12h4"/><path d="m4.2 7.8 2.8 2.8"/><circle cx="12" cy="12" r="6"/></svg>
          </div>
          <div>
            <h3 className="font-bold text-slate-900">Live Problem Solving</h3>
            <p className="text-xs text-slate-500">Stuck somewhere? Tell me and we fix together step-by-step.</p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4">
            <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" x2="12.01" y1="17" y2="17"/></svg>
            </div>
            <p className="text-slate-500 text-sm">"I have error in code" or "I am stuck in plan"... tell me anything.</p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`p-4 rounded-2xl text-sm ${m.role === 'user' ? 'bg-slate-800 text-white' : 'bg-white border border-slate-200 shadow-sm text-slate-800'}`}>
                  <div className="whitespace-pre-wrap">{m.content}</div>
                </div>
              </div>
            ))}
            {isProcessing && (
              <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                <div className="w-4 h-4 border-2 border-slate-300 border-t-blue-500 rounded-full animate-spin"></div>
                Checking problem...
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-6 bg-white border-t border-slate-200">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="relative">
            <textarea
              value={issue}
              onChange={(e) => setIssue(e.target.value)}
              rows={2}
              placeholder="Tell me where you stuck... we fix."
              className="w-full bg-slate-50 border-slate-200 rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 outline-none transition-all resize-none shadow-inner"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
            />
            <button
              type="submit"
              disabled={!issue.trim() || isProcessing}
              className="absolute right-2 bottom-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white p-2.5 rounded-xl transition-all shadow-lg shadow-amber-500/20"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 7-7 7 7"/><path d="M12 19V5"/></svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProblemSolverInterface;
