import type { Level } from './data';

// "The Night of the Seven Seals" — an original mystical thriller set in the Louvre after closing.
// All characters and events are fictional.

export interface StoryLine { who: 'Lenoir' | 'Élise' | 'Phantom' | 'Radio' | 'You'; text: string }

export interface SealStep {
  id: string;
  /** Highlight anchor where the seal is hidden. */
  anchor: string;
  room: string;
  riddle: string;
  hint: string;
  found: StoryLine[];
  /** Events fired when this seal is taken. */
  /** Letter revealed by this seal; the seven spell the cryptex word. */
  letter: string;
  events: Array<'flicker' | 'phantom-cctv' | 'watchers' | 'radio-static' | 'cameras-dead' | 'reveal'>;
}

export const PROLOGUE: StoryLine[] = [
  { who: 'Radio', text: '22:00. The last visitors have left. The doors of the Louvre are locked for the night.' },
  { who: 'Lenoir', text: 'Evening, Chief. Victor Lenoir in the control room. Quiet night so far… except the case sensor on the Mona Lisa just tripped. Probably dust.' },
  { who: 'Lenoir', text: 'Could you take a look? Salle des États, Room 711, Denon wing, Level 1. Take the Denon escalator from the Hall Napoléon.' },
];

export const SEALS: SealStep[] = [
  {
    id: 'seal-1', anchor: 'mona-lisa', room: '711',
    riddle: 'Go to Room 711 and check the Mona Lisa’s case.',
    hint: 'Denon wing · Level 1 · Room 711',
    found: [
      { who: 'You', text: 'There is a violet light burning behind the glass… and a folded note.' },
      { who: 'Élise', text: '“If you are reading this, I have failed. I am Élise Marchand, conservator. Seven seals bind the Phantom beneath this palace. Gather them before dawn.”' },
      { who: 'Élise', text: '“My marks are written in light only the ultraviolet lamp can show. Press U. Each seal hides a letter — keep them, you will need the word they make.”' },
      { who: 'Élise', text: '“The second waits in the dark beneath the old fortress, where a lion with a pharaoh’s face keeps watch.”' },
      { who: 'Lenoir', text: 'Chief? Your camera just went to static for a second. Everything all right up there?' },
    ],
    letter: 'D',
    events: ['flicker', 'phantom-cctv'],
  },
  {
    id: 'seal-2', anchor: 'sphinx', room: '338',
    riddle: 'In the dark beneath the old fortress, a lion with a pharaoh’s face keeps watch.',
    hint: 'Sully wing · Level 0 · the Egyptian crypt',
    found: [
      { who: 'Élise', text: '“Good. You can read the old stones. But beware: when the seals stir, the marble wakes. Never take your eyes off them.”' },
      { who: 'Élise', text: '“The third: she lost both arms on an island, and won the whole world’s gaze.”' },
      { who: 'Radio', text: '…kkhh… Karim here… something is moving in the Greek gallery… it’s… kkkhhhh…' },
    ],
    letter: 'Y',
    events: ['watchers', 'radio-static', 'flicker'],
  },
  {
    id: 'seal-3', anchor: 'venus', room: '345',
    riddle: 'She lost both arms on an island, and won the whole world’s gaze.',
    hint: 'Sully wing · Level 0 · Greek Antiquities',
    found: [
      { who: 'Élise', text: '“The fourth: a goddess without a head lands on a ship of stone, high above a great staircase.”' },
      { who: 'Lenoir', text: 'I lost Karim’s radio. Don’t worry about him, Chief. Keep going — I’ll watch your back on the cameras.' },
    ],
    letter: 'M',
    events: ['phantom-cctv', 'flicker'],
  },
  {
    id: 'seal-4', anchor: 'victory', room: '703',
    riddle: 'A goddess without a head lands on a ship of stone, high above a great staircase.',
    hint: 'Denon wing · Level 1 · the Daru staircase',
    found: [
      { who: 'Élise', text: '“The fifth: a king carved his laws in black stone, so that no one could claim not to know them.”' },
      { who: 'Phantom', text: 'You climb so bravely, little guard. The palace remembers every footstep.' },
    ],
    letter: 'P',
    events: ['flicker', 'phantom-cctv'],
  },
  {
    id: 'seal-5', anchor: 'hammurabi', room: '227',
    riddle: 'A king carved his laws in black stone, so that no one could claim not to know them.',
    hint: 'Richelieu wing · Level 0 · Mesopotamia',
    found: [
      { who: 'Élise', text: '“The sixth: he has been writing for four and a half thousand years, and has never finished his page.”' },
      { who: 'Lenoir', text: 'Chief, I’m switching some cameras off to save the backup battery. Nothing to worry about.' },
    ],
    letter: 'A',
    events: ['cameras-dead', 'flicker'],
  },
  {
    id: 'seal-6', anchor: 'scribe', room: '635',
    riddle: 'He has been writing for four and a half thousand years, and has never finished his page.',
    hint: 'Sully wing · Level 1 · Egyptian Antiquities',
    found: [
      { who: 'Élise', text: '“I was wrong. There is no ghost. The Phantom wears our badge. Someone in the control room has been switching off the cameras every night…”' },
      { who: 'Élise', text: '“The last seal: winged bulls with men’s faces and five legs, who once guarded the gates of Sargon.”' },
      { who: 'Lenoir', text: '…You really should have stayed in the guard room, Chief.' },
    ],
    letter: 'R',
    events: ['reveal', 'phantom-cctv', 'flicker'],
  },
  {
    id: 'seal-7', anchor: 'lamassu', room: '229',
    riddle: 'Winged bulls with men’s faces and five legs, who once guarded the gates of Sargon.',
    hint: 'Richelieu wing · Level 0 · Cour Khorsabad',
    found: [
      { who: 'You', text: 'Seven seals. The violet light dies — and every alarm in the Denon wing starts screaming at once.' },
      { who: 'Phantom', text: 'Thank you for gathering my distractions. The Crown Jewels and I have an appointment in the Galerie d’Apollon.' },
      { who: 'Radio', text: 'FINAL OBJECTIVE · Reach the Galerie d’Apollon (Room 705, Denon, Level 1) before he escapes.' },
    ],
    letter: 'I',
    events: ['flicker'],
  },
];

export const CRYPTEX_WORD = 'PYRAMID';

export const FINALE = {
  room: '705',
  seconds: 240,
  intro: [
    { who: 'You', text: 'A masked figure in a guard’s uniform is prising open the crown vitrine.' },
    { who: 'Phantom', text: 'Nobody believes in ghosts, Chief. That is what made the legend so useful.' },
    { who: 'Élise', text: '(A note taped to the shutter panel) “The shutters obey a cryptex. Seven letters — the word the seals spell, in the shape that guards this museum.”' },
  ] as StoryLine[],
  choices: [
    { id: 'seal', label: 'Seal the gallery exits and corner him', correct: true },
    { id: 'chase', label: 'Chase him into the dark Rotonde', correct: false },
    { id: 'radio', label: 'Call Lenoir in the control room for backup', correct: false },
  ],
  good: [
    { who: 'You', text: 'The steel shutters crash down. The figure tears off the mask: Victor Lenoir.' },
    { who: 'Élise', text: 'You found me locked in the reserve stores — and you saved the jewels. The legend can sleep again.' },
    { who: 'Radio', text: '06:00 · Dawn breaks over the pyramid. Case closed.' },
  ] as StoryLine[],
  bad: {
    chase: [{ who: 'Phantom', text: 'Too slow. The Rotonde has more shadows than you have torches.' }],
    radio: [{ who: 'Lenoir', text: 'Backup? Chief… I AM the control room. Goodbye.' }],
  } as Record<string, StoryLine[]>,
};

export const NIGHT_START_MIN = 22 * 60;
export const NIGHT_END_MIN = 30 * 60;
/** One real second equals this many in-game minutes (8 hours in 20 minutes). */
export const MINUTES_PER_SECOND = (8 * 60) / (20 * 60);

export function clockLabel(minutes: number) {
  const m = Math.floor(minutes) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export type { Level };
