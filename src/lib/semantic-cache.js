// Semantic Cache — caches LLM responses for semantically similar queries.
// Uses embedding similarity to find cached answers for near-duplicate queries.
//
// Correctness rules:
// - Only first-turn, standalone questions are cached (no attachments, no
//   knowledge bases, no tools), so the answer cannot depend on hidden context.
// - Entries are fingerprinted with the agent's persona/model/settings so
//   editing an agent invalidates its cached answers.
// - Entries expire after CACHE_TTL_DAYS and are cleaned up periodically.

import { embed } from './providers.js';
import { filter, id, insert, remove, update } from './store.js';

const CACHE_COLLECTION = 'semanticCache';
const SIMILARITY_THRESHOLD = 0.92; // High threshold for semantic equivalence
const MAX_CACHE_ENTRIES = 1000;
const CACHE_TTL_DAYS = 30;
const CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // every 6 hours

function cosine(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (!normA || !normB) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function normalizeQuery(query) {
  return String(query || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[?!.]+$/, '')
    .trim();
}

// Cheap synchronous fingerprint of everything that shapes an answer.
export function agentCacheFingerprint(agent) {
  const parts = [
    agent.persona || '',
    agent.providerId || '',
    agent.model || '',
    agent.generation?.temperature ?? '',
    agent.generation?.maxTokens ?? '',
    (agent.knowledgeBaseIds || []).slice().sort().join(','),
  ];
  let hash = 5381;
  const input = parts.join('|');
  for (let i = 0; i < input.length; i += 1) hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

function notExpired(entry) {
  const cutoff = Date.now() - CACHE_TTL_DAYS * 24 * 60 * 60 * 1000;
  return new Date(entry.lastAccessedAt || entry.createdAt).getTime() >= cutoff;
}

export async function getCachedResponse(tenantId, agent, query, embeddingConfig) {
  const fingerprint = agentCacheFingerprint(agent);
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery) return null;

  const entriesForAgent = () => filter(CACHE_COLLECTION, (entry) =>
    entry.tenantId === tenantId
    && entry.agentId === agent.id
    && entry.fingerprint === fingerprint
    && notExpired(entry));

  // Exact normalized match (fastest, no embedding call)
  const exact = entriesForAgent().find((entry) => entry.normalizedQuery === normalizedQuery);
  if (exact) {
    update(CACHE_COLLECTION, exact.id, {
      hitCount: (exact.hitCount || 0) + 1,
      lastAccessedAt: new Date().toISOString(),
    });
    return exact.response;
  }

  // Semantic similarity search (requires embeddings)
  if (!embeddingConfig) return null;
  try {
    const queryVector = (await embed(embeddingConfig.provider, embeddingConfig.model, [normalizedQuery]))[0];
    if (!queryVector) return null;

    let bestMatch = null;
    let bestScore = 0;
    for (const entry of entriesForAgent()) {
      if (!entry.vector) continue;
      const score = cosine(queryVector, entry.vector);
      if (score > bestScore && score >= SIMILARITY_THRESHOLD) {
        bestScore = score;
        bestMatch = entry;
      }
    }

    if (bestMatch) {
      update(CACHE_COLLECTION, bestMatch.id, {
        hitCount: (bestMatch.hitCount || 0) + 1,
        lastAccessedAt: new Date().toISOString(),
      });
      return bestMatch.response;
    }
  } catch (error) {
    console.warn('[PeaceAI] Semantic cache lookup failed:', error.message);
  }

  return null;
}

export async function cacheResponse(tenantId, agent, query, response, embeddingConfig) {
  const fingerprint = agentCacheFingerprint(agent);
  const normalizedQuery = normalizeQuery(query);
  if (!normalizedQuery || !response) return;

  // Update an existing entry for this exact query.
  const existing = filter(CACHE_COLLECTION, (entry) =>
    entry.tenantId === tenantId
    && entry.agentId === agent.id
    && entry.fingerprint === fingerprint
    && entry.normalizedQuery === normalizedQuery);
  if (existing.length > 0) {
    update(CACHE_COLLECTION, existing[0].id, {
      response,
      lastAccessedAt: new Date().toISOString(),
    });
    return;
  }

  // Embedding is optional: the exact-match path still works without it.
  let vector = null;
  if (embeddingConfig) {
    try {
      vector = (await embed(embeddingConfig.provider, embeddingConfig.model, [normalizedQuery]))[0] || null;
    } catch (error) {
      console.warn('[PeaceAI] Cache embedding failed:', error.message);
    }
  }

  // Evict expired + least-used entries if at capacity.
  cleanupExpiredCache();
  const allEntries = filter(CACHE_COLLECTION, (entry) => entry.tenantId === tenantId);
  if (allEntries.length >= MAX_CACHE_ENTRIES) {
    const toRemove = allEntries
      .sort((a, b) => (a.hitCount || 0) - (b.hitCount || 0))
      .slice(0, Math.max(1, Math.floor(MAX_CACHE_ENTRIES * 0.1)));
    for (const entry of toRemove) remove(CACHE_COLLECTION, (e) => e.id === entry.id);
  }

  insert(CACHE_COLLECTION, {
    id: id('cache_'),
    tenantId,
    agentId: agent.id,
    fingerprint,
    normalizedQuery,
    query,
    response,
    vector,
    hitCount: 0,
    createdAt: new Date().toISOString(),
    lastAccessedAt: new Date().toISOString(),
  });
}

export function clearCache(tenantId, agentId = null) {
  if (agentId) {
    remove(CACHE_COLLECTION, (entry) => entry.tenantId === tenantId && entry.agentId === agentId);
  } else {
    remove(CACHE_COLLECTION, (entry) => entry.tenantId === tenantId);
  }
}

export function cleanupExpiredCache() {
  const cutoff = new Date(Date.now() - CACHE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const expired = filter(CACHE_COLLECTION, (entry) => (entry.lastAccessedAt || entry.createdAt) < cutoff);
  for (const entry of expired) remove(CACHE_COLLECTION, (e) => e.id === entry.id);
  return expired.length;
}

export function getCacheStats(tenantId, agentId = null) {
  const entries = agentId
    ? filter(CACHE_COLLECTION, (e) => e.tenantId === tenantId && e.agentId === agentId)
    : filter(CACHE_COLLECTION, (e) => e.tenantId === tenantId);
  const totalHits = entries.reduce((sum, e) => sum + (e.hitCount || 0), 0);
  return {
    entryCount: entries.length,
    totalHits,
    avgHitsPerEntry: entries.length > 0 ? totalHits / entries.length : 0,
  };
}

let cleanupTimer = null;

// Periodically drop expired entries. Called once at server startup.
export function startCacheMaintenance() {
  if (cleanupTimer) return;
  cleanupTimer = setInterval(() => {
    try {
      cleanupExpiredCache();
    } catch (error) {
      console.warn('[PeaceAI] Cache cleanup failed:', error.message);
    }
  }, CLEANUP_INTERVAL_MS);
  cleanupTimer.unref?.();
}
