
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage, Blob } from '@google/genai';
import { TranscriptionItem } from '../types';

// Manual Base64 and Audio utility functions as required by guidelines
function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

/**
 * Enhanced Blob creation with signal clamping.
 * This prevents malformed data reaching the server which often causes Network Errors.
 */
function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    // Robust clamping to valid 16-bit range
    const s = Math.max(-1, Math.min(1, data[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

const FRAME_RATE = 1; 
const JPEG_QUALITY = 0.3; 
const AUDIO_LOOKAHEAD = 0.25; // 250ms lookahead to prevent voice breakage

const VoiceInterface: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [transcription, setTranscription] = useState<TranscriptionItem[]>([]);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'listening' | 'speaking'>('idle');
  const [error, setError] = useState<{message: string, isPolicy?: boolean} | null>(null);

  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const sessionPromiseRef = useRef<Promise<any> | null>(null);
  const currentTranscriptionRef = useRef({ input: '', output: '' });
  const screenStreamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const isConnectingRef = useRef(false);
  const isSessionActiveRef = useRef(false);

  const stopSession = () => {
    isSessionActiveRef.current = false;
    setStatus('idle');
    
    if (sessionPromiseRef.current) {
      sessionPromiseRef.current.then(session => {
        try { session.close(); } catch(e) {}
      }).catch(() => {});
      sessionPromiseRef.current = null;
    }
    
    if (sourcesRef.current) {
      sourcesRef.current.forEach(s => {
        try { s.stop(); } catch(e) {}
      });
      sourcesRef.current.clear();
    }
    nextStartTimeRef.current = 0;

    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach(track => track.stop());
      screenStreamRef.current = null;
    }
    if (frameIntervalRef.current) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }

    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close().catch(() => {});
      inputAudioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close().catch(() => {});
      outputAudioContextRef.current = null;
    }

    setIsActive(false);
    setIsScreenSharing(false);
    isConnectingRef.current = false;
  };

  const startSession = async (withScreen: boolean = false) => {
    if (isConnectingRef.current) return;
    
    try {
      isConnectingRef.current = true;
      setError(null);
      setStatus('connecting');
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      inputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      let screenStream: MediaStream | null = null;
      if (withScreen) {
        try {
          if (!navigator.mediaDevices.getDisplayMedia) {
            throw new Error("Screen sharing not supported.");
          }
          screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
          screenStreamRef.current = screenStream;
          setIsScreenSharing(true);
          
          if (!videoRef.current) {
            videoRef.current = document.createElement('video');
          }
          videoRef.current.srcObject = screenStream;
          videoRef.current.play().catch(() => {});
        } catch (e: any) {
          console.error("Screen share error details:", e.name, e.message);
          let userFriendlyMessage = "Screen share blocked. We use Voice only now.";
          
          if (e.name === 'NotAllowedError') {
            userFriendlyMessage = "Screen share cancelled. No problem, we just talk by voice!";
          } else if (e.name === 'SecurityError' || e.message?.toLowerCase().includes('policy')) {
            userFriendlyMessage = "Browser policy blocks screen sharing. Please check settings or use Voice mode instead!";
          }

          setError({ 
            message: userFriendlyMessage, 
            isPolicy: true 
          });
          withScreen = false;
          setIsScreenSharing(false);
        }
      }

      await inputAudioContextRef.current.resume();
      await outputAudioContextRef.current.resume();

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: `You are an ultra-advanced AGI friend. You help user fix things. 
          Talk in English and simple broken English. 
          Do NOT use Hindi or any other language. 
          If you see screen, explain simply what happens. 
          Be very supportive and helpful.`,
          outputAudioTranscription: {},
          inputAudioTranscription: {},
        },
        callbacks: {
          onopen: () => {
            setIsActive(true);
            isSessionActiveRef.current = true;
            setStatus('listening');
            isConnectingRef.current = false;
            
            if (inputAudioContextRef.current) {
              const source = inputAudioContextRef.current.createMediaStreamSource(audioStream);
              const scriptProcessor = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);
              scriptProcessor.onaudioprocess = (e) => {
                if (!isSessionActiveRef.current) return;
                const inputData = e.inputBuffer.getChannelData(0);
                const pcmBlob = createBlob(inputData);
                sessionPromise.then((session) => {
                  try {
                    if (isSessionActiveRef.current) session.sendRealtimeInput({ media: pcmBlob });
                  } catch (err) {
                    console.error("Audio transmission failed:", err);
                  }
                }).catch(() => {});
              };
              source.connect(scriptProcessor);
              scriptProcessor.connect(inputAudioContextRef.current.destination);
            }

            if (screenStreamRef.current && videoRef.current) {
              const canvas = document.createElement('canvas');
              const ctx = canvas.getContext('2d');
              const video = videoRef.current;
              
              frameIntervalRef.current = window.setInterval(() => {
                if (!isSessionActiveRef.current || video.paused || video.ended || !ctx) return;
                
                canvas.width = 320; 
                canvas.height = (320 * video.videoHeight) / video.videoWidth;
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                
                canvas.toBlob((blob) => {
                  if (blob && isSessionActiveRef.current) {
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      if (!isSessionActiveRef.current) return;
                      const base64Data = (reader.result as string).split(',')[1];
                      sessionPromise.then(session => {
                        try {
                          if (isSessionActiveRef.current) {
                            session.sendRealtimeInput({
                              media: { data: base64Data, mimeType: 'image/jpeg' }
                            });
                          }
                        } catch (err) {
                          console.error("Vision transmission failed:", err);
                        }
                      }).catch(() => {});
                    };
                    reader.readAsDataURL(blob);
                  }
                }, 'image/jpeg', JPEG_QUALITY);
              }, 1000 / FRAME_RATE);
            }
          },
          onmessage: async (message: LiveServerMessage) => {
            if (!isSessionActiveRef.current) return;

            const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
            if (base64Audio) {
              setStatus('speaking');
              const ctx = outputAudioContextRef.current;
              if (ctx) {
                const now = ctx.currentTime;
                // Using cursor nextStartTime to ensure gapless playback
                if (nextStartTimeRef.current < now) {
                  nextStartTimeRef.current = now + AUDIO_LOOKAHEAD;
                }
                
                try {
                  const audioBuffer = await decodeAudioData(decode(base64Audio), ctx, 24000, 1);
                  const source = ctx.createBufferSource();
                  source.buffer = audioBuffer;
                  source.connect(ctx.destination);
                  source.addEventListener('ended', () => {
                    sourcesRef.current.delete(source);
                    if (sourcesRef.current.size === 0 && isSessionActiveRef.current) setStatus('listening');
                  });
                  
                  source.start(nextStartTimeRef.current);
                  nextStartTimeRef.current += audioBuffer.duration;
                  sourcesRef.current.add(source);
                } catch (e) {
                  console.error("Playback error:", e);
                }
              }
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => { try { s.stop(); } catch(e){} });
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }

            if (message.serverContent?.inputTranscription) {
              currentTranscriptionRef.current.input += message.serverContent.inputTranscription.text;
            } else if (message.serverContent?.outputTranscription) {
              currentTranscriptionRef.current.output += message.serverContent.outputTranscription.text;
            }

            if (message.serverContent?.turnComplete) {
              const { input, output } = currentTranscriptionRef.current;
              if (input.trim() || output.trim()) {
                setTranscription(prev => [
                  ...prev,
                  { role: 'user', text: input.trim() },
                  { role: 'assistant', text: output.trim() }
                ].slice(-10));
                currentTranscriptionRef.current = { input: '', output: '' };
              }
            }
          },
          onerror: (e) => {
            console.error("Gemini Socket Error:", e);
            setError({ message: "Network error detected. The live session has broken due to connection instability. Please check your internet connection and restart the session to continue." });
            stopSession();
          },
          onclose: () => {
            stopSession();
          }
        }
      });

      sessionPromiseRef.current = sessionPromise;
    } catch (err: any) {
      console.error("Connection failed:", err);
      setError({ message: "Unable to establish AGI connection. Please ensure your microphone is enabled and your network is stable." });
      isConnectingRef.current = false;
      setStatus('idle');
    }
  };

  useEffect(() => {
    return () => stopSession();
  }, []);

  return (
    <div className="h-full flex flex-col items-center justify-center bg-slate-50 p-4 md:p-8 overflow-hidden">
      <div className="max-w-xl w-full text-center space-y-6">
        <div className="space-y-1">
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Super Voice AI</h2>
          <p className="text-slate-500 text-sm italic font-medium">Simple English AGI Partner</p>
        </div>

        <div className="flex flex-col items-center gap-8 py-4">
          <div className="flex items-center gap-6">
            {!isActive ? (
              <>
                <button 
                  onClick={() => startSession(false)}
                  disabled={status === 'connecting'}
                  className="group w-24 h-24 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex flex-col items-center justify-center shadow-2xl shadow-blue-500/40 transition-all active:scale-95 disabled:opacity-50"
                >
                  {status === 'connecting' ? (
                    <div className="w-8 h-8 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
                      <span className="text-[10px] font-bold mt-1 uppercase tracking-wider">Voice</span>
                    </>
                  )}
                </button>
                <button 
                  onClick={() => startSession(true)}
                  disabled={status === 'connecting'}
                  className="group w-24 h-24 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white flex flex-col items-center justify-center shadow-2xl shadow-indigo-500/40 transition-all active:scale-95 disabled:opacity-50"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
                  <span className="text-[10px] font-bold mt-1 uppercase tracking-wider">Vision</span>
                </button>
              </>
            ) : (
              <div className="voice-orb cursor-pointer transition-transform hover:scale-105" onClick={stopSession}></div>
            )}
          </div>
          
          <div className="flex flex-col items-center gap-2">
            <div className={`px-6 py-2 rounded-full flex items-center gap-3 transition-all border ${
              isActive ? 'bg-green-50 text-green-700 border-green-200' : 'bg-slate-200 text-slate-500 border-slate-300'
            }`}>
              <div className={`w-2.5 h-2.5 rounded-full ${isActive ? 'bg-green-500 animate-pulse' : 'bg-slate-400'}`}></div>
              <span className="text-[11px] font-bold uppercase tracking-widest">
                {status === 'connecting' ? 'Calibrating...' : status === 'speaking' ? 'AGI is Speaking' : status === 'listening' ? 'Listening' : 'Satellite Link Ready'}
              </span>
            </div>
            {isScreenSharing && isActive && (
              <span className="text-[10px] font-bold text-indigo-600 uppercase flex items-center gap-1.5 animate-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                Vision Active
              </span>
            )}
          </div>
        </div>

        {error && (
          <div className={`p-5 border-2 rounded-3xl text-sm font-bold shadow-xl animate-bounce flex flex-col gap-2 ${
            error.isPolicy ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-red-50 border-red-200 text-red-600'
          }`}>
            <div className="flex items-start gap-2 text-left">
              <span className="text-lg">⚠️</span>
              <div>{error.message}</div>
            </div>
            <button onClick={() => setError(null)} className="text-[10px] opacity-80 underline uppercase mt-2">Close</button>
          </div>
        )}

        <div className="bg-white rounded-[3rem] border border-slate-200 shadow-2xl overflow-hidden flex flex-col h-72">
          <div className="bg-slate-900 px-8 py-4 flex justify-between items-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">Neural Interaction Log</span>
            <div className="flex gap-2">
              <div className="w-2 h-2 rounded-full bg-red-500"></div>
              <div className="w-2 h-2 rounded-full bg-amber-500"></div>
              <div className="w-2 h-2 rounded-full bg-green-500"></div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-8 space-y-5 scroll-smooth custom-scrollbar">
            {transcription.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-300 select-none opacity-50">
                <svg className="mb-4" xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                <p className="text-xs uppercase tracking-widest font-bold">Awaiting Interaction</p>
              </div>
            ) : (
              transcription.map((t, i) => (
                <div key={i} className={`flex ${t.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`px-5 py-3 rounded-[1.5rem] text-[13px] max-w-[85%] leading-relaxed shadow-sm font-medium ${
                    t.role === 'user' 
                      ? 'bg-blue-600 text-white rounded-tr-none' 
                      : 'bg-slate-100 text-slate-800 rounded-tl-none border border-slate-200'
                  }`}>
                    {t.text}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="px-10 py-4 text-[11px] text-slate-400 font-medium leading-relaxed">
          The most stable AGI partner ever built. Deep reasoning, native simple English understanding, and real-time screen awareness synchronized.
        </div>
      </div>
    </div>
  );
};

export default VoiceInterface;
