import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bot, CheckCircle2, Minus, RotateCcw, Send, UserRound, X } from 'lucide-react';
import { getSuggestedQuestions } from '../../services/assistantService.js';
import { useAssistant } from '../../contexts/AssistantContext.jsx';
import { getRoleTheme } from '../../config/roleTheme.js';

function formatTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function AnswerContent({ answer, navigate }) {
  return (
    <div className="space-y-3 text-[13px] leading-[1.45] text-slate-800">
      <p>{answer.text}</p>
      {answer.steps?.length > 0 && (
        <ol className="space-y-2.5">
          {answer.steps.map((step, index) => (
            <li key={`${index}-${step}`} className="flex items-start gap-2.5">
              <span className="mt-px flex h-[21px] w-[21px] shrink-0 items-center justify-center rounded-full bg-[#14294d] text-[11px] font-bold text-white">{index + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
      )}
      {answer.why && (
        <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2.5 text-[12px] text-emerald-950">
          <p className="mb-0.5 flex items-center gap-1.5 font-bold"><CheckCircle2 aria-hidden="true" className="h-4 w-4 text-emerald-600" />Why this step?</p>
          <p className="pl-[22px]">{answer.why}</p>
        </div>
      )}
      {answer.destination && navigate && (
        <button
          type="button"
          onClick={() => navigate(answer.destination.id)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 text-xs font-semibold text-blue-800 outline-none transition hover:bg-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100"
        >
          Open {answer.destination.label}<ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function ChatMessage({ message, navigate }) {
  const isUser = message.role === 'user';
  return (
    <div className={`flex items-start gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <span aria-hidden="true" className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Bot className="h-[19px] w-[19px]" />
        </span>
      )}
      <div className={`max-w-[86%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div className={`rounded-2xl px-3.5 py-3 ${isUser ? 'rounded-tr-md bg-blue-600 text-white shadow-sm' : 'rounded-tl-md border border-slate-100 bg-slate-50 text-slate-900'}`}>
          {message.text ? <p className="text-[13px] leading-[1.45]">{message.text}</p> : null}
          {message.answer ? <AnswerContent answer={message.answer} navigate={navigate} /> : null}
        </div>
        <p className={`mt-1 px-1 text-[10px] text-slate-400 ${isUser ? 'text-right' : ''}`}>{formatTime(message.createdAt)}</p>
      </div>
      {isUser && (
        <span aria-hidden="true" className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700">
          <UserRound className="h-[18px] w-[18px]" />
        </span>
      )}
    </div>
  );
}

function SuggestedQuestions({ questions, onSelect, disabled }) {
  if (!questions.length) return null;
  return (
    <section className="shrink-0 border-t border-slate-100 bg-white px-3.5 py-2.5" aria-label="Suggested questions">
      <p className="mb-2 text-[11px] font-semibold text-slate-500">You can also ask:</p>
      <div className="flex flex-wrap gap-1.5">
        {questions.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(question)}
            className="min-h-8 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 outline-none transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {question}
          </button>
        ))}
      </div>
    </section>
  );
}

export function AssistantWidget() {
  const { appContext, messages, isResponding, sendMessage, startNewConversation, navigate } = useAssistant();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const messageEndRef = useRef(null);
  const questions = getSuggestedQuestions(appContext);
  const theme = getRoleTheme(appContext.role);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isResponding]);

  async function submitQuestion(question = draft) {
    const value = question.trim();
    if (!value || isResponding) return;
    setDraft('');
    await sendMessage(value);
  }

  function handleSubmit(event) {
    event.preventDefault();
    submitQuestion();
  }

  return (
    <>
      <section
          data-testid="assistant-panel"
          aria-label="StartupSetu Assistant"
          aria-hidden={!open}
          className={`${open ? '' : 'invisible'} fixed bottom-5 right-5 z-[80] flex h-[min(80vh,760px)] min-h-[420px] max-h-[calc(100dvh-2.5rem)] w-[min(390px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-[0_18px_55px_rgba(15,23,42,.24)] max-[639px]:bottom-[5.5rem] max-[639px]:h-[min(58vh,620px)] max-[639px]:min-h-0`}
        >
          <header className={`flex min-h-[72px] shrink-0 items-center justify-between gap-2 ${theme.assistant} px-3.5 py-3 text-white`}>
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white shadow-inner">
                <Bot aria-hidden="true" className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-[15px] font-bold tracking-tight">StartupSetu Assistant</h2>
                <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-blue-100/85">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_0_3px_rgba(52,211,153,.13)]" />
                  MVP guidance · {appContext.roleLabel}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button type="button" onClick={startNewConversation} aria-label="Start new conversation" title="New conversation" className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/80">
                <RotateCcw aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Minimize assistant" title="Minimize" className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/80">
                <Minus aria-hidden="true" className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close assistant" title="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-blue-100 outline-none transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/80">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
          </header>

          <p className="sr-only" data-testid="assistant-context">
            {appContext.roleLabel} · {appContext.currentPage.label} · {appContext.workflow}
          </p>

          <div data-testid="assistant-messages" role="log" aria-live="polite" aria-relevant="additions text" className="min-h-0 flex-1 space-y-4 overflow-y-auto bg-white px-3.5 py-4">
            {messages.map((message) => <ChatMessage key={message.id} message={message} navigate={navigate} />)}
            {isResponding && (
              <div role="status" className="flex items-center gap-2.5 text-xs text-slate-500">
                <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-emerald-700"><Bot className="h-4 w-4" /></span>
                Preparing role-aware steps…
              </div>
            )}
            <div ref={messageEndRef} />
          </div>

          <SuggestedQuestions questions={questions} onSelect={(question) => submitQuestion(question)} disabled={isResponding} />

          <form onSubmit={handleSubmit} className="flex shrink-0 items-center gap-2 border-t border-slate-100 bg-white px-3.5 py-3">
            <label htmlFor="assistant-question" className="sr-only">Ask something about StartupSetu</label>
            <input
              id="assistant-question"
              data-testid="assistant-input"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask something about StartupSetu…"
              maxLength={500}
              disabled={isResponding}
              className="h-11 min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 text-[13px] text-slate-800 shadow-[inset_0_1px_2px_rgba(15,23,42,.04)] outline-none transition placeholder:text-slate-400 focus-visible:border-blue-400 focus-visible:ring-4 focus-visible:ring-blue-100 disabled:bg-slate-50"
            />
            <button
              type="submit"
              aria-label="Send question"
              data-testid="assistant-send"
              disabled={!draft.trim() || isResponding}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm outline-none transition hover:bg-blue-700 focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send aria-hidden="true" className="h-[18px] w-[18px]" />
            </button>
          </form>
          <p className="shrink-0 bg-white pb-2 text-center text-[10px] text-slate-400">Verified in-app guidance · not live AI</p>
      </section>

      <button
        type="button"
        data-testid="assistant-launcher"
        aria-label={open ? 'Hide StartupSetu Assistant' : 'Open StartupSetu Assistant'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`assistant-launcher fixed bottom-6 z-[81] flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-[0_8px_24px_rgba(37,99,235,.38)] outline-none transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-[0_12px_28px_rgba(37,99,235,.42)] focus-visible:ring-4 focus-visible:ring-blue-200 focus-visible:ring-offset-2 motion-reduce:transform-none motion-reduce:transition-none ${open ? 'assistant-launcher-open' : 'right-6'}`}
      >
        <Bot aria-hidden="true" className="h-8 w-8" />
        {!open && <span aria-hidden="true" className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-400" />}
      </button>
    </>
  );
}
