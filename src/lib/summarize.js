// Conversation Summarization — generates condensed summaries for long-term memory.
// Summaries are stored on conversations and injected into system prompts for context.

import { chat as providerChat } from './providers.js';
import { find, update } from './store.js';
import { ApiError } from './http.js';

const SUMMARY_TRIGGER_THRESHOLD = 20; // Summarize after this many messages
const SUMMARY_MAX_TOKENS = 500;
const SUMMARY_TEMPERATURE = 0.3;

const SUMMARY_SYSTEM_PROMPT = `You are a conversation summarizer. Create a concise, factual summary of the conversation that captures:
- Key topics discussed
- Important facts, decisions, or conclusions
- User preferences or constraints revealed
- Any ongoing tasks or unresolved questions
- Names, dates, and specific details that would be useful for future context

Write in third person, past tense. Be concise but preserve actionable details. Maximum 500 tokens.`;

function buildSummaryPrompt(conversation) {
  const messages = conversation.messages
    .filter(m => m.role === 'user' || m.role === 'assistant')
    .slice(-SUMMARY_TRIGGER_THRESHOLD * 2); // Look at recent messages

  const transcript = messages
    .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
    .join('\n\n');

  return `Summarize this conversation:\n\n${transcript}`;
}

export async function generateSummary(tenant, provider, model, conversation) {
  if (!conversation.messages || conversation.messages.length < SUMMARY_TRIGGER_THRESHOLD) {
    return null; // Not enough messages to summarize
  }

  try {
    const result = await providerChat(provider, {
      model,
      messages: [
        { role: 'system', content: SUMMARY_SYSTEM_PROMPT },
        { role: 'user', content: buildSummaryPrompt(conversation) },
      ],
      temperature: SUMMARY_TEMPERATURE,
      maxTokens: SUMMARY_MAX_TOKENS,
      stream: false,
    });

    return result.content?.trim() || null;
  } catch (error) {
    console.warn('[PeaceAI] Summary generation failed:', error.message);
    return null;
  }
}

export async function maybeSummarizeConversation({ tenant, conversation, force = false }) {
  try {
    // Check if we should summarize
    const userAssistantMessages = conversation.messages.filter(m => m.role === 'user' || m.role === 'assistant').length;

    // First pass: summarize once the conversation is long enough.
    // Re-summarize only when another full threshold of messages accumulated.
    const alreadySummarized = Boolean(conversation.summary);
    const threshold = alreadySummarized
      ? (conversation.summarizedAtIndex || 0) + SUMMARY_TRIGGER_THRESHOLD
      : SUMMARY_TRIGGER_THRESHOLD;
    if (!force && userAssistantMessages < threshold) return conversation;

    // Never summarize concurrently for the same conversation.
    if (conversation.summaryInProgress) return conversation;
    conversation.summaryInProgress = true;
    update('conversations', conversation.id, { summaryInProgress: true });

    // Find a suitable provider for summarization (prefer the agent's provider)
    const agent = find('agents', a => a.id === conversation.agentId && a.tenantId === tenant.id);
    if (!agent?.providerId) return conversation;

    const provider = find('providers', p => p.id === agent.providerId && p.tenantId === tenant.id);
    if (!provider) return conversation;

    // Use a cheap/fast model if available, otherwise use the agent's model
    const summaryModel = agent.summaryModel || agent.model;

    const summary = await generateSummary(tenant, provider, summaryModel, conversation);
    if (!summary) return conversation;

    // Update conversation with summary
    const updated = update('conversations', conversation.id, {
      summary,
      summarizedAtIndex: userAssistantMessages,
      summaryUpdatedAt: new Date().toISOString(),
      summaryInProgress: false,
    });

    return updated;
  } finally {
    conversation.summaryInProgress = false;
    const stored = find('conversations', (c) => c.id === conversation.id);
    if (stored?.summaryInProgress) update('conversations', conversation.id, { summaryInProgress: false });
  }
}

export function buildMemoryContext(conversation) {
  if (!conversation.summary) return '';
  
  return `\n\n--- Conversation Memory (Summary of Previous Context) ---\n${conversation.summary}\n--- End Memory ---`;
}