// Fictional readings for the first conservation mission; not real Louvre sensor data.
export const CLIMATE_EVIDENCE = [
 {id:'sensor',label:'Check sensor history',finding:'Relative humidity: 48% → 64% in 12 minutes. The backup sensor agrees.'},
 {id:'doors',label:'Check the doorway',finding:'The doors are held open. Damp air is entering from the busy passage.'},
 {id:'staff',label:'Ask gallery staff',finding:'The room is crowded. Staff can limit entry while facilities adjust the ventilation.'}
] as const;
export type EvidenceId=typeof CLIMATE_EVIDENCE[number]['id'];
export function evidenceComplete(found:readonly EvidenceId[]){return CLIMATE_EVIDENCE.every(e=>found.includes(e.id));}
export function addEvidence(found:readonly EvidenceId[],id:EvidenceId):EvidenceId[]{return found.includes(id)?[...found]:[...found,id];}
