import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route as RouterRoute, Routes } from 'react-router-dom';
import { Route } from './rapport.$token';

const query = vi.hoisted(() => ({ current: { isLoading: false, isError: false, data: null as unknown } }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => query.current, useQueryClient: vi.fn() }));
vi.mock('@/modules/sight/lib/report.functions', () => ({ getSharedReport: vi.fn() }));
afterEach(cleanup);
const Page = Route.options.component!;
function fixture(complete = false, classification = 'RECOMMENDED') {
  return {
    found: true,
    evidence_version: 2,
    report: { title: 'Fixture report' },
    brand: { name: 'Fixture', domain: 'example.invalid' },
    run: { mode: 'demo', model_label: 'Fixture', search_mode: 'offline', started_at: '2026-12-14T12:00:00Z', metrics: { visibility_rate: 1, recommendation_rate: 1, citation_rate: 0 } },
    evidence: { complete, valid_results: 1, excluded_results: complete ? 0 : 1, total_prompts: complete ? 1 : 2 },
    results: [{ id: 'fixture', prompt_text: 'Valid question', classification, competitor_mentions: [] }],
    actions: [], citations: [],
  };
}
function view(complete = false, classification = 'RECOMMENDED') {
  query.current = { isLoading: false, isError: false, data: fixture(complete, classification) };
  return render(<MemoryRouter initialEntries={['/rapport/fixture-token']}><Routes><RouterRoute path='/rapport/:token' element={<Page />} /></Routes></MemoryRouter>);
}

describe('Shared Sight report evidence presentation', () => {
  it('rejects a legacy found report when the frontend ships before the API', () => {
    const legacy: Record<string, unknown> = fixture(true, 'ABSENT');
    delete legacy.evidence_version;
    delete legacy.evidence;
    query.current = { isLoading: false, isError: false, data: legacy };
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getByText('Rapporten är inte tillgänglig')).toBeInTheDocument();
    expect(screen.queryByText('Fixture report')).not.toBeInTheDocument();
    expect(screen.queryByText('Giltiga svar')).not.toBeInTheDocument();
    expect(screen.queryByText('Svagaste köpfrågor')).not.toBeInTheDocument();
  });
  it.each([
    ['older version', { ...fixture(), evidence_version: 1 }],
    ['missing proof', { ...fixture(), evidence: undefined }],
    ['null proof', { ...fixture(), evidence: null }],
    ['incomplete proof', { ...fixture(), evidence: { complete: true } }],
    ['false completeness', { ...fixture(), evidence: { ...fixture().evidence, complete: true } }],
    ['wrong result count', { ...fixture(), evidence: { complete: true, valid_results: 2, excluded_results: 0, total_prompts: 2 } }],
  ])('rejects %s without rendering any measured result', (_name, data) => {
    query.current = { isLoading: false, isError: false, data };
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getByText('Rapporten är inte tillgänglig')).toBeInTheDocument();
    expect(screen.queryByText('Giltiga svar')).not.toBeInTheDocument();
    expect(screen.queryByText('Valid question')).not.toBeInTheDocument();
  });
  it('shows partial coverage without claiming failed answers were measured', () => {
    view();
    expect(screen.getByText(/Delvis underlag: rapporten omfattar 1 av 2 planerade svar/)).toBeInTheDocument();
    expect(screen.getByText(/Misslyckade, tomma eller saknade svar räknas inte som frånvaro/)).toBeInTheDocument();
    expect(screen.getByText('Giltiga svar')).toBeInTheDocument();
    expect(screen.queryByText('Varumärket nämndes i samtliga prompter.')).not.toBeInTheDocument();
    expect(screen.getByText('Varumärket nämndes i samtliga giltiga svar som rapporten omfattar.')).toBeInTheDocument();
  });
  it('keeps the existing demo disclosure on a complete valid report', () => {
    view(true);
    expect(screen.getByText('DEMO-rapport.')).toBeInTheDocument();
    expect(screen.queryByText(/Delvis underlag/)).not.toBeInTheDocument();
    expect(screen.getByText('Valid question')).toBeInTheDocument();
  });
  it('does not extend missing recommendations to unmeasured prompts or deny hidden actions', () => {
    view(false, 'ABSENT');
    expect(screen.getByText('Varumärket rekommenderades eller citerades inte i något av de giltiga svar som rapporten omfattar.')).toBeInTheDocument();
    expect(screen.queryByText('Varumärket rekommenderades eller citerades inte i någon prompt i denna körning.')).not.toBeInTheDocument();
    expect(screen.getByText('Tidigare åtgärdsförslag visas inte eftersom analysunderlaget är ofullständigt.')).toBeInTheDocument();
    expect(screen.queryByText('Inga åtgärder registrerade ännu.')).not.toBeInTheDocument();
  });
  it('does not make any measured claim for a rejected report', () => {
    query.current = { isLoading: false, isError: false, data: { found: false } };
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getByText('Rapporten är inte tillgänglig')).toBeInTheDocument();
    expect(screen.queryByText('Giltiga svar')).not.toBeInTheDocument();
    expect(screen.queryByText(/Varumärket nämndes i samtliga/)).not.toBeInTheDocument();
  });
});
