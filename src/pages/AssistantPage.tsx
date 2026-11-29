import { useState } from 'react';
import type { FormEvent } from 'react';
import {
  Sparkles,
  Send,
  FlaskConical,
  ShieldAlert,
  Bot,
  User,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { DEMO_ASSISTANT_PROMPTS } from '../data/assistantDemo';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  isDemoFallback?: boolean;
}

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'assistant',
    isDemoFallback: true,
    text: 'Hello! I am the Opportune Demo Assistant (static prototype fallback). Ask a question or pick a suggested prompt below to preview how I can explain opportunity descriptions, help draft personal checklists, or point to readiness steps. Please always verify official eligibility and dates directly with the provider.',
  },
];

function buildStaticDemoReply(input: string): string {
  const matchedPrompt = DEMO_ASSISTANT_PROMPTS.find(
    (p) => p.label.toLowerCase() === input.trim().toLowerCase()
  );
  if (matchedPrompt) return matchedPrompt.reply;

  return `Static Demo Fallback Reply: Thank you for testing the assistant UI with "${input.trim()}". No live AI model or external API is connected in Phase 1. In later phases, a server-side endpoint may summarize supplied opportunity text or help draft checklists—without ever overriding deterministic eligibility or inventing official deadlines, links, or benefits.`;
}

export function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');

  const sendPrompt = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };

    const replyMsg: ChatMessage = {
      id: `bot-${Date.now() + 1}`,
      sender: 'assistant',
      isDemoFallback: true,
      text: buildStaticDemoReply(trimmed),
    };

    setMessages((prev) => [...prev, userMsg, replyMsg]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendPrompt(input);
  };

  return (
    <AppShell
      title="AI Assistant (Demo)"
      breadcrumbs={[
        { label: 'Overview', to: '/dashboard' },
        { label: 'AI Assistant' },
      ]}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col rounded-2xl border border-op-border bg-op-surface lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-op-border px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-op-primary/18 text-op-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-op-text">
                  Contextual Opportunity Assistant
                </h2>
                <p className="text-xs text-op-muted">
                  Static demo fallback · No live AI API connected
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-op-warning/30 bg-op-warning/10 px-2.5 py-1 text-xs font-medium text-op-warning">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Demo Fallback</span>
            </span>
          </div>

          <div
            className="flex-1 space-y-4 overflow-y-auto p-5"
            style={{ minHeight: '340px', maxHeight: '520px' }}
            aria-live="polite"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.sender === 'assistant' ? (
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-op-elevated text-op-primary">
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  </span>
                ) : null}

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-op-primary font-medium text-op-primary-fg'
                      : 'border border-op-border bg-op-elevated text-op-text'
                  }`}
                >
                  {msg.isDemoFallback ? (
                    <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-op-warning">
                      Demo Assistant Output — Verify with Official Source
                    </span>
                  ) : null}
                  <p>{msg.text}</p>
                </div>

                {msg.sender === 'user' ? (
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-op-primary/20 text-op-primary">
                    <User className="h-4 w-4" aria-hidden="true" />
                  </span>
                ) : null}
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="border-t border-op-border p-4"
          >
            <div className="flex gap-2.5">
              <label htmlFor="assistant-input" className="sr-only">
                Ask the demo assistant
              </label>
              <input
                id="assistant-input"
                type="text"
                maxLength={300}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question or select a suggested prompt..."
                className="h-11 flex-1 rounded-xl border border-op-border bg-op-bg px-4 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim()}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Send</span>
                <Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-op-border bg-op-surface p-5">
            <h3 className="text-sm font-bold text-op-text">
              Suggested Prompts
            </h3>
            <p className="mt-1 text-xs text-op-muted">
              Click any prompt to preview a static demo response:
            </p>
            <div className="mt-3 space-y-2">
              {DEMO_ASSISTANT_PROMPTS.map((prompt) => (
                <button
                  key={prompt.id}
                  type="button"
                  onClick={() => sendPrompt(prompt.label)}
                  className="w-full rounded-xl border border-op-border bg-op-elevated/70 px-3.5 py-2.5 text-left text-xs font-medium text-op-text transition-colors hover:border-op-primary/45 hover:bg-op-elevated"
                >
                  {prompt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-op-warning/30 bg-op-warning/10 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-op-warning">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>AI Guardrails</span>
            </div>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-op-muted">
              <li>
                • AI cannot override deterministic eligibility checks or set
                verification status.
              </li>
              <li>
                • Generated outputs are drafts for your review, never official
                provider guidance.
              </li>
              <li>
                • No API keys or external AI calls are active in this browser
                prototype.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
