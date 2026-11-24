import { describe, expect, it } from 'vitest';
import { creciReviewMatches } from '@/lib/creci-review';
const profile = { id: 'broker', account_type: 'broker', full_name: 'Maria Costa', company_name: null, creci: '12345-F', document: '52998224725' };
const evidence = { profile_id: 'broker', account_type: 'broker', official_name: ' MARIA   COSTA ', creci: '12345-F', document: '52998224725' };
describe('conferência oficial do CRECI', () => {
  it('exige vínculo com o nome completo registrado', () => {
    expect(creciReviewMatches(profile, evidence)).toBe(true);
    expect(creciReviewMatches(profile, { ...evidence, official_name: 'Maria Silva' })).toBe(false);
  });
  it('imobiliária exige correspondência da razão social', () => {
    const agency = { ...profile, account_type: 'agency', company_name: 'Praia Imóveis Ltda', creci: '12345-J' };
    expect(creciReviewMatches(agency, { ...evidence, account_type: 'agency', creci: '12345-J', official_name: 'Praia Imóveis Ltda' })).toBe(true);
    expect(creciReviewMatches(agency, { ...evidence, account_type: 'agency', creci: '12345-J' })).toBe(false);
  });
  it('alterar documento, CRECI ou perfil invalida a conferência anterior', () => {
    for (const changed of [{ document: '11144477735' }, { creci: '54321-F' }, { id: 'other' }, { account_type: 'agency' }]) expect(creciReviewMatches({ ...profile, ...changed }, evidence)).toBe(false);
  });
});