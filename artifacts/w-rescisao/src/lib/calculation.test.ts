import assert from 'node:assert/strict';
import test from 'node:test';
import { compareScenarios, type SimulationData } from './calculation';

const referenceData: SimulationData = {
  reason: 'sem-justa',
  notice: 'indenizado',
  admission: '2023-01-10',
  termination: '2024-06-15',
  salary: 3000,
  variablePay: 500,
  vacationDays: 30,
  dependents: 1,
  fgtsBalance: 10000,
  includeFgts: false,
  thirteenthPaid: false,
};

const expectedWithoutFgts = {
  pedido: { grossTotal: 9819.395833333334, netTotal: 8910.545833333334, noticePay: 0, proportionalVacation: 1944.3958333333335, thirteenth: 1458.3333333333335, fgtsFine: 0 },
  'sem-justa': { grossTotal: 13319.395833333336, netTotal: 12410.545833333335, noticePay: 3500, proportionalVacation: 1944.3958333333335, thirteenth: 1458.3333333333335, fgtsFine: 0 },
  acordo: { grossTotal: 13319.395833333336, netTotal: 12410.545833333335, noticePay: 3500, proportionalVacation: 1944.3958333333335, thirteenth: 1458.3333333333335, fgtsFine: 0 },
  justa: { grossTotal: 6416.666666666667, netTotal: 5507.816666666667, noticePay: 0, proportionalVacation: 0, thirteenth: 0, fgtsFine: 0 },
} as const;

test('confere os quatro cenários sem multa do FGTS', () => {
  const results = compareScenarios(referenceData);

  assert.deepEqual(results.map(({ reason }) => reason), ['pedido', 'sem-justa', 'acordo', 'justa']);
  for (const { reason, result } of results) {
    const expected = expectedWithoutFgts[reason];
    for (const key of ['grossTotal', 'netTotal', 'noticePay', 'proportionalVacation', 'thirteenth', 'fgtsFine'] as const) {
      assert.ok(Math.abs(result[key] - expected[key]) < 0.000001, `${reason}.${key} divergiu`);
    }
    assert.equal(result.monthsWorked, 17);
    assert.equal(result.accruedVacation, 4666.666666666667);
  }
});

test('aplica a multa correta somente quando o FGTS está incluído', () => {
  const results = compareScenarios({ ...referenceData, includeFgts: true });
  const fines = Object.fromEntries(results.map(({ reason, result }) => [reason, result.fgtsFine]));

  assert.deepEqual(fines, { pedido: 0, 'sem-justa': 4000, acordo: 2000, justa: 0 });
  assert.equal(results.find(({ reason }) => reason === 'sem-justa')?.result.totalWithFgts, 17319.395833333336);
  assert.equal(results.find(({ reason }) => reason === 'acordo')?.result.totalWithFgts, 15319.395833333336);
});

test('preserva os dados originais e identifica o motivo escolhido', () => {
  const original = { ...referenceData, reason: 'acordo' as const };
  const snapshot = { ...original };
  const results = compareScenarios(original);

  assert.deepEqual(original, snapshot);
  assert.equal(results.find(({ reason }) => reason === original.reason)?.title, 'Acordo entre as partes');
  assert.equal(results.find(({ reason }) => reason === original.reason)?.reason, original.reason);
  for (const scenario of results) {
    assert.equal(scenario.result.monthsWorked, 17);
    assert.equal(scenario.result.salaryBalance, 1750);
  }
});