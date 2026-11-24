export const CRECI_SC_CONSULTATION = 'https://www.crecisc.conselho.net.br/form_pesquisa_cadastro_geral_site.php';
const normalizeName = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();
type Identity = { id: string; account_type: string; full_name: string; company_name: string | null; creci: string | null; document: string | null };
type Evidence = { profile_id: string; account_type: string; official_name: string; creci: string; document: string };
export function creciReviewMatches(profile: Identity, evidence: Evidence) {
  const name = profile.account_type === 'agency' ? profile.company_name ?? '' : profile.full_name;
  return evidence.profile_id === profile.id && evidence.account_type === profile.account_type && evidence.creci === profile.creci && evidence.document === profile.document && normalizeName(evidence.official_name) === normalizeName(name);
}