import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { answerAssistantQuestion, createAssistantGreeting } from '../services/assistantService.js';

const AssistantContext = createContext(null);

function createStorageKey(appContext) {
  const role = encodeURIComponent(appContext?.role || 'guest');
  const persona = encodeURIComponent(appContext?.personaId || 'default');
  return `startupsetu:assistant:v1:${role}:${persona}`;
}

function loadMessages(storageKey, appContext) {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length && parsed.every((item) => item && ['user', 'assistant'].includes(item.role))) {
        return parsed;
      }
    }
  } catch {
    // The assistant remains usable when storage is unavailable or malformed.
  }
  return [createAssistantGreeting(appContext)];
}

let nextMessageId = 0;
function createMessageId() {
  nextMessageId += 1;
  return `assistant-message-${Date.now()}-${nextMessageId}`;
}

export function AssistantProvider({ appContext, onNavigate, children }) {
  const storageKey = createStorageKey(appContext);
  const [messages, setMessages] = useState(() => loadMessages(storageKey, appContext));
  const [isResponding, setIsResponding] = useState(false);
  const responseGeneration = useRef(0);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // Conversation state still works for the current app session.
    }
  }, [messages, storageKey]);

  const sendMessage = useCallback(async (rawQuestion) => {
    const question = String(rawQuestion || '').trim();
    if (!question || isResponding) return;

    const generation = responseGeneration.current;
    const userMessage = {
      id: createMessageId(),
      role: 'user',
      createdAt: new Date().toISOString(),
      text: question,
    };
    setMessages((current) => [...current, userMessage]);
    setIsResponding(true);

    try {
      // The MVP knowledge service is local and deterministic; the short delay gives the UI a clear response state.
      await new Promise((resolve) => setTimeout(resolve, 180));
      const answer = answerAssistantQuestion(question, appContext);
      if (generation !== responseGeneration.current) return;
      setMessages((current) => [...current, {
        id: createMessageId(),
        role: 'assistant',
        createdAt: new Date().toISOString(),
        answer,
      }]);
    } catch {
      if (generation !== responseGeneration.current) return;
      setMessages((current) => [...current, {
        id: createMessageId(),
        role: 'assistant',
        createdAt: new Date().toISOString(),
        text: 'I couldn’t prepare those steps. Please try a suggested question or ask about a page available to your role.',
      }]);
    } finally {
      if (generation === responseGeneration.current) setIsResponding(false);
    }
  }, [appContext, isResponding]);

  const startNewConversation = useCallback(() => {
    responseGeneration.current += 1;
    setIsResponding(false);
    setMessages([createAssistantGreeting(appContext)]);
  }, [appContext]);

  const value = useMemo(() => ({
    appContext,
    messages,
    isResponding,
    sendMessage,
    startNewConversation,
    navigate: onNavigate,
  }), [appContext, messages, isResponding, sendMessage, startNewConversation, onNavigate]);

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant() {
  const value = useContext(AssistantContext);
  if (!value) throw new Error('useAssistant must be used inside AssistantProvider');
  return value;
}
