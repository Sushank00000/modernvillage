import { useState, useRef, useEffect } from 'react';
import { Send, Mic, MicOff, Volume2, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import AppNav from '@/components/AppNav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT, CHAT_CODE } from '@/i18n';

const CHAT_KEY = 'modernvillage_chat';

// The conversation is kept for this browser tab. Greetings are shown in the current language.
function loadChat() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || 'null');
    return Array.isArray(saved) && saved.length ? saved : [{ role: 'assistant', source: 'greeting' }];
  } catch {
    return [{ role: 'assistant', source: 'greeting' }];
  }
}

// Removes markdown symbols such as ** and # from AI answers.
const plain = (text) => String(text).replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '');

export default function Chatbot() {
  const { t, lang } = useT();
  const [messages, setMessages] = useState(loadChat);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [aiOnline, setAiOnline] = useState(null);
  const [aiReason, setAiReason] = useState('');
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);
  const chatCode = CHAT_CODE[lang] || 'en-IN';

  useEffect(() => {
    base44.system.health()
      .then(h => {
        setAiOnline(Boolean(h.ai));
        setAiReason(h.ai ? '' : (h.ai_error || 'No AI key found in .env.local.'));
      })
      .catch(() => { setAiOnline(false); setAiReason('The server is not responding.'); });
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);

  useEffect(() => {
    try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages)); } catch { /* storage full or blocked */ }
  }, [messages]);

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { alert('Speech input is not supported in this browser. Try Chrome or Edge.'); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = chatCode;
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
    const utterance = new SpeechSynthesisUtterance(plain(text));
    utterance.lang = chatCode;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (text) => {
    const userText = (text ?? input).trim();
    if (!userText || loading) return;
    setInput('');
    const next = [...messages, { role: 'user', content: userText }];
    setMessages(next);
    setLoading(true);
    try {
      const history = next.filter(m => m.source !== 'greeting').map(m => ({ role: m.role, content: m.content }));
      const res = await base44.integrations.Core.Chat({ messages: history, language: chatCode });
      setMessages(prev => [...prev, { role: 'assistant', content: res.reply, source: res.source }]);
      if (res.source === 'ai') { setAiOnline(true); setAiReason(''); }
      if (res.source === 'local') { setAiOnline(false); setAiReason(res.ai_error || ''); }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: t('chat.error'), source: 'error' }]);
    } finally {
      setLoading(false);
    }
  };

  const newChat = () => {
    setMessages([{ role: 'assistant', source: 'greeting' }]);
    try { sessionStorage.removeItem(CHAT_KEY); } catch { /* ignore */ }
  };

  const statusBadge = aiOnline === null ? null : aiOnline
    ? { text: t('chat.live'), cls: 'bg-green-100 text-green-700 border-green-200' }
    : { text: t('chat.builtin'), cls: 'bg-amber-100 text-amber-800 border-amber-200' };

  const quick = [t('chat.q1'), t('chat.q2'), t('chat.q3'), t('chat.q4')];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppNav />
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-32 pt-6 md:pb-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{t('chat.title')}</h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
              <span>{t('chat.subtitle')}</span>
              {statusBadge && <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadge.cls}`}>{statusBadge.text}</span>}
            </div>
          </div>
          <button onClick={newChat} className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted">
            {t('chat.clear')}
          </button>
        </div>

        {aiOnline === false && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            {t('chat.notWorking')}: {aiReason || '—'}
          </p>
        )}

        <div className="mb-4 flex gap-2 overflow-x-auto pb-3">
          {quick.map((q) => (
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
          {messages.map((msg, i) => {
            const text = msg.source === 'greeting' ? t('chat.greeting') : plain(msg.content);
            return (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user' ? 'rounded-br-sm bg-primary text-primary-foreground' : 'rounded-bl-sm border border-border bg-card'
                }`}>
                  <p className="whitespace-pre-wrap">{text}</p>
                  {msg.role === 'assistant' && msg.source !== 'greeting' && (
                    <div className="mt-2 flex items-center gap-3 text-xs opacity-70">
                      <button onClick={() => speakText(text)} className="transition-opacity hover:opacity-100" aria-label={t('chat.readAloud')} title={t('chat.readAloud')}>
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      {msg.source === 'local' && <span>{t('chat.builtinNote')}</span>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {loading && (
            <div className="flex justify-start">
              <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-3 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-primary" /> {t('chat.thinking')}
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
              aria-label={t('chat.speak')}
            >
              {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
            <Input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder={listening ? t('chat.listening') : t('chat.placeholder')}
              className="flex-1 rounded-xl"
            />
            <Button
              onClick={() => sendMessage()}
              disabled={!input.trim() || loading}
              className="h-10 w-11 flex-shrink-0 rounded-xl bg-primary p-0"
              aria-label={t('chat.send')}
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
          {listening && (
            <p className="mt-2 text-center text-xs text-red-500">🎤 {t('chat.listeningIn')}</p>
          )}
        </div>
      </div>
    </div>
  );
}
