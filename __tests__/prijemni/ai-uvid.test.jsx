// @vitest-environment happy-dom
import React from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import CompareInsight from '@/components/prijemni/CompareInsight.js?lang.jsx';
import { POST } from '@/app/api/prijemni/compare-insight/route.js';
import { AI_LIMIT_MESSAGE } from '@/lib/ai-usage/messages';
import { HAIKU } from '@/lib/ai-usage/models';

const m = vi.hoisted(() => ({ ai: vi.fn(), rezerviraj: vi.fn(), zavrsi: vi.fn() }));
vi.mock('@/lib/billing/requirePro', () => ({ requirePro: async () => null }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) } }) }));
vi.mock('@/lib/config/featureFlags', () => ({ isAiEndpointsEnabled: () => true }));
vi.mock('@/lib/ai-usage/ledger', () => ({ reserveUsage: m.rezerviraj, completeUsage: m.zavrsi, markUsageUncertain: async () => {}, releaseUsage: async () => {} }));
vi.mock('@anthropic-ai/sdk', () => ({ default: class { messages = { create: m.ai }; } }));

const posalji = () => POST(new Request('http://localhost/', { method: 'POST', body: JSON.stringify({ studiji: [{ ime: 'A' }, { ime: 'B' }] }) }));
const usage = { input_tokens: 1, output_tokens: 1 };
beforeEach(() => { vi.clearAllMocks(); m.rezerviraj.mockResolvedValue({ requestId: 'r' }); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it('čita tekst i kad odgovor počne razmišljanjem, a rezervira koliko smije potrošiti', async () => {
  m.ai.mockResolvedValue({ content: [{ type: 'thinking', thinking: 'skriveno' }, { type: 'text', text: ' Uvid. ' }], usage, stop_reason: 'end_turn' });
  expect(await (await posalji()).json()).toEqual({ insight: 'Uvid.' });
  const poziv = m.ai.mock.calls[0][0];
  expect(poziv.model).toBe(HAIKU);
  expect(m.rezerviraj).toHaveBeenCalledWith(expect.objectContaining({ model: HAIKU, maxOutputTokens: poziv.max_tokens }));
});

it.each(['max_tokens', 'refusal'])('nedovršen odgovor (%s) nije uvid', async (stop_reason) => {
  m.ai.mockResolvedValue({ content: [{ type: 'text', text: 'Pola' }], usage, stop_reason });
  expect((await posalji()).status).toBe(502);
  expect(m.zavrsi).toHaveBeenCalledOnce();
});

it('potrošen limit učenik vidi kao limit, a ne kao kvar', async () => {
  m.rezerviraj.mockRejectedValue(Object.assign(new Error('x'), { code: 'AI_BUDGET_EXCEEDED' }));
  vi.stubGlobal('fetch', async () => posalji());
  render(<CompareInsight open isPro scoresLoaded userScores={null} studiji={[{ id: 'a' }, { id: 'b' }]} />);
  expect(await screen.findByText(AI_LIMIT_MESSAGE)).toBeTruthy();
  expect(m.ai).not.toHaveBeenCalled();
});
