import { HIGHLIGHTS, type Level } from './data';
import { ROOMS, ROOM_BY_ID } from './layout';

// Museum-wide security shift: pure logic, independent of rendering.
// All incidents are fictional training scenarios.

export type Response = 'escort' | 'warn' | 'cordon' | 'medic' | 'technician' | 'lockdown' | 'crowd' | 'reunite' | 'dismiss' | 'climate' | 'cover';

export const RESPONSES: Record<Response, string> = {
  escort: 'Escort visitor behind the barrier',
  warn: 'Give a calm verbal warning',
  cordon: 'Cordon off the area and call the bomb squad',
  medic: 'Send first aid',
  technician: 'Send a technician',
  lockdown: 'Seal the room exits',
  crowd: 'Open the overflow route and control the crowd',
  reunite: 'Bring the child to visitor assistance',
  dismiss: 'Dismiss as a false alarm',
  climate: 'Meter visitor entry and rebalance the climate control',
  cover: 'Cover the painting with plastic sheeting',
};

export interface IncidentType {
  id: string;
  title: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
  response: Response;
  /** Seconds before an unanswered incident escalates. */
  deadline: number;
  /** Seconds a responder needs on scene. */
  work: number;
  cameraFault?: boolean;
  needsHighlight?: boolean;
  crowdRoom?: boolean;
  /** Only raised by a scripted mission, never at random. */
  scripted?: boolean;
}

export const INCIDENT_TYPES: IncidentType[] = [
  { id: 'barrier', title: 'Barrier crossed', detail: 'A visitor has stepped over the protective barrier near a work.', severity: 'medium', response: 'escort', deadline: 75, work: 6, needsHighlight: true },
  { id: 'flash', title: 'Flash photography', detail: 'Repeated camera flashes near light-sensitive works.', severity: 'low', response: 'warn', deadline: 90, work: 4 },
  { id: 'touch', title: 'Visitor touching a sculpture', detail: 'A visitor is leaning on and touching a marble sculpture.', severity: 'low', response: 'warn', deadline: 80, work: 4 },
  { id: 'bag', title: 'Unattended bag', detail: 'A rucksack has been left alone beside a bench for several minutes.', severity: 'high', response: 'cordon', deadline: 70, work: 12 },
  { id: 'medical', title: 'Visitor unwell', detail: 'A visitor has sat down on the floor and says they feel faint.', severity: 'medium', response: 'medic', deadline: 60, work: 9 },
  { id: 'child', title: 'Lost child', detail: 'A child is alone and crying, looking for their parents.', severity: 'medium', response: 'reunite', deadline: 80, work: 7 },
  { id: 'camera', title: 'Camera feed lost', detail: 'The CCTV feed for this room has dropped to black.', severity: 'low', response: 'technician', deadline: 110, work: 10, cameraFault: true },
  { id: 'leak', title: 'Water leak alarm', detail: 'A humidity sensor reports water on the floor near the wall.', severity: 'high', response: 'technician', deadline: 65, work: 12 },
  { id: 'case', title: 'Display case alarm', detail: 'A vibration sensor on a display case has been triggered repeatedly.', severity: 'high', response: 'lockdown', deadline: 55, work: 10, needsHighlight: true },
  { id: 'climate', title: 'Humidity swing near a canvas', detail: 'A humidity sensor beside The Wedding Feast at Cana reports a fast rise: a packed room and open doors are making the air damper.', severity: 'medium', response: 'climate', deadline: 120, work: 8, scripted: true },
  { id: 'crowd', title: 'Crowd surge', detail: 'The crowd is pressing toward the barrier and visitors are being pushed.', severity: 'high', response: 'crowd', deadline: 60, work: 10, crowdRoom: true },
];
export const TYPE_BY_ID = Object.fromEntries(INCIDENT_TYPES.map(type => [type.id, type])) as Record<string, IncidentType>;

export type Stage = 'alarm' | 'verified' | 'classified' | 'dispatched' | 'onScene' | 'resolved';

export interface LiveIncident {
  id: string;
  type: string;
  title: string;
  detail: string;
  room: string;
  level: Level;
  severity: IncidentType['severity'];
  stage: Stage;
  createdAt: number;
  deadlineAt: number;
  onSceneAt?: number;
  resolvedAt?: number;
  escalated: boolean;
  wrongCalls: number;
  guard?: string;
  verifiedBy?: 'camera' | 'foot' | 'guard';
  progress: number;
  points?: number;
  options: Response[];
  present: string[];
  decoy: boolean;
  log: Array<{ t: number; text: string }>;
}

export interface GuardState {
  id: string;
  name: string;
  home: string;
  status: 'patrol' | 'responding' | 'onScene' | 'returning';
  incident?: string;
  level: Level;
  room: string;
}

const GUARD_POSTS = ['hall-napoleon', '711', '703', '345', '338', '635', '705', '710', '403', '133', '229', '544', '801', '940', '102', '186', '427', '652', '837', '700'];
const NAMES = ['Amélie Durand', 'Karim Benali', 'Sophie Laurent', 'Hugo Martin', 'Nadia Haddad', 'Lucas Moreau', 'Inès Fournier', 'Thomas Girard', 'Léa Rousseau', 'Mehdi Bouaziz', 'Camille Lefèvre', 'Julien Petit', 'Chloé Bernard', 'Antoine Roux', 'Sarah Cohen', 'Yanis Mercier', 'Manon Blanc', 'Paul Garnier', 'Aïcha Diallo', 'Romain Faure'];

export function createGuards(count = 14): GuardState[] {
  return GUARD_POSTS.slice(0, count).map((home, i) => ({
    id: `G-${String(i + 1).padStart(2, '0')}`, name: NAMES[i], home, status: 'patrol', level: ROOM_BY_ID[home].level, room: home,
  }));
}

const HIGHLIGHT_ROOMS = [...new Set(HIGHLIGHTS.filter(item => item.shape !== 'space').map(item => item.room))];
const CROWD_ROOMS = ['711', '345', '703', '710', '700'];
const NUMBERED = ROOMS.filter(room => room.number !== undefined || room.id === 'hall-napoleon');

const SCRIPTED_ONLY: Response[] = ['climate', 'cover'];

export function pickOptions(correct: Response, random: () => number): Response[] {
  const others = (Object.keys(RESPONSES) as Response[]).filter(r => r !== correct && !SCRIPTED_ONLY.includes(r));
  const picked: Response[] = [correct];
  while (picked.length < 4) {
    const candidate = others[Math.floor(random() * others.length)];
    if (!picked.includes(candidate)) picked.push(candidate);
  }
  return picked.sort(() => random() - 0.5);
}

/** A mission incident with a fixed type, room and set of choices (never a decoy). */
export function scriptedIncident(typeId: string, room: string, t: number, serial: number, options: Response[]): LiveIncident {
  const type = TYPE_BY_ID[typeId];
  const r = ROOM_BY_ID[room];
  const where = r.number ? `Room ${r.number}, ${r.name}` : r.name;
  return {
    id: `INC-${String(serial).padStart(3, '0')}`, type: type.id, title: type.title, detail: type.detail, room, level: r.level,
    severity: type.severity, stage: 'alarm', createdAt: t, deadlineAt: t + type.deadline, escalated: false, wrongCalls: 0, progress: 0,
    options, present: [], decoy: false,
    log: [{ t, text: `Environmental sensor raised an alarm in ${where}.` }],
  };
}

export function spawnIncident(t: number, serial: number, random: () => number, busyRooms: Set<string>): LiveIncident {
  const weights = INCIDENT_TYPES.map((type): number => type.scripted ? 0 : type.id === 'crowd' ? 0.7 : type.severity === 'high' ? 0.8 : 1.2);
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = random() * total;
  let type = INCIDENT_TYPES[0];
  for (let i = 0; i < INCIDENT_TYPES.length; i += 1) { roll -= weights[i]; if (roll <= 0) { type = INCIDENT_TYPES[i]; break; } }
  const pool = type.crowdRoom ? CROWD_ROOMS : type.needsHighlight || random() < 0.4 ? HIGHLIGHT_ROOMS : NUMBERED.map(room => room.id);
  let room = pool[Math.floor(random() * pool.length)];
  for (let tries = 0; tries < 10 && busyRooms.has(room); tries += 1) room = pool[Math.floor(random() * pool.length)];
  const r = ROOM_BY_ID[room];
  const decoy = !type.cameraFault && type.id !== 'crowd' && random() < 0.22;
  const where = r.number ? `Room ${r.number}, ${r.name}` : r.name;
  return {
    id: `INC-${String(serial).padStart(3, '0')}`, type: type.id, title: type.title, detail: type.detail, room, level: r.level,
    severity: type.severity, stage: 'alarm', createdAt: t, deadlineAt: t + type.deadline, escalated: false, wrongCalls: 0, progress: 0,
    options: pickOptions(decoy ? 'dismiss' : type.response, random), present: [], decoy,
    log: [{ t, text: `${type.cameraFault ? 'Camera system' : 'Sensor network'} raised an alarm in ${where}.` }],
  };
}

const note = (incident: LiveIncident, t: number, text: string): LiveIncident => ({ ...incident, log: [...incident.log, { t, text }] });

export function verify(incident: LiveIncident, by: 'camera' | 'foot' | 'guard', t: number) {
  if (incident.stage !== 'alarm') return incident;
  if (by === 'camera' && TYPE_BY_ID[incident.type].cameraFault) return incident;
  const how = by === 'camera' ? 'on CCTV' : by === 'foot' ? 'in person by the duty chief' : 'by the guard on scene';
  if (incident.decoy) return note({ ...incident, stage: 'verified', verifiedBy: by }, t, `Checked ${how}: nothing there. A sensor was triggered on purpose — this looks like a decoy.`);
  return note({ ...incident, stage: 'verified', verifiedBy: by }, t, `Alarm confirmed ${how}: ${incident.detail}`);
}

export function classify(incident: LiveIncident, response: Response, t: number): { incident: LiveIncident; correct: boolean } {
  if (incident.stage !== 'verified') return { incident, correct: false };
  const correct = (incident.decoy ? 'dismiss' : TYPE_BY_ID[incident.type].response) === response;
  if (correct && incident.decoy) {
    const points = Math.max(60, 180 - incident.wrongCalls * 45);
    return { incident: note({ ...incident, stage: 'resolved', resolvedAt: t, points, progress: 1 }, t, `Decoy dismissed. ${points} points.`), correct };
  }
  if (!correct) return { incident: note({ ...incident, wrongCalls: incident.wrongCalls + 1 }, t, `Response "${RESPONSES[response]}" rejected by the control room.`), correct };
  return { incident: startWorkIfReady(note({ ...incident, stage: 'classified' }, t, `Response chosen: ${RESPONSES[response]}.`), t), correct };
}

export function dispatch(incident: LiveIncident, guard: string, t: number) {
  if (incident.stage === 'resolved' || incident.stage === 'onScene') return incident;
  const stage: Stage = incident.stage === 'classified' ? 'dispatched' : incident.stage;
  return note({ ...incident, stage, guard }, t, `Guard ${guard} dispatched.`);
}

/** A responder (a guard id, or 'chief' for the player) reached the room. */
export function responderArrived(incident: LiveIncident, who: string, t: number) {
  if (incident.stage === 'resolved' || incident.present.includes(who)) return incident;
  let next: LiveIncident = { ...incident, present: [...incident.present, who] };
  next = note(next, t, `${who === 'chief' ? 'Duty chief' : `Guard ${who}`} on scene.`);
  if (next.stage === 'alarm') next = verify(next, who === 'chief' ? 'foot' : 'guard', t);
  return startWorkIfReady(next, t);
}

/** Work starts once the right response is chosen and someone is in the room. */
export function startWorkIfReady(incident: LiveIncident, t: number) {
  if ((incident.stage === 'classified' || incident.stage === 'dispatched') && incident.present.length) {
    return note({ ...incident, stage: 'onScene', onSceneAt: incident.onSceneAt ?? t }, t, 'Response under way.');
  }
  return incident;
}

export function tick(incident: LiveIncident, dt: number, t: number): LiveIncident {
  if (incident.stage === 'resolved') return incident;
  let next = incident;
  if (!next.escalated && t > next.deadlineAt && next.stage !== 'onScene') {
    next = note({ ...next, escalated: true, severity: 'high' }, t, 'No response in time — the incident has escalated.');
  }
  if (next.stage === 'onScene') {
    const work = TYPE_BY_ID[next.type].work;
    const progress = Math.min(1, next.progress + dt / work);
    next = { ...next, progress };
    if (progress >= 1) {
      const points = scoreIncident(next, t);
      next = note({ ...next, stage: 'resolved', resolvedAt: t, points }, t, `Resolved. ${points} points.`);
    }
  }
  return next;
}

export function scoreIncident(incident: LiveIncident, t: number) {
  const base = incident.severity === 'high' ? 350 : incident.severity === 'medium' ? 220 : 140;
  const type = TYPE_BY_ID[incident.type];
  const reaction = (incident.onSceneAt ?? t) - incident.createdAt;
  const speed = Math.round(160 * Math.max(0, 1 - reaction / type.deadline));
  return Math.max(25, base + speed - incident.wrongCalls * 45 - (incident.escalated ? 140 : 0));
}

export const SHIFT_SECONDS = 600;
export function nextSpawnDelay(t: number, random: () => number) {
  const pressure = Math.min(1, t / SHIFT_SECONDS);
  return 34 - pressure * 14 + random() * 10;
}

export function rating(score: number, resolved: number, escalated: number) {
  const stars = Math.max(1, Math.min(5, Math.round(score / 700 + resolved * 0.15 - escalated * 0.5)));
  const title = ['Trainee', 'Gallery attendant', 'Security officer', 'Head of security', 'Guardian of the Louvre'][stars - 1];
  return { stars, title };
}
