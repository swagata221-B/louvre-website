// Fictional detective case, independent of actual Louvre security procedures.
/** What staff and cameras can tell apart. The accomplice has both traits; each look-alike shares only one. */
export type Look={hat:'yellow'|'dark';tube:boolean};
export type Suspect={id:string;room:string;real:boolean;look?:Look};
export const ACCOMPLICE_DESCRIPTION='a yellow hat and a long drawing tube';
/** Looks for one sighting: the real accomplice plus one look-alike per trait, so a single clue never settles it. */
export function sightingLooks(realIndex:number):Look[]{const decoys:Look[]=[{hat:'yellow',tube:false},{hat:'dark',tube:true}];return [0,1,2].map(i=>i===realIndex?{hat:'yellow',tube:true}:decoys.shift()!);}
const pick=(id:string,options:string[])=>options[[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%options.length];
export type CaseNote={id:string;kind:'witness'|'camera'|'interview'|'recovery';text:string};
export type RecoveryState='inactive'|'investigating'|'recovered';
export function appendNote(notes:CaseNote[],note:CaseNote){return notes.some(n=>n.id===note.id)?notes:[...notes,note];}
export function suspectStatement(s:Suspect){if(s.look)return s.look.hat==='yellow'?pick(s.id,['Staff saw a yellow hat moving quickly between the cases.','A guard remembers a yellow hat near the door. Nothing about bags.','“Yellow hat, green coat. Didn’t look at the paintings once.”']):pick(s.id,['Staff remember a dark hat pulled low over the eyes.','A dark hat, according to the room attendant. Green coat, in no hurry.','“Grey or black hat, I think. Definitely not yellow.”']);return s.real?'A visitor remembers a green coat and a yellow hat. They seemed in a hurry.':'A visitor remembers a green coat and a dark hat. They stopped to read a label.';}
export function cameraStatement(s:Suspect){if(s.look)return s.look.tube?pick(s.id,['Camera: a long cardboard tube under one arm.','Feed shows a drawing tube slung over the shoulder.']):pick(s.id,['Camera: hands empty. No bag, no tube.','Feed shows nothing carried, just a phone.']);return s.real?'Green coat, yellow hat. Matches the witness description.':'Green coat, dark hat. Does not match the witness description.';}
export function canRecover(target:string,room:string|undefined,notes:CaseNote[],choice:string){return room===target&&notes.some(n=>n.id==='recovery-label')&&notes.some(n=>n.id==='recovery-witness')&&choice==='storage';}
export const RECOVERY_OPTIONS=[{id:'exit',label:'Search the public exit'},{id:'storage',label:'Ask staff to check the labelled holding area'},{id:'display',label:'Search the empty display again'}] as const;
