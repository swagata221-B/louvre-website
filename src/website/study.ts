import { QUIZ } from '../heritage/learning';
export const STUDY_KEY = 'lg-learning-study-v1';
export const QUESTIONS = QUIZ;
export type Answers = Record<string, number>;
export type Study = { id:string; started:string; pre:Answers|null; post:Answers|null; completed:string|null; baselineSessions:number; baselineDecisions:number; missionObserved:boolean; preCompletedAt?:string };
export function validAnswers(a:Answers) { return QUESTIONS.every(q => Number.isInteger(a[q.id]) && a[q.id]>=0 && a[q.id]<q.options.length); }
export function score(a:Answers) { return QUESTIONS.reduce((n,q)=>n+Number(a[q.id]===q.answer),0); }
export function newStudy(sessions:number,decisions:number):Study { return {id:crypto.randomUUID(),started:new Date().toISOString(),pre:null,post:null,completed:null,baselineSessions:sessions,baselineDecisions:decisions,missionObserved:false}; }
export function loadStudy():Study|null { try { const s=JSON.parse(localStorage.getItem(STUDY_KEY)||'null'); return s && typeof s.id==='string' && (s.pre===null||validAnswers(s.pre)) && (s.post===null||validAnswers(s.post)) ? s:null; } catch{return null;} }
export const STUDY_CHANGE='lg-study-change';
export function practiceLocked(s:Study|null){return !!s && !s.post;}
export function saveStudy(s:Study|null) {try {if(s)localStorage.setItem(STUDY_KEY,JSON.stringify(s));else localStorage.removeItem(STUDY_KEY);if(typeof window!=='undefined')window.dispatchEvent(new Event(STUDY_CHANGE));return true;}catch{return false;}}
export function summary(s:Study) {if(!s.pre||!s.post)return null;const pre=score(s.pre),post=score(s.post);return {participant_code:s.id,question_count:QUESTIONS.length,pre_correct:pre,post_correct:post,gain_points:post-pre,gain_percentage_points:Math.round((post-pre)/QUESTIONS.length*10000)/100,mission_observed:s.missionObserved,started:s.started,completed:s.completed};}
export function studyCSV(s:Study) {const row=summary(s);if(!row)return '';return Object.keys(row).join(',')+'\n'+Object.values(row).map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')+'\n';}

/** A finished conservation mission after the pre-test: the Cana incident ended (a correct response resolves it,
 *  no response lets it escalate). A wrong call on its own does not finish the mission, so it does not unlock the post-test. */
export function missionCompletedSince(decisions:{artwork:string;choice:string;correct:boolean;at:string}[], since:string) {
  return decisions.some(d => d.artwork === 'cana' && (d.correct || d.choice === 'none') && d.at > since);
}
