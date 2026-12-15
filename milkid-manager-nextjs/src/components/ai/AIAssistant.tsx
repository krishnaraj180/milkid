'use client';

import { Bot, Send, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { apiRequest } from '@/lib/api-client';
import type { AILanguage, BusinessAIResponse } from '@/lib/ai/types';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_QUESTIONS = [
  "Today's delivery summary",
  'How much payment is pending?',
  'Innaiku evlo litre paal delivery pannirukkom?',
  'How many bottles are with customers?',
];

export function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<AILanguage>('auto');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  async function sendQuestion(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: 'user' as const, content: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<BusinessAIResponse>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          language,
          history: messages.slice(-6),
        }),
      });
      setMessages([...nextHistory, { role: 'assistant', content: res.answer }]);
    } catch (err) {
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'AI Assistant is temporarily unavailable. Your Milkid business management features remain available.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendQuestion(input);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open Milkid AI Assistant"
        className="fixed bottom-20 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-lg transition-transform hover:bg-emerald-800 active:scale-95 md:bottom-6 md:right-6"
      >
        <Bot className="h-4 w-4" />
        <span>Milkid AI</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Milkid AI Assistant"
        >
          <div className="flex h-full w-full flex-col bg-white shadow-2xl sm:max-w-md">
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-emerald-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Milkid AI Assistant</h2>
                  <p className="text-[11px] text-slate-500">English · தமிழ் · Tanglish</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Response language"
                  value={language}
                  onChange={e => setLanguage(e.target.value as AILanguage)}
                  className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1 text-xs font-semibold text-slate-700"
                >
                  <option value="auto">Auto</option>
                  <option value="en">English</option>
                  <option value="ta">தமிழ்</option>
                  <option value="tanglish">Tanglish</option>
                </select>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    aria-label="Clear conversation"
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 hover:text-slate-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close AI Assistant"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-stone-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500">
                    Ask anything about your customers, deliveries, monthly billing, bottles, or costs:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_QUESTIONS.map(q => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendQuestion(q)}
                        className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'ml-8 bg-emerald-700 text-white'
                        : 'mr-8 border border-stone-200 bg-stone-50 text-slate-900'
                    }`}
                  >
                    {m.content}
                  </div>
                ))
              )}
              {loading && (
                <div className="mr-8 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-slate-500">
                  Thinking…
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-stone-200 p-3"
            >
              <Input
                placeholder="Ask in English, Tamil, or Tanglish…"
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={loading}
              />
              <Button type="submit" disabled={loading || !input.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
