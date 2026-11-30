import { useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Send, FlaskConical, ShieldAlert, Bot, User } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { DEMO_ASSISTANT_PROMPTS } from '../data/assistantDemo';
import { useOpportune } from '../app/OpportuneContext';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  isDemoFallback?: boolean;
}

const INITIAL_MESSAGES: ChatMessage[] = [{
  id: 'msg-welcome',
  sender: 'assistant',
  text: 'Hello! Ask me about opportunities, eligibility details, skill gaps, preparation steps, or an application checklist. I use the profile and opportunity details available in Opportune when provided. Confirm official requirements and dates with the provider.',
}];

function buildStaticDemoReply(input: string): string {
  const matchedPrompt = DEMO_ASSISTANT_PROMPTS.find(
    (prompt) => prompt.label.toLowerCase() === input.trim().toLowerCase()
  );
  if (matchedPrompt) return matchedPrompt.reply;
  return `Demo fallback: I could not reach Gemini for “${input.trim()}”. I can still offer general preparation guidance, but this response is not based on a live AI request. Check any official opportunity rules, dates, benefits, and links with the provider.`;
}

export function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [apiStatus, setApiStatus] = useState<'ready' | 'connected' | 'fallback'>('ready');
  const { profile, opportunities } = useOpportune();
  const [searchParams] = useSearchParams();
  const selectedOpportunity = opportunities.find((item) => item.id === searchParams.get('opportunityId'));

  const sendPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;
    const userMessage: ChatMessage = { id: `user-${Date.now()}`, sender: 'user', text: trimmed };
    const priorTurns = messages.filter((item) => item.id !== 'msg-welcome').slice(-8).map((item) => ({
      role: item.sender,
      text: item.text,
    }));
    setMessages((previous) => [...previous, userMessage]);
    setInput('');
    setIsLoading(true);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: priorTurns,
          context: {
            profile: {
              educationStage: profile.educationStage,
              course: profile.classOrCourse,
              yearOfStudy: profile.yearOfStudy,
              fieldOfStudy: profile.fieldOfStudy,
              skills: profile.skills,
              interests: profile.interests,
              goals: profile.goals,
            },
            ...(selectedOpportunity ? {
              opportunity: {
                title: selectedOpportunity.title,
                organization: selectedOpportunity.organization,
                category: selectedOpportunity.category,
                summary: selectedOpportunity.summary,
                description: selectedOpportunity.description,
                requiredSkills: selectedOpportunity.skills,
                deadline: selectedOpportunity.deadline,
                educationStages: selectedOpportunity.educationStages,
                eligibilityCriteria: selectedOpportunity.eligibilityCriteria,
                officialUrl: selectedOpportunity.officialUrl,
                sourceName: selectedOpportunity.sourceName,
                sourceUrl: selectedOpportunity.sourceUrl,
              },
            } : {}),
          },
        }),
      });
      const payload = await response.json() as { reply?: unknown; error?: unknown };
      if (!response.ok || typeof payload.reply !== 'string') {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Assistant request failed.');
      }
      setApiStatus('connected');
      setMessages((previous) => [...previous, {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        text: payload.reply as string,
      }]);
    } catch (error) {
      setApiStatus('fallback');
      const reason = error instanceof Error ? error.message : 'Gemini is temporarily unavailable.';
      setMessages((previous) => [...previous, {
        id: `bot-${Date.now()}`,
        sender: 'assistant',
        isDemoFallback: true,
        text: `${reason} ${buildStaticDemoReply(trimmed)}`,
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void sendPrompt(input);
  };

  return (
    <AppShell
      title="AI Assistant"
      breadcrumbs={[{ label: 'Overview', to: '/dashboard' }, { label: 'AI Assistant' }]}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col rounded-2xl border border-op-border bg-op-surface lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-op-border px-5 py-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-op-primary/18 text-op-primary">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-op-text">Contextual Opportunity Assistant</h2>
                <p className="text-xs text-op-muted">Replies use Gemini when the server connection is available.</p>
              </div>
            </div>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${apiStatus === 'fallback' ? 'border-op-warning/30 bg-op-warning/10 text-op-warning' : 'border-op-primary/30 bg-op-primary/10 text-op-primary'}`}>
              {apiStatus === 'fallback' ? <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{apiStatus === 'fallback' ? 'Demo fallback active' : apiStatus === 'connected' ? 'Gemini responded' : 'Gemini API available'}</span>
            </span>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5" style={{ minHeight: '340px', maxHeight: '520px' }} aria-live="polite" aria-relevant="additions text">
            {messages.map((message) => (
              <div key={message.id} className={`flex gap-3 ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.sender === 'assistant' ? <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-op-elevated text-op-primary"><Bot className="h-4 w-4" aria-hidden="true" /></span> : null}
                <div className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.sender === 'user' ? 'bg-op-primary font-medium text-op-primary-fg' : 'border border-op-border bg-op-elevated text-op-text'}`}>
                  {message.isDemoFallback ? <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-op-warning">Demo fallback · Verify with official source</span> : null}
                  <p>{message.text}</p>
                </div>
                {message.sender === 'user' ? <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-op-primary/20 text-op-primary"><User className="h-4 w-4" aria-hidden="true" /></span> : null}
              </div>
            ))}
            {isLoading ? <p role="status" className="text-sm text-op-muted">Gemini is preparing a reply…</p> : null}
          </div>

          <form onSubmit={handleSubmit} className="border-t border-op-border p-4">
            <div className="flex gap-2.5">
              <label htmlFor="assistant-input" className="sr-only">Ask the Opportune assistant</label>
              <input id="assistant-input" type="text" maxLength={500} value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask a question or select a suggested prompt..." className="h-11 flex-1 rounded-xl border border-op-border bg-op-bg px-4 text-sm text-op-text placeholder:text-op-muted focus:border-op-primary focus:outline-none" />
              <button type="submit" disabled={!input.trim() || isLoading} className="inline-flex h-11 items-center gap-2 rounded-xl bg-op-primary px-4 text-sm font-semibold text-op-primary-fg transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
                <span>{isLoading ? 'Sending' : 'Send'}</span><Send className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className="sr-only" aria-live="polite">{apiStatus === 'connected' ? 'Gemini answered successfully.' : apiStatus === 'fallback' ? 'Gemini is unavailable; a labelled demo fallback was shown.' : ''}</p>
          </form>
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-op-border bg-op-surface p-5">
            <h3 className="text-sm font-bold text-op-text">Suggested Prompts</h3>
            <p className="mt-1 text-xs text-op-muted">Send a question to Gemini using your available context:</p>
            <div className="mt-3 space-y-2">
              {DEMO_ASSISTANT_PROMPTS.map((prompt) => <button key={prompt.id} type="button" disabled={isLoading} onClick={() => void sendPrompt(prompt.label)} className="w-full rounded-xl border border-op-border bg-op-elevated/70 px-3.5 py-2.5 text-left text-xs font-medium text-op-text transition-colors hover:border-op-primary/45 hover:bg-op-elevated disabled:opacity-50">{prompt.label}</button>)}
            </div>
          </div>
          <div className="rounded-2xl border border-op-warning/30 bg-op-warning/10 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-op-warning"><ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" /><span>AI Guardrails</span></div>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-op-muted">
              <li>• Replies use only the profile and opportunity details supplied by Opportune, plus general guidance.</li>
              <li>• Missing official dates, eligibility rules, benefits, or links are identified as unavailable.</li>
              <li>• AI cannot override deterministic eligibility checks or set verification status.</li>
            </ul>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
