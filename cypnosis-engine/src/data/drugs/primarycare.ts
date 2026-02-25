import type { DrugCard } from '../schema';

export const PRIMARY_CARE_DRUGS: Record<string, DrugCard> = {
  atorvastatin: {
    id: 'atorvastatin',
    displayName: 'Atorvastatin',
    aliases: [],
    drugClass: 'Primary Care Medication',
    fm: { CYP3A4: 0.7, 'P-glycoprotein': 0.2 },
    fmRenal: 0.02,
    fmOther: 0.08,
    fmConfidence: 'estimated',
    pathwayModifiers: [{ pathway: 'CYP3A4', role: 'inhibitor', strength: 'weak' }],
    pgpSubstrate: 'none',
    qt: { baselineRisk: 'conditional', concentrationDependent: false },
    serotonin: { sertInhibitionWeight: 0, maoiLeverage: false, receptor5HT2AWeight: 0, receptorAgonistDirect: false, synapticReleaseWeight: 0 },
    anticholinergic: { muscarinicBurden: 0, peripheralEffect: false, centralEffect: false },
    sedationWeight: 2,
    pgx: {},
    version: '2.1',
  },
};
