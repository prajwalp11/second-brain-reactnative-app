  import { DOMAIN_TYPES, SKILL_LEVELS } from '@/constants/domains';

  export type DomainType = (typeof DOMAIN_TYPES)[number]['type'];
  export type SkillLevel = (typeof SKILL_LEVELS)[number]['value'];

  export interface CreateDomainRequest {
    domainType: DomainType;
    customName?: string;
    context?: string;
    skillLevel: SkillLevel;
    linkedResourceUrl?: string;
    /** User-chosen training days, comma-separated 3-letter names (e.g. "Mon,Wed,Fri"). */
    weeklySchedule?: string;
  }

  export interface DomainResponse {
    id: string;
    domainType: DomainType;
    customName: string | null;
    skillLevel: SkillLevel;
    status: string;
    planDescription: string | null;
    context: string | null;
    weeklySchedule: string | null;
    currentStreak: number;
    longestStreak: number;
    lastLogDate: string | null;
    /** Present on servers with background builds; used to keep areas in creation order. */
    createdAt?: string | null;
  }

  /** Server states while an area's plan is generated in the background. */
  export const BUILDING = 'BUILDING';
  export const BUILD_FAILED = 'BUILD_FAILED';
  /** False while the plan is still being made or making it failed. */
  export const isBuilt = (d: { status: string }) => d.status !== BUILDING && d.status !== BUILD_FAILED;