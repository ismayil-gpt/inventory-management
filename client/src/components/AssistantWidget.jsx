import { useState, useRef, useEffect } from 'react';
import { aiApi } from '../api/endpoints.js';
import { errorMessage } from '../api/client.js';
import { Spinner } from './ui.jsx';

const SUGGESTIONS = [
  'Which products will run out this week?',
  'What did we sell most of last month?',
  'Suggest what to reorder',
  'What is low on stock?',
  'What is our total stock value?',
];

export default function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Hi! Ask me about your inventory — stockouts, top sellers, reorders, and more.' },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  async function send(question) {
    const q = (question ?? input).trim();
    if (!q || loading) return;
    setInput('');
    setMessages((m) => [...m, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const res = await aiApi.ask(q);
      setMessages((m) => [...m, { role: 'assistant', text: res.answer, source: res.source }]);
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: errorMessage(err), error: true }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        className="fixed bottom-5 right-5 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500 text-2xl text-white shadow-lg transition-transform hover:scale-105 hover:bg-brand-600"
        aria-label="AI Assistant"
      >
        {open ? '✕' : '🤖'}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-50 flex h-[32rem] w-[92vw] max-w-sm flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center gap-2 bg-brand-600 px-4 py-3 text-white">
            <span className="text-lg">🤖</span>
            <div>
              <div className="text-sm font-semibold leading-none">AI Inventory Assistant</div>
              <div className="text-[11px] text-brand-100">Ask in plain English</div>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                    m.role === 'user'
                      ? 'bg-brand-500 text-white'
                      : m.error
                        ? 'bg-red-50 text-red-700'
                        : 'bg-white text-slate-700 shadow-sm'
                  }`}
                >
                  {m.text}
                  {m.source === 'llm' && (
                    <span className="mt-1 block text-[10px] italic opacity-60">via LLM</span>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Spinner className="text-brand-500" /> Thinking…
              </div>
            )}
            {messages.length <= 1 && (
              <div className="space-y-1.5 pt-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="block w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs text-slate-600 hover:border-brand-300 hover:text-brand-600"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your stock…"
              className="input !py-1.5"
            />
            <button type="submit" disabled={loading} className="btn-primary !px-3 !py-1.5">
              Send
            </button>
          </form>
        </div>
      )}
    </>
  );
}
