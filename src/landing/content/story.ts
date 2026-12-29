// Everything the page says below the opening screen, in the order it is said. Change the words here.
import { MAX_HELPERS } from '../jelly/engine';
import type { FlavourName } from '../jelly/flavours';
import { PARADE, type Role } from './roles';

const role = (word: string): Role => PARADE.find((r) => r.word === word)!;

/** One day with the app. The hour goes on the wall behind him. */
export const DAY = [
  {
    hour: '9 am', role: role('Upload'), ask: 'Save this receipt photo.',
    does: 'Upload keeps the picture in your library on this device.',
    gets: 'the file, ready whenever you need it.',
  },
  {
    hour: '11 am', role: role('Notes'), ask: 'Make a note from this PDF and remind me tomorrow.',
    does: 'Notes writes a short note from the file and sets the reminder.',
    gets: 'a note you can open later.',
  },
  {
    hour: '2 pm', role: role('Ask'), ask: 'What did I save about the rent?',
    does: 'Ask looks through your notes and answers from what you kept.',
    gets: 'the line you needed, without opening every file.',
  },
  {
    hour: '6 pm', role: role('Compress'), ask: 'These holiday photos are too big.',
    does: 'Compress shrinks the pictures in the browser.',
    gets: 'smaller files you can send or keep.',
  },
].map((d, i) => ({ ...d, stop: `day-${i + 1}` }));

/** The big job: which tools come off for it, and what each of them does. */
export const JOB = 'Shrink these photos, split the PDF, and make a note.', JOB_DONE = 'Done. The files and the note are ready.';
export const TEAM = [['Compress', 'shrinks the photos'], ['Split', 'saves each page'], ['Convert', 'changes the format'], ['Notes', 'writes what it found']]
  .map(([word, doing], i) => ({ id: `t${i}`, doing, role: role(word) }));
export const STEPS = [
  ['Give it the whole job.', 'Upload the files and say what you need in one line.'],
  ['It splits into tools.', 'Compress, split, convert and notes come off and work at the same time.'],
  ['They melt back into one.', 'You get the finished files from one app. There is nobody to chase.'],
];

/** How the app behaves. */
export const VOWS = [
  ['It asks first.', 'Deleting or clearing something waits for your yes. Try it here.'],
  ['Files stay here.', 'Uploads and tools run in this browser. A preview leaves only when you ask.'],
  ['It says when it is unsure.', 'If a file cannot be read, Keeply tells you instead of guessing.'],
  ['You can clear it.', 'Remove a file or a note, and it is gone from this device.'],
];
/** What it asks you, and the two things you can say: the button, the answer, and the shape it takes. */
export const WISHES = [
  { ask: 'Delete this saved PDF from the library?', yes: ['Yes, delete', 'Deleted. It is gone from this browser.', 'tick'], no: ['Not yet', 'Okay. It stays in your library.', 'clock'] },
  { ask: 'Remove the background from this photo?', yes: ['Yes, cut it', 'Done. The background is gone.', 'tick'], no: ['Keep it', 'Okay. The photo stays as it is.', 'clock'] },
  { ask: 'Clear these notes?', yes: ['Yes, clear', 'Cleared. You can make new ones anytime.', 'tick'], no: ['Keep them', 'Kept. Every note is still here.', 'heart'] },
];

export const QUESTIONS = [
  ['Why is it made of jelly?', 'Jelly can take any shape and still be the same jelly. One app changes with the job: save, note, ask, or fix a file.'],
  ['What can I do here?', 'Save a file you own, turn it into a note, ask your notes later, and use PDF and image tools.'],
  ['Do my files go to a server?', 'Tools run on this computer. Describe and Ask send only a small preview or note summaries.'],
  ['Can I pull the bubble?', `Yes. Pull hard and a piece comes off. On this page you can pull off ${MAX_HELPERS} pieces and change each one.`],
  ['How is the page made?', 'With React, TypeScript, GSAP and WebGL 2. The jelly is drawn live in your browser, so nothing here is a video.'],
];

export interface Look { flavour: FlavourName; word: string; mold: string }
/** What he looks like further down the page. At the top he is whoever you want him to be. */
export const LOOKS: Record<string, Look> = {
  ...Object.fromEntries(DAY.map((d) => [d.stop, { flavour: d.role.flavour, word: d.hour, mold: d.role.mold }])),
  team: { flavour: 'ice', word: '', mold: 'ball' },
  boss: { flavour: 'grape', word: '', mold: 'ball' },
  questions: { flavour: 'orange', word: 'Hmm', mold: 'question' },
  get: { flavour: 'strawberry', word: 'Keeply', mold: 'ball' },
};
