import { existsSync } from 'node:fs';

import { beforeAll, describe, expect, it } from 'vitest';

import { buildSystemPrompt } from './prompt';
import { getCorpus } from '@/lib/corpus/site';
import { siteJsonPath, type Corpus } from '@/lib/corpus/source';

// The prompt is built from the Corpus fetched out of the private `career`
// checkout; CI has no such checkout, so these run only where it was fetched.
const hasCorpus = existsSync(siteJsonPath());

/**
 * The system prompt is the only thing standing between a language model and
 * ADR-0003. These tests check the two properties that matter — that every Metric
 * reaches the model as the Corpus's exact string, and that non-Featured records
 * are absent rather than merely discouraged.
 *
 * What they cannot check is whether the model obeys. That is what the acceptance
 * criteria in the ticket are for, run against the real API.
 */
describe.skipIf(!hasCorpus)('the agent system prompt', () => {
  // Built in beforeAll, not at collection, so a skipped suite never reads the Corpus.
  let prompt: string;
  let corpus: Corpus;
  beforeAll(() => {
    prompt = buildSystemPrompt();
    corpus = getCorpus();
  });

  it('quotes every Featured Metric verbatim', () => {
    const withMetrics = corpus.featured.filter((record) => record.metric);

    expect(withMetrics.length).toBeGreaterThan(0);
    for (const record of withMetrics) {
      // Byte for byte. A metric that has been reformatted on the way in cannot
      // be quoted correctly on the way out.
      expect(prompt).toContain(record.metric!);
    }
  });

  it('carries no Accomplishment that is not Featured', () => {
    const featuredIds = new Set(corpus.featured.map((record) => record.id));
    const others = [...corpus.accomplishments, ...corpus.drafts].filter(
      (record) => !featuredIds.has(record.id),
    );

    expect(others.length).toBeGreaterThan(0);
    for (const record of others) {
      if (record.metric) {
        expect(
          prompt.includes(record.metric),
          `metric of non-featured ${record.id} is in the prompt`,
        ).toBe(false);
      }
      // The statement is the record's substance; its first sentence is enough to
      // catch a leak without matching on incidental shared words.
      const opening = record.statement.slice(0, 60);
      expect(
        prompt.includes(opening),
        `statement of non-featured ${record.id} is in the prompt`,
      ).toBe(false);
    }
  });

  it('states the recorded availability, and that other terms mean getting in touch', () => {
    const availability = corpus.identity?.availability;
    if (!availability) return;

    expect(prompt).toContain(availability.hours);
    expect(prompt).toContain(availability.workMode);
    for (const engagement of availability.engagement) {
      expect(prompt).toContain(engagement);
    }
    expect(prompt).toContain('do not say no for him');
  });

  it('instructs the model to refuse rather than fill gaps', () => {
    expect(prompt).toContain("I don't have that recorded");
  });

  it('is stable across calls, so it can be cached', () => {
    // A timestamp or request id slipped into the prompt would invalidate the
    // cache prefix on every request and quietly multiply the bill.
    expect(buildSystemPrompt()).toBe(prompt);
  });
});

describe.skipIf(!hasCorpus)('the agent system prompt in Portuguese (ADR-0015)', () => {
  let prompt: string;
  let corpus: Corpus;
  beforeAll(() => {
    prompt = buildSystemPrompt('pt');
    corpus = getCorpus('pt');
  });

  it('quotes every Featured Metric as its reviewed Portuguese string', () => {
    const withMetrics = corpus.featured.filter((record) => record.metric);
    expect(withMetrics.length).toBeGreaterThan(0);
    for (const record of withMetrics) expect(prompt).toContain(record.metric!);
  });

  it('asks for Portuguese and says the not-recorded sentence in Portuguese', () => {
    expect(prompt).toContain('Answer in Brazilian');
    expect(prompt).toContain('Não tenho isso registrado.');
    expect(prompt).not.toContain("I don't have that recorded.");
  });

  it('offers the WhatsApp and the Portuguese booking page', () => {
    expect(prompt).toContain('https://wa.me/');
    expect(prompt).toContain('/agendar');
  });

  it('leaves the English prompt without a language section', () => {
    expect(buildSystemPrompt('en')).not.toContain('## Language');
  });
});

