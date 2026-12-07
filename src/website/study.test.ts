import {describe,it,expect} from 'vitest';import {QUESTIONS,validAnswers,score,summary,studyCSV,type Study} from './study';
describe('learning study',()=>{const correct=Object.fromEntries(QUESTIONS.map(q=>[q.id,q.answer]));const wrong=Object.fromEntries(QUESTIONS.map(q=>[q.id,(q.answer+1)%q.options.length]));const s:Study={id:'test-only',started:'2026-01-01',pre:wrong,post:correct,completed:'2026-01-01',baselineSessions:0,baselineDecisions:0,missionObserved:true};it('requires every answer and validates options',()=>{expect(validAnswers({})).toBe(false);expect(validAnswers(correct)).toBe(true);expect(validAnswers({...correct,[QUESTIONS[0].id]:99})).toBe(false)});it('computes paired percentage-point change, not relative growth',()=>{expect(score(correct)).toBe(6);expect(summary(s)?.gain_percentage_points).toBe(100);expect(summary({...s,post:null})).toBe(null);expect(studyCSV(s)).toContain('participant_code')});});
import { missionCompletedSince } from './study';
describe('post-test gate', () => {
  const since = '2026-12-07T10:00:00.000Z';
  const d = (choice: string, correct: boolean, at: string, artwork = 'cana') => ({ artwork, choice, correct, at });
  it('stays locked after a wrong call that did not finish the mission', () => {
    expect(missionCompletedSince([d('cover', false, '2026-12-07T10:05:00.000Z')], since)).toBe(false);
  });
  it('ignores decisions made before the pre-test', () => {
    expect(missionCompletedSince([d('climate', true, '2026-12-07T09:00:00.000Z')], since)).toBe(false);
  });
  it('unlocks once the incident is resolved or has escalated after the pre-test', () => {
    expect(missionCompletedSince([d('cover', false, '2026-12-07T10:05:00.000Z'), d('climate', true, '2026-12-07T10:06:00.000Z')], since)).toBe(true);
    expect(missionCompletedSince([d('none', false, '2026-12-07T10:07:00.000Z')], since)).toBe(true);
  });
});

import {practiceLocked} from './study';
it('hides practice answers from enrolment until the post-test is completed',()=>{const s:Study={id:'test',started:'2026-01-01',pre:null,post:null,completed:null,baselineSessions:0,baselineDecisions:0,missionObserved:false};expect(practiceLocked(null)).toBe(false);expect(practiceLocked(s)).toBe(true);expect(practiceLocked({...s,pre:{}})).toBe(true);expect(practiceLocked({...s,post:{}})).toBe(false)});
