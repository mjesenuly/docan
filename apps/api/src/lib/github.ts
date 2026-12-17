import { CircuitBreaker, fetchJson, guarded } from './resilience.js';
import type { Config } from '../config.js';

/** Minimal GitHub client for the phone → dev pipeline: open a labeled issue and start the agent graph. */
export interface GitHubClient {
  createIssue(title: string, body: string, labels: string[]): Promise<{ number: number; url: string }>;
  dispatchAgentRun(issue: number, chatId: number): Promise<void>;
}

export const githubBreaker = new CircuitBreaker('github', { failureThreshold: 5, resetAfterMs: 30_000 });
export const mockGithubCalls: { kind: string; payload: unknown }[] = [];

export function createGitHub(cfg: Config): GitHubClient {
  if (cfg.externalMode === 'mock' || !cfg.githubToken) {
    let n = 1000;
    return {
      async createIssue(title, body, labels) { mockGithubCalls.push({ kind: 'issue', payload: { title, body, labels } }); n += 1; return { number: n, url: `https://github.com/${cfg.githubRepo}/issues/${n}` }; },
      async dispatchAgentRun(issue, chatId) { mockGithubCalls.push({ kind: 'dispatch', payload: { issue, chatId } }); },
    };
  }
  const call = <T>(path: string, body: unknown) => guarded(githubBreaker, () => fetchJson<T>(`https://api.github.com/repos/${cfg.githubRepo}${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${cfg.githubToken}`, accept: 'application/vnd.github+json', 'content-type': 'application/json', 'user-agent': 'docan-phone-bot' },
    body: JSON.stringify(body),
    timeoutMs: 8_000,
  }));
  return {
    async createIssue(title, body, labels) {
      const r = await call<{ number: number; html_url: string }>('/issues', { title, body, labels });
      return { number: r.number, url: r.html_url };
    },
    async dispatchAgentRun(issue, chatId) {
      await call('/dispatches', { event_type: 'phone-feature', client_payload: { issue, chat_id: chatId } });
    },
  };
}
