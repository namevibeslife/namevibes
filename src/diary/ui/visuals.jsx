import React from 'react';
import { EXPERIENCES } from '../constants.js';
import { Card } from './common.jsx';
export const PLANETS = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
export const SYMBOLS = { Sun: '\u2609', Moon: '\u263D', Mars: '\u2642', Mercury: '\u263F', Jupiter: '\u2643', Venus: '\u2640', Saturn: '\u2644', Rahu: '\u260A', Ketu: '\u260B' };
export const COLORS = ['#c78020', '#7595a8', '#c65450', '#328b64', '#b99428', '#b26297', '#566d97'];
const FACES = ['\uD83D\uDE04', '\uD83D\uDE42', '\uD83D\uDE10', '\uD83D\uDE1F', '\uD83D\uDE1E'];
export function ExperiencePicker({ value, onChange, label = 'How was your experience?' }) {
  return <fieldset><legend className="ds-field-title">{label}</legend><div className="ds-moods">{EXPERIENCES.slice(0, 5).map((x, i) => <button key={x.value} type="button" aria-pressed={value === x.value} onClick={() => onChange(x.value)}><span aria-hidden="true">{FACES[i]}</span><span>{x.label}</span></button>)}</div><button className="text-xs underline mt-2 text-gray-600" type="button" aria-pressed={value === 'unknown'} onClick={() => onChange('unknown')}>{value === 'unknown' ? 'Not rated (selected)' : 'Not ready to rate'}</button></fieldset>;
}
export function Journey({ entries }) {
  const events = entries.filter(e => !e.parentId && (!e.kind || e.kind === 'entry'));
  return <Card title="Your journey, one memory at a time"><div className="ds-journey"><div><strong>{events.length}</strong><span>Life experiences</span></div><div><strong>{events.filter(e => e.milestone || e.importance === 'life_changing').length}</strong><span>Life milestones</span></div><div><strong>{entries.filter(e => e.kind === 'checkin').length}</strong><span>Daily reflections</span></div></div>{events.length < 30 && <><progress className="ds-progress" max="30" value={events.length} aria-label="Progress towards 30 recorded experiences"/><p className="font-semibold mt-3">Your journey has just begun.</p><p className="text-sm text-gray-600 mt-1">Every ordinary day matters too. Record a range of experiences as you build your personal life history.</p><p className="text-xs text-gray-500 mt-2">30 entries is a reflection milestone, not a guarantee of reliable patterns.</p></>}</Card>;
}
