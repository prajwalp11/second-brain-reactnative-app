import { DOMAIN_TYPES } from '@/constants/domains';

/** Display name for an area: its custom name, else the preset label, else the raw type. */
export function domainLabel(domain: { domainType: string; customName?: string | null }): string {
  return domain.customName?.trim() || DOMAIN_TYPES.find((d) => d.type === domain.domainType)?.label || domain.domainType;
}
