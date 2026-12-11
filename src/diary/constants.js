// DiarySUTRA vocabulary: choices from the concept document, kept in one place.
export const CATEGORIES = ['Business', 'Finance', 'Career', 'Family', 'Relationship', 'Health', 'Travel', 'Spiritual', 'Personal', 'Other'];

export const EXPERIENCES = [
  { value: 'very_positive', label: 'Very positive', tone: 'pos' },
  { value: 'positive', label: 'Positive', tone: 'pos' },
  { value: 'neutral', label: 'Neutral', tone: 'neu' },
  { value: 'negative', label: 'Negative', tone: 'neg' },
  { value: 'very_negative', label: 'Very negative', tone: 'neg' },
  { value: 'unknown', label: 'Outcome not yet known', tone: 'unk' },
];
export const EXPERIENCE_LABEL = Object.fromEntries(EXPERIENCES.map((e) => [e.value, e.label]));
export const TONE = Object.fromEntries(EXPERIENCES.map((e) => [e.value, e.tone]));

export const IMPORTANCE = [
  { value: 'normal', label: 'Normal' },
  { value: 'important', label: 'Important' },
  { value: 'life_changing', label: 'Life changing' },
];
export const IMPORTANCE_LABEL = Object.fromEntries(IMPORTANCE.map((e) => [e.value, e.label]));

export const TABS = [
  { id: 'diary', label: 'My Diary' },
  { id: 'dasha', label: 'My Dasha' },
  { id: 'timeline', label: 'My Timeline' },
  { id: 'patterns', label: 'My Patterns' },
  { id: 'insights', label: 'My Life Insights' },
];

export const DISCLAIMER = 'Astrology is a traditional belief system. Associations seen in your diary are observations, not proof that any planet or time period caused an outcome.';

// Fewest comparable entries before a percentage is shown as more than a first impression.
export const MIN_SAMPLE = 5;
export const MAX_TEXT = 4000;
