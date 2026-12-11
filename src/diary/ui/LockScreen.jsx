import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { checkPin } from '../lock.js';
import { inputCls, inputStyle, primaryBtn, GREEN } from './common.jsx';

export default function LockScreen({ lock, onUnlock, canReset, onReset, onSignOut }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setError('');
    try { if (await checkPin(lock, pin)) onUnlock(); else { setError('That PIN is not right.'); setPin(''); } } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="max-w-sm mx-auto mt-10 text-center border border-brand-200/70 rounded-2xl bg-white/60 p-6 space-y-3">
      <Lock className="mx-auto text-brand-600" size={28} aria-hidden="true" />
      <h2 className="text-xl font-bold text-gray-800">Your diary is locked</h2>
      <label className="block text-left text-xs font-semibold text-gray-600" htmlFor="ds-pin">PIN</label>
      <input id="ds-pin" type="password" inputMode="numeric" autoComplete="off" autoFocus style={inputStyle} className={inputCls} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} />
      {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
      <button type="submit" disabled={busy || pin.length < 4} className={`${primaryBtn} w-full`} style={{ backgroundColor: GREEN }}>Unlock</button>
      {canReset
        ? <button type="button" onClick={onReset} className="text-xs font-semibold text-brand-700 underline">I forgot my PIN: remove the lock (you just signed in)</button>
        : <button type="button" onClick={onSignOut} className="text-xs font-semibold text-brand-700 underline">Forgot your PIN? Sign out, then sign in again to remove the lock</button>}
      <p className="text-[11px] text-gray-500">The PIN hides the diary on this device. It does not encrypt your entries.</p>
    </form>
  );
}
