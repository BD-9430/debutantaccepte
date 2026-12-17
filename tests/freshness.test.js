import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifyOfferCheck, isOfferOlderThanOneMonth, planFreshness } from '../freshness.js';

const now = Date.parse('2026-10-08T12:00:00.000Z');
const daysAgo = (days) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString();

describe('offer freshness', () => {
  it('treats an offer as old only after 30 days', () => {
    assert.equal(isOfferOlderThanOneMonth(daysAgo(31), now), true);
    assert.equal(isOfferOlderThanOneMonth(daysAgo(30), now), false);
    assert.equal(isOfferOlderThanOneMonth(daysAgo(2), now), false);
    assert.equal(isOfferOlderThanOneMonth('', now), false);
  });

  it('deletes old offers when France Travail cannot be checked', () => {
    const plan = planFreshness([
      { id: 'old', dateCreation: daysAgo(40) },
      { id: 'recent', dateCreation: daysAgo(3) }
    ], { now, canVerify: false });
    assert.deepEqual(plan.deleteIds, ['old']);
    assert.deepEqual(plan.keepIds, []);
  });

  it('keeps an old offer that still exists and drops one that is gone', () => {
    const checks = new Map([
      ['alive', 'exists'],
      ['dead', 'gone'],
      ['unclear', 'unknown']
    ]);
    const plan = planFreshness([
      { id: 'alive', dateCreation: daysAgo(45) },
      { id: 'dead', dateCreation: daysAgo(45) },
      { id: 'unclear', dateCreation: daysAgo(45) },
      { id: 'recent', dateCreation: daysAgo(1) }
    ], { now, canVerify: true, checks });
    assert.deepEqual(plan.keepIds, ['alive']);
    assert.deepEqual(plan.deleteIds, ['dead']);
  });

  it('reads France Travail status codes', () => {
    assert.equal(classifyOfferCheck(200), 'exists');
    assert.equal(classifyOfferCheck(404), 'gone');
    assert.equal(classifyOfferCheck(410), 'gone');
    assert.equal(classifyOfferCheck(500), 'unknown');
  });
});