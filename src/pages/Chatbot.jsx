import { useState, useRef, useEffect } from 'react';
import { Send, Mic, MicOff, Volume2, Globe, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AppNav from '@/components/AppNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const LANG_OPTIONS = [
  { code: 'en-IN', label: 'English', flag: '🇮🇳' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ', flag: '🌿' },
  { code: 'hi-IN', label: 'हिंदी', flag: '🇮🇳' },
];

const QUICK_QUESTIONS = [
  'What to do if electric wire is broken?',
  'ವಿದ್ಯುತ್ ತಂತಿ ಬಿದ್ದಿದ್ದರೆ ಏನು ಮಾಡಬೇಕು?',
  'पानी की समस्या कैसे रिपोर्ट करें?',
  'How to apply for government housing scheme?',
];

const GREETING = {
  role: 'assistant',
  content: 'ನಮಸ್ಕಾರ! Hello! नमस्ते! I am your ModernVillage assistant. Ask me about village problems, safety precautions, or government schemes in Kannada, Hindi, or English.',
  source: 'greeting',
};

const CHAT_KEY = 'modernvillage_chat';

// Restore the conversation when the user comes back to this page in the same tab.
function loadChat() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || 'null');
    return Array.isArray(saved) && saved.length ? saved : [GREETING];
  } catch {
    return [GREETING];
  }
}

export default function Chatbot() {
  const [messages, setMessages] = useState(loadChat);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [selectedLang, setSelectedLang] = useState('en-IN');
  const [aiOnline, setAiOnline] = useState(null); // null while checking
  const [aiReason, setAiReason] = useState('');
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    base44.system.health()
      .then(h => {
        setAiOnline(Boolean(h.ai));
        setAiReason(h.ai ? '' : (h.ai_error || 'No AI key found in .env.local.'));
      })
      .catch(() => { setAiOnline(false); setAiReason('The server is not responding.'); });
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

  // Keep the conversation while moving between pages.
  useEffect(() => {
    try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages)); } catch { /* storage full or blocked */ }
  }, [messages]);

  const clearChat = () => {
    setMessages([GREETING]);
    try { sessionStorage.removeItem(CHAT_KEY); } catch { /* ignore */ }
  };

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { alert('Speech recognition is not supported in this browser. Try Chrome or Edge.'); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = selectedLang;
    recognition.interimResults = false;
    recognition.onresult = (e) => { setInput(e.results[0][0].transcript); setListening(false); };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const stopListening = () => { recognitionRef.current?.stop(); setListening(false); };

  const speakText = (text) => {
    if (!window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = selectedLang;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (text) => {
    const userText = (text ?? input).trim();
    if (!userText || loading) return;
    setInput('');

    // Conversation sent to the model: everything except the local greeting.
    const next = [...messages, { role: 'user', content: userText }];
    setMessages(next);
    setLoading(true);

    try {
      const history = next.filter(m => m.source !== 'greeting').map(m => ({ role: m.role, content: m.content }));
      const res = await base44.integrations.Core.Chat({ messages: history, language: selectedLang });
      setMessages(prev => [...prev, { role: 'assistant', content: res.reply, source: res.source, ai_error: res.ai_error }]);
      if (res.source === 'ai') { setAiOnline(true); setAiReason(''); }
      if (res.source === 'local') { setAiOnline(false); setAiReason(res.ai_error || ''); }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Sorry, I could not answer just now (${err.message}). Please try again.`, source: 'error' }]);
    } finally {
      setLoading(false);
    }
  };

  const statusBadge = aiOnline === null ? null : aiOnline
    ? { text: '● Live AI', cls: 'bg-green-100 text-green-700 border-green-200' }
    : { text: '● Built-in answers only', cls: 'bg-amber-100 text-amber-800 border-amber-200' };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppNav />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-32 pt-6 md:pb-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">ModernVillage Assistant</h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <span>Kannada · Hindi · English</span>
              {statusBadge && <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadge.cls}`}>{statusBadge.text}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={clearChat} className="rounded-lg border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-muted">Clear chat</button>
            <Globe className="h-4 w-4 text-muted-foreground" />
            <select
              value={selectedLang}
              onChange={e => setSelectedLang(e.target.value)}
              className="rounded-lg border border-border bg-background px-2 py-1 text-sm"
            >
              {LANG_OPTIONS.map(l => <option key={l.code} value={l.code}>{l.flag} {l.label}</option>)}
            </select>
          </div>
        </div>

        {aiOnline === false && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Live AI is not working: {aiReason || 'unknown reason'}. Change OPENAI_MODEL or AI_FALLBACK_MODEL in .env.local (no restart needed), then check http://localhost:5173/api/health?test=1
          </p>
        )}

        <div className="mb-4 flex gap-2 overflow-x-auto pb-3">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              onClick={() => sendMessage(q)}
              disabled={loading}
              className="flex-shrink-0 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs text-primary transition-colors hover:bg-primary/20 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                msg.role === 'user' ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border border-border bg-card'
              }`}>
                <p className="whitespace-pre-wrap">{String(msg.content).replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '')}</p>
                {msg.role === 'assistant' && msg.source !== 'greeting' && (
                  <div className="mt-2 flex items-center gap-3 text-xs opacity-70">
                    <button onClick={() => speakText(msg.content)} className="transition-opacity hover:opacity-100" aria-label="Read aloud">
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                    {msg.source === 'local' && <span>built-in answer{msg.ai_error ? `, AI error: ${msg.ai_error}` : ''}</span>}
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" /> Thinking...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="sticky bottom-16 bg-background pt-4 md:bottom-0">
          <div className="flex gap-2">
            <button
              onClick={listening ? stopListening : startListening}
              className={`flex h-10 w-11 flex-shrink-0 items-center justify-center rounded-xl transition-colors ${
                listening ? 'bg-red-100 text-red-500' : 'bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary'
              }`}
              aria-label={listening ? 'Stop listening' : 'Speak'}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={listening ? '🎤 Listening...' : 'Type or speak in Kannada, Hindi, English...'}
              className="flex-1 rounded-xl"
            />
            <Button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="h-10 w-11 flex-shrink-0 rounded-xl bg-primary p-0"
              aria-label="Send"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          {listening && (
            <p className="mt-2 text-center text-xs text-red-500">
              🎤 Listening in {LANG_OPTIONS.find(l => l.code === selectedLang)?.label}...
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
