import { ONPREM_37SIGNALS, ONPREM_DHH_FEB_2023 } from './model/onprem';
import { DEFAULT_SCENARIO, type Scenario } from './model/tco';
import { S3_PRIVATE_DISCOUNT_2022 } from './model/workload';

export interface Preset {
  id: string;
  name: string;
  blurb: string;
  scenario: Scenario;
}

export const PRESETS: Preset[] = [
  {
    id: 'as-it-happened',
    name: '37signals, as it happened',
    blurb:
      'AWS on 1-year commitments with their negotiated S3 discount, versus the Dell + Pure Storage hardware they bought, in racks they rent at Deft. No extra staff.',
    scenario: DEFAULT_SCENARIO,
  },
  {
    id: 'dhh-feb-2023',
    name: "DHH's Feb 2023 math",
    blurb:
      'The compute exit only (S3 stays): $600k of servers over 5 years plus $720k/year of colo, against the non-S3 cloud bill.',
    scenario: {
      ...DEFAULT_SCENARIO,
      scope: 'computeOnly',
      onPrem: ONPREM_DHH_FEB_2023,
    },
  },
  {
    id: 'greenfield',
    name: 'A company starting from zero',
    blurb:
      'List-price cloud (no private deal), and an owner who must hire two operations engineers and rents colo racks for the first time.',
    scenario: {
      ...DEFAULT_SCENARIO,
      cloud: { storageDiscount: 0 },
      onPrem: { ...ONPREM_37SIGNALS, extraOpsEngineers: 2, migrationEgressCost: 300_000 },
    },
  },
  {
    id: 'cloud-best-case',
    name: 'Cloud at its best',
    blurb:
      '3-year commitments and the full negotiated storage discount, versus owned hardware with 3 extra engineers and a 3-year refresh cycle.',
    scenario: {
      ...DEFAULT_SCENARIO,
      plan: 'commit3y',
      cloud: { storageDiscount: S3_PRIVATE_DISCOUNT_2022 },
      onPrem: { ...ONPREM_37SIGNALS, extraOpsEngineers: 3, hardwareLifeYears: 3 },
    },
  },
];
