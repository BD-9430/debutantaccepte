import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countOffers, getContractOptions, getOffersUpdatedAt, searchOffers } from '../db.js';

describe('searchOffers SQLite', () => {
  it('exposes cached offers', () => {
    assert.ok(countOffers() >= 1);
  });

  it('exposes the France Travail content update date', () => {
    const updatedAt = getOffersUpdatedAt();
    assert.equal(typeof updatedAt, 'string');
    assert.ok(Number.isFinite(Date.parse(updatedAt)));
  });

  it('returns results without filters', () => {
    const result = searchOffers({});
    assert.equal(result.source, 'sqlite');
    assert.ok(result.total >= 1);
    assert.ok(Array.isArray(result.resultats));
    assert.ok(result.resultats[0].urlPostuler);
  });

  it('filters by keywords', () => {
    const result = searchOffers({ motsCles: 'livreur' });
    assert.ok(result.resultats.every((offer) =>
      `${offer.intitule} ${offer.description}`.toLowerCase().includes('livreur')
    ));
  });

  it('drops offers outside the selected contract types', () => {
    const result = searchOffers({ typeContrat: 'MIS,CDD', salaireMin: '1600' });
    assert.equal(result.total, 0);
  });

  it('keeps an offer when one selected contract type matches', () => {
    const result = searchOffers({ typeContrat: 'MIS,CCE' });
    assert.ok(result.total >= 1);
    assert.ok(result.resultats.some((offer) => offer.typeContrat === 'CCE'));
  });

  it('keeps offers when every contract type is selected', () => {
    const unfiltered = searchOffers({});
    const allCodes = getContractOptions().map((opt) => opt.value).join(',');
    const result = searchOffers({ typeContrat: allCodes });
    assert.equal(result.total, unfiltered.total);
  });

  it('requires the salary floor in addition to the contract', () => {
    const matchingContract = searchOffers({ typeContrat: 'CCE' });
    const withSalary = searchOffers({ typeContrat: 'CCE', salaireMin: '1600' });
    assert.ok(matchingContract.total >= 1);
    assert.equal(withSalary.total, 0);
  });

  it('keeps a part-time offer when part-time is one of the schedules', () => {
    const plein = searchOffers({ dureeHebdo: '1' });
    const either = searchOffers({ dureeHebdo: '1,2' });
    assert.equal(plein.total, 0);
    assert.ok(either.total >= 1);
  });

  it('keeps every schedule when Indifférent is selected', () => {
    const unfiltered = searchOffers({});
    const indifferent = searchOffers({ dureeHebdo: 'any' });
    const withPlein = searchOffers({ dureeHebdo: '1,any' });
    assert.equal(indifferent.total, unfiltered.total);
    assert.equal(withPlein.total, unfiltered.total);
  });

  it('does not filter salary when no amount is set', () => {
    const unfiltered = searchOffers({});
    const emptySalary = searchOffers({ salaireMin: '' });
    assert.equal(emptySalary.total, unfiltered.total);
  });

  it('keeps only débutant accepté offers', () => {
    const result = searchOffers({});
    assert.ok(result.resultats.every((offer) => {
      const code = offer.experienceExigence || offer.experienceExige || 'D';
      return String(code).toUpperCase() === 'D';
    }));
  });
});
