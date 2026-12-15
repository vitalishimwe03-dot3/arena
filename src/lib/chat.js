import { find, filter, id, insert, now, save, update } from './store.js';
import { chat as providerChat } from './providers.js';
import { retrieve, indexAttachments, embeddingConfig } from './rag.js';
import { buildSystemPrompt } from './agents.js';
import { TOOL_DEFINITIONS, executeToolCall, requiresApproval, requestApproval } from './tools.js';
import { ApiError } from './http.js';
import { withKeyLock } from './lock.js';
import { assertBudget, recordUsage } from './usage.js';
import { maybeSummarizeConversation, buildMemoryContext } from './summarize.js';
import { getCachedResponse, cacheResponse } from './semantic-cache.js';

const MAX_HISTORY = 24;

export function getAgent(tenantId, agentId) {
  if (!agentId) throw new ApiError(400, 'agentId is required', 'validation_error');
  const agent = find('agents', (a) => a.id === agentId && a.tenantId === tenantId);
  if (!agent) throw new ApiError(404, 'Agent not found', 'not_found');
  return agent;
}

export function getConversation(tenantId, userId, conversationId, guestToken = null) {
  const conversation = find('conversations', (c) => c.id === conversationId && c.tenantId === tenantId
    && (userId ? c.userId === userId : c.guestToken === guestToken));
  if (!conversation) throw new ApiError(404, 'Conversation not found', 'not_found');
  return conversation;
}

export function createConversation({ tenantId, userId, agentId, title, guestToken = null }) {
  const conversation = {
    id: id('con_'),
    tenantId,
    userId,
    guestToken,
    agentId,
    title: title || 'New conversation',
    messages: [],
    createdAt: now(),
    updatedAt: now(),
  };
  return insert('conversations', conversation);
}

export function listConversations(tenantId, userId, agentId, guestToken = null) {
  return filter('conversations', (c) => c.tenantId === tenantId
    && (userId ? c.userId === userId : c.guestToken === guestToken) && (!agentId || c.agentId === agentId))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
    .map(({ messages, ...summary }) => ({ ...summary, messageCount: messages.length }));
}

function providerFor(tenantId, providerId) {
  return providerId ? find('providers', (p) => p.id === providerId && p.tenantId === tenantId) : null;
}

function prepareMessages(conversation, systemPrompt) {
  const messages = [{ role: 'system', content: systemPrompt }];
  const window = conversation.messages.slice(-MAX_HISTORY);

  // The window can start mid-exchange: drop orphan tool results that have no
  // preceding assistant tool_calls (providers reject those with a 400).
  while (window.length && window[0].role === 'tool') window.shift();

  const prepared = [];
  // Tool call ids from the most recent assistant message that still need results.
  let outstanding = [];

  const flushOutstanding = (reason) => {
    for (const callId of outstanding) {
      prepared.push({ role: 'tool', toolCallId: callId, content: JSON.stringify({ ok: false, error: reason }) });
    }
    outstanding = [];
  };

  for (const message of window) {
    if (message.role === 'tool') {
      if (!outstanding.includes(message.toolCallId)) continue; // duplicate/unexpected result
      outstanding = outstanding.filter((callId) => callId !== message.toolCallId);
      prepared.push({ role: 'tool', toolCallId: message.toolCallId, content: message.content });
      continue;
    }
    if (message.role === 'assistant' && message.toolCalls?.length) {
      // A new tool-call round started before the previous one was answered.
      if (outstanding.length) flushOutstanding('Tool result missing (execution was interrupted)');
      prepared.push({ role: 'assistant', content: message.content || '', toolCalls: message.toolCalls });
      outstanding = message.toolCalls.map((call) => call.id);
      continue;
    }
    if (message.role === 'user' || message.role === 'assistant') {
      // Unresolved approvals or expired tool calls must not leave dangling
      // tool_calls — synthesize failure results so providers accept the history.
      if (outstanding.length) flushOutstanding('Tool result unavailable (approval expired or was interrupted)');
      prepared.push({ role: message.role, content: message.content });
    }
  }
  // Window ends on an assistant message whose approval is still pending.
  if (outstanding.length) flushOutstanding('Tool result pending user approval');

  return messages.concat(prepared);
}

function appendUserMessage(conversation, content, messageId) {
  const message = { id: messageId || id('msg_'), role: 'user', content, ts: now() };
  conversation.messages.push(message);
  return message;
}

function appendAssistantMessage(conversation, result, sources = [], messageId) {
  const message = {
    id: messageId || id('msg_'),
    role: 'assistant',
    content: result.content || '',
    ts: now(),
    toolCalls: result.toolCalls || [],
    sources: sources.map(({ text, ...source }) => source),
  };
  conversation.messages.push(message);
  return message;
}

function appendToolMessage(conversation, call, result) {
  const message = {
    id: id('msg_'),
    role: 'tool',
    toolCallId: call.id,
    toolName: call.name,
    content: JSON.stringify(result),
    ts: now(),
  };
  conversation.messages.push(message);
  return message;
}

function allowedTools(agent, user) {
  // Guests are untrusted: never let a guest conversation invoke file or
  // command tools, regardless of how the agent is configured.
  if (!user || String(user.id || '').startsWith('guest_') || user.isGuest) return [];
  const enabled = new Set(agent.tools?.enabled || []);
  return TOOL_DEFINITIONS.filter((tool) => enabled.has(tool.function.name));
}

async function invokeModel({ tenant, user, agent, conversation, systemPrompt, stream, onDelta, signal }) {
  const provider = providerFor(tenant.id, agent.providerId);
  if (!provider) throw new ApiError(400, 'This agent has no active model provider. Ask an admin to configure one.', 'model_not_configured');
  assertBudget(tenant);
  const result = await providerChat(provider, {
    model: agent.model,
    messages: prepareMessages(conversation, systemPrompt),
    tools: allowedTools(agent, user),
    temperature: agent.generation?.temperature ?? 0.6,
    maxTokens: agent.generation?.maxTokens || 2048,
    responseFormat: agent.generation?.responseFormat || null,
    stream,
    signal,
  }, onDelta);
  recordUsage({
    tenantId: tenant.id,
    userId: user?.id?.startsWith?.('guest_') ? null : (user?.id || null),
    agentId: agent.id,
    conversationId: conversation.id,
    providerId: provider.id,
    model: agent.model,
    usage: result.usage,
    stream: Boolean(stream),
  });
  return result;
}

function emit(onEvent, event, data) {
  if (typeof onEvent === 'function') onEvent(event, data);
}

export async function handleToolCalls({ tenant, user, agent, conversation, calls, sources, onEvent, depth = 0, signal }) {
  let pendingCount = 0;
  let executedCount = 0;
  for (const call of calls) {
    if (requiresApproval(agent, call.name)) {
      const token = requestApproval({
        tenantId: tenant.id,
        userId: user.id,
        conversationId: conversation.id,
        agentId: agent.id,
        toolCall: call,
      });
      pendingCount += 1;
      emit(onEvent, 'tool', { toolCall: call, status: 'pending', approvalToken: token });
    } else {
      const result = await executeToolCall(tenant.id, call);
      appendToolMessage(conversation, call, result);
      executedCount += 1;
      emit(onEvent, 'tool', { toolCall: call, status: 'done', result });
    }
  }
  conversation.updatedAt = now();
  save();
  if (executedCount && depth < 4) {
    await continueModel({ tenant, user, agent, conversation, sources, onEvent, depth: depth + 1, signal });
  }
  return pendingCount;
}

export async function continueModel({ tenant, user, agent, conversation, sources = [], onEvent, stream = false, depth = 0, assistantMessageId, signal }) {
  // Inject long-term memory (conversation summary) into system prompt
  const memoryContext = buildMemoryContext(conversation);
  const systemPrompt = buildSystemPrompt(agent, tenant, sources) + memoryContext;
  const result = await invokeModel({ tenant, user, agent, conversation, systemPrompt, stream, signal, onDelta: (text) => emit(onEvent, 'delta', { text }) });
  const assistant = appendAssistantMessage(conversation, result, sources, assistantMessageId);
  conversation.updatedAt = now();
  save();
  emit(onEvent, 'message', { message: assistant });
  if (result.toolCalls?.length) {
    await handleToolCalls({ tenant, user, agent, conversation, calls: result.toolCalls, sources, onEvent, depth });
  }
  // Trigger background summarization after assistant responds. Never let a
  // summarization failure reject the chat turn.
  maybeSummarizeConversation({ tenant, conversation }).catch((error) => {
    console.warn('[PeaceAI] Background summarization failed:', error.message);
  });
  return { assistant, toolCalls: result.toolCalls || [] };
}

async function runChatUnlocked({ tenant, user, agent, conversation, message, attachments = [], onEvent, stream = false, ids = {}, signal }) {
  if (message) appendUserMessage(conversation, message, ids.userMessageId);
  conversation.updatedAt = now();
  save();

  const lastIsUser = conversation.messages.length > 0 && conversation.messages[conversation.messages.length - 1].role === 'user';
  if (!message && !attachments.length && !lastIsUser) throw new ApiError(400, 'A message or attachment is required', 'validation_error');

  // Semantic cache: only standalone first-turn questions qualify — no tools,
  // attachments, or knowledge bases, so the answer cannot depend on hidden
  // context. Streaming turns replay the cached text as deltas.
  const embedConfig = embeddingConfig(tenant.id, agent);
  const hasTools = Array.isArray(agent.tools?.enabled) && agent.tools.enabled.length > 0;
  const hasKnowledge = Array.isArray(agent.knowledgeBaseIds) && agent.knowledgeBaseIds.length > 0;
  const firstUserTurn = conversation.messages.filter((m) => m.role === 'user').length === 1;
  const useCache = Boolean(message) && !attachments.length && !hasTools && !hasKnowledge && firstUserTurn;

  if (useCache) {
    const cachedResponse = await getCachedResponse(tenant.id, agent, message, embedConfig);
    if (cachedResponse) {
      const assistantMessage = {
        id: ids.assistantMessageId || id('msg_'),
        role: 'assistant',
        content: cachedResponse,
        ts: now(),
        toolCalls: [],
        sources: [],
        cached: true,
      };
      // Replay as deltas so the streaming UI renders it like a live answer.
      if (stream) {
        const pieces = cachedResponse.match(/[\s\S]{1,64}/g) || [cachedResponse];
        for (const piece of pieces) emit(onEvent, 'delta', { text: piece });
      }
      conversation.messages.push(assistantMessage);
      conversation.updatedAt = now();
      save();
      emit(onEvent, 'message', { message: assistantMessage });
      return { conversation, reply: cachedResponse, toolCalls: [], sources: [], cached: true };
    }
  }

  const extraChunks = attachments.length ? await indexAttachments(tenant.id, agent, attachments) : [];
  let sources = [];
  if (extraChunks.length || (agent.knowledgeBaseIds || []).length) {
    sources = await retrieve(tenant.id, agent, message || '', { topK: 6, extraChunks });
  }
  emit(onEvent, 'sources', { sources });

  const result = await continueModel({ tenant, user, agent, conversation, sources, onEvent, stream, signal, assistantMessageId: ids.assistantMessageId });

  // Cache the response for future standalone questions.
  if (useCache && result.assistant.content && !result.toolCalls?.length) {
    await cacheResponse(tenant.id, agent, message, result.assistant.content, embedConfig).catch(() => {});
  }

  return { conversation, reply: result.assistant.content, toolCalls: result.toolCalls, sources };
}

export function runChat(options) {
  return withKeyLock(`conversation:${options.conversation?.id || id('tmp_')}`, () => runChatUnlocked(options));
}

export function sourcesFromConversation(conversation) {
  for (let index = conversation.messages.length - 1; index >= 0; index -= 1) {
    const message = conversation.messages[index];
    if (message.role === 'assistant' && Array.isArray(message.sources)) return message.sources;
  }
  return [];
}

export async function continueAfterApprovals({ tenant, user, conversation, results, stream = false, onEvent }) {
  const agent = getAgent(tenant.id, conversation.agentId);
  for (const { call, result } of results) {
    appendToolMessage(conversation, call, result);
    emit(onEvent, 'tool', { toolCall: call, status: 'done', result });
  }
  conversation.updatedAt = now();
  save();
  const response = await continueModel({
    tenant,
    user,
    agent,
    conversation,
    sources: sourcesFromConversation(conversation),
    onEvent,
    stream,
  });
  return { conversation, reply: response.assistant.content };
}

export function updateConversationTitle(conversation, title) {
  return update('conversations', conversation.id, { title, updatedAt: now() });
}
