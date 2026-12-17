import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractSalaryAmount,
  extractWeeklyHours,
  hoursToHhmm,
  estimateNetFromBrut,
  matchesSalaryFloor,
  matchesWeeklySchedule,
  mismatchSelectionLabel,
  offerMatchesContracts,
  parseCsvParam
} from '../filters.js';

describe('filters helpers', () => {
  it('parseCsvParam splits and trims values', () => {
    assert.deepEqual(parseCsvParam('CDI, CDD ,MIS'), ['CDI', 'CDD', 'MIS']);
    assert.deepEqual(parseCsvParam(''), []);
  });

  it('extractSalaryAmount reads euro amounts', () => {
    assert.equal(extractSalaryAmount('1 600 € net mensuel'), 1600);
    assert.equal(extractSalaryAmount('Commission selon quantité'), null);
  });

  it('extractWeeklyHours reads hour counts', () => {
    assert.equal(extractWeeklyHours('Temps plein (35h)'), 35);
    assert.equal(extractWeeklyHours('Temps partiel (1h/jour)'), 1);
  });

  it('hoursToHhmm formats FT duration params', () => {
    assert.equal(hoursToHhmm(8), '0800');
    assert.equal(hoursToHhmm(24.5), '2430');
  });

  it('names one selected filter and a group when several miss', () => {
    assert.equal(mismatchSelectionLabel(['Intérim'], 'Type de contrat souhaité'), 'Intérim');
    assert.equal(
      mismatchSelectionLabel(['Intérim', 'CDD'], 'Type de contrat souhaité'),
      'Type de contrat souhaité'
    );
    assert.equal(
      mismatchSelectionLabel(['Temps plein', 'Temps partiel'], 'Temps de travail souhaité'),
      'Temps de travail souhaité'
    );
  });

  it('matches any selected contract, not every contract', () => {
    const cdi = { typeContrat: 'CDI', typeContratLibelle: 'CDI', salaire: { libelle: '1 500 € net mensuel' } };
    const cdd = { typeContrat: 'CDD', typeContratLibelle: 'CDD', salaire: { libelle: '1 700 € net mensuel' } };
    assert.equal(offerMatchesContracts(cdi, ['MIS', 'CDD']), false);
    assert.equal(offerMatchesContracts(cdd, ['MIS', 'CDD']), true);
    assert.equal(matchesSalaryFloor(cdi, 1600), false);
    assert.equal(matchesSalaryFloor(cdd, 1600), true);
    assert.equal(matchesSalaryFloor(cdi, null), true);
    assert.equal(matchesSalaryFloor(cdd, 1600, 'M'), true);
    assert.equal(matchesSalaryFloor(cdd, 1600, 'A'), false);
  });

  it('matches any selected weekly schedule', () => {
    const partiel = { dureeTravailLibelle: 'Temps partiel (1h/jour)' };
    const plein = { dureeTravailLibelle: 'Temps plein (35h)' };
    const blank = { dureeTravailLibelle: '' };
    assert.equal(matchesWeeklySchedule(partiel, ['1']), false);
    assert.equal(matchesWeeklySchedule(partiel, ['1', '2']), true);
    assert.equal(matchesWeeklySchedule(partiel, ['any']), true);
    assert.equal(matchesWeeklySchedule(plein, ['any']), true);
    assert.equal(matchesWeeklySchedule(blank, ['any']), true);
    assert.equal(matchesWeeklySchedule(partiel, ['1', 'any']), true);
  });

  it('estimates net pay from brut', () => {
    assert.equal(estimateNetFromBrut(1600), 1248);
    assert.equal(estimateNetFromBrut(null), null);
  });

  it('offerMatchesContracts matches CCE and labels', () => {
    assert.equal(
      offerMatchesContracts({ typeContrat: 'CCE', typeContratLibelle: 'Profession commerciale' }, ['CCE']),
      true
    );
    assert.equal(
      offerMatchesContracts({ typeContrat: 'CDI', typeContratLibelle: 'CDI' }, ['CDD']),
      false
    );
  });
});

