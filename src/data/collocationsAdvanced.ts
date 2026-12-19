import type { CollocationUnit } from '../types/learning';
import { ADVANCED_UNITS_PART_1 } from './collocationsAdvancedPart1';
import { ADVANCED_UNITS_PART_2 } from './collocationsAdvancedPart2';
import { ADVANCED_UNITS_PART_3 } from './collocationsAdvancedPart3';
import { ADVANCED_UNITS_PART_4 } from './collocationsAdvancedPart4';

/**
 * Complete 60-Unit Cambridge "English Collocations in Use — Advanced" (Second Edition)
 * by Felicity O'Dell & Michael McCarthy — Units 1 through 60 with ZERO missing units.
 */
export const ADVANCED_COLLOCATION_UNITS: CollocationUnit[] = [
  ...ADVANCED_UNITS_PART_1,
  ...ADVANCED_UNITS_PART_2,
  ...ADVANCED_UNITS_PART_3,
  ...ADVANCED_UNITS_PART_4,
];
