import { useEffect, useState } from 'react';

const PHONE_QUERY = '(max-width: 600px) and (pointer: coarse)';

export function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY);
    const update = () => setIsPhone(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return isPhone;
}

const NUMBER_KEYS = ['1', '2', '3', '4', '5', '6', '7'];
const MODIFIER_KEYS = [
  ['m', 'm'], ['b', 'b'], ['#', '#'], ['/', '/'], ['7th', '7'], ['sus', 'sus'],
];

// Phone-only bottom tray that stands in for the system keyboard while a chord
// box is selected.
export default function ChordTray({ isLight, format, chips, onChip, onType, onDelete, onNext, onKeyboard, fontFamily }) {
  const key = {
    minHeight: '44px',
    border: `1px solid ${isLight ? '#d1d5db' : '#3f3f46'}`,
    borderRadius: '8px',
    backgroundColor: isLight ? '#ffffff' : '#27272a',
    color: isLight ? '#111827' : '#f4f4f5',
    fontSize: '1.0625rem',
    fontWeight: 600,
    fontFamily,
    padding: '0 6px',
    cursor: 'pointer',
    touchAction: 'manipulation',
  };
  const grid = (columns) => ({ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: '6px' });
  const button = (label, onClick, style, ariaLabel) => (
    <button key={label} type="button" onClick={onClick} aria-label={ariaLabel} style={{ ...key, ...style }}>{label}</button>
  );

  return (
    <div
      role="group"
      aria-label="Chord keys"
      // Keep the chord box focused while tapping keys.
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 200,
        display: 'flex', flexDirection: 'column', gap: '6px',
        padding: '8px 8px calc(8px + env(safe-area-inset-bottom))',
        backgroundColor: isLight ? '#f3f4f6' : '#18181b',
        borderTop: `1px solid ${isLight ? '#d1d5db' : '#3f3f46'}`,
        boxShadow: '0 -4px 16px rgba(0,0,0,0.15)',
      }}
    >
      {format === 'numbers' ? (
        <>
          <div style={grid(7)}>{NUMBER_KEYS.map((n) => button(n, () => onType(n), { fontSize: '1.25rem' }))}</div>
          <div style={grid(6)}>{MODIFIER_KEYS.map(([label, text]) => button(label, () => onType(text)))}</div>
        </>
      ) : (
        <div style={{ ...grid(4), maxHeight: '144px', overflowY: 'auto' }}>
          {chips.map((chip) => button(chip.label, () => onChip(chip.chord)))}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: '6px' }}>
        {button('ABC', onKeyboard, {}, 'Use the normal keyboard')}
        {button('⌫', onDelete, {}, 'Delete')}
        {button('Next', onNext, { backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' })}
      </div>
    </div>
  );
}
