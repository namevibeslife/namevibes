import React from 'react';
import { EXPERIENCE_LABEL, TONE } from '../constants.js';

export const inputStyle = { colorScheme: 'light', backgroundColor: '#fffdf7', color: '#392b1a' };
export const inputCls = 'w-full border border-brand-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-400';
export const btnCls = 'px-4 py-2 rounded-lg text-sm font-semibold border border-brand-300 text-brand-800 hover:bg-brand-100/40 disabled:opacity-50';
export const primaryBtn = 'px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50';
export const GREEN = '#105717';
export const GOLD = '#89601c';

export function Card({ title, subtitle, right, children, className = '', id }) {
  return (
    <section id={id} className={`bg-white/40 rounded-2xl border border-brand-200/60 p-4 sm:p-5 ${className}`}>
      {(title || right) && (
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            {title && <h3 className="text-lg font-bold text-gray-800">{title}</h3>}
            {subtitle && <p className="text-xs text-gray-600 mt-0.5">{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Label({ children, hint, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="block text-xs font-semibold text-gray-600 mb-1">
      {children}{hint && <span className="font-normal text-gray-500"> {hint}</span>}
    </label>
  );
}

const TONE_CLS = {
  pos: 'bg-green-600/10 text-green-800 border-green-700/30',
  neu: 'bg-brand-200/30 text-brand-800 border-brand-300/60',
  neg: 'bg-red-600/10 text-red-800 border-red-700/30',
  unk: 'bg-gray-200/50 text-gray-700 border-gray-400/40',
};
export function ExperienceBadge({ value }) {
  const tone = TONE[value] || 'unk';
  return <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full border ${TONE_CLS[tone]}`}>{EXPERIENCE_LABEL[value] || 'Not rated'}</span>;
}
export const Chip = ({ children, className = '' }) => <span className={`inline-block text-xs px-2 py-0.5 rounded-full bg-brand-100/60 text-brand-800 border border-brand-200/70 ${className}`}>{children}</span>;

/** One horizontal bar: label, bar scaled to 0-100, value text. `muted` greys it for tiny samples. */
export function Bar({ label, value, text, n, muted, baseline }) {
  const w = value == null ? 0 : Math.round(value * 100);
  return (
    <div className="py-1" role="group" aria-label={`${label}: ${text}`}>
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-semibold text-gray-800 truncate">{label}</span>
        <span className="text-gray-700 whitespace-nowrap">{text}{n != null && <span className="text-xs text-gray-500"> · {n} entr{n === 1 ? 'y' : 'ies'}</span>}</span>
      </div>
      <div className="relative h-2.5 rounded-full bg-brand-100/70 overflow-hidden mt-1">
        <div className="h-full rounded-full" style={{ width: `${w}%`, backgroundColor: muted ? '#c9b98f' : GREEN }} />
        {baseline != null && <div className="absolute top-0 bottom-0 w-px bg-gray-700/60" style={{ left: `${Math.round(baseline * 100)}%` }} title="Your overall average" />}
      </div>
    </div>
  );
}

export const fmtDateTime = (ms, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(ms)).toUpperCase().replace(' AM', ' AM').replace(' PM', ' PM');
export const fmtDate = (ms, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(ms));
export const fmtMonthYear = (ms, tz) => new Intl.DateTimeFormat('en-GB', { timeZone: tz || undefined, month: 'short', year: 'numeric' }).format(new Date(ms));
