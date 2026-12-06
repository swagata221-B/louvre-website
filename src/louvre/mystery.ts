// Fictional detective case, independent of actual Louvre security procedures.
export type Suspect={id:string;room:string;real:boolean};
export type CaseNote={id:string;kind:'witness'|'camera'|'interview'|'recovery';text:string};
export type RecoveryState='inactive'|'investigating'|'recovered';
export function appendNote(notes:CaseNote[],note:CaseNote){return notes.some(n=>n.id===note.id)?notes:[...notes,note];}
export function suspectStatement(s:Suspect){return s.real?'A visitor remembers a green coat and a yellow hat. They seemed in a hurry.':'A visitor remembers a green coat and a dark hat. They stopped to read a label.';}
export function cameraStatement(s:Suspect){return s.real?'Green coat, yellow hat. Matches the witness description.':'Green coat, dark hat. Does not match the witness description.';}
export function canRecover(target:string,room:string|undefined,notes:CaseNote[],choice:string){return room===target&&notes.some(n=>n.id==='recovery-label')&&notes.some(n=>n.id==='recovery-witness')&&choice==='storage';}
export const RECOVERY_OPTIONS=[{id:'exit',label:'Search the public exit'},{id:'storage',label:'Ask staff to check the labelled holding area'},{id:'display',label:'Search the empty display again'}] as const;
