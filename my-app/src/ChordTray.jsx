import { useEffect, useState } from 'react';

// How far the phone's own keyboard covers the bottom of the page.
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const update = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

// Shown while the normal keyboard is up, sitting just above it.
export function ChordKeysButton({ onClick, fontFamily }) {
  const inset = useKeyboardInset();
  return (
    <button
      type="button"
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => { e.stopPropagation(); onClick(); }}
      style={{ position: 'fixed', right: '10px', bottom: `${inset + 10}px`, zIndex: 200, minHeight: '44px', padding: '0 16px', border: 'none', borderRadius: '22px', backgroundColor: '#2563eb', color: '#ffffff', fontSize: '0.9375rem', fontWeight: 600, fontFamily, boxShadow: '0 4px 12px rgba(0,0,0,0.25)', cursor: 'pointer' }}
    >
      Chord keys
    </button>
  );
}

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
const ACCIDENTAL_KEYS = ['b', '#', '/'];
// Same list as the Custom Builder in the palette.
const QUALITIES = ['m', '7', 'm7', 'maj7', 'sus2', 'sus4', 'dim', 'aug', '9', '11'];

// Phone-only bottom tray that stands in for the system keyboard while a chord
// box is selected.
export default function ChordTray({ isLight, format, chips, bassNotes, onQuality, onChip, onType, onDelete, onNext, onKeyboard, fontFamily }) {
  const key = {
    minHeight: '38px',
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

  const slashKey = button('/', () => onType('/'), {}, 'Add a bass note');

  const [showMore, setShowMore] = useState(false);
  const moreKey = button(showMore ? 'Less' : 'More', () => setShowMore(!showMore), showMore ? { borderColor: '#2563eb', color: '#2563eb' } : {}, showMore ? 'Hide chord variations' : 'Show chord variations');
  const qualityKeys = showMore && (
    <div style={grid(5)}>
      {QUALITIES.map((q) => button(q, () => onQuality(q), { fontSize: '0.9375rem' }))}
    </div>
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
        // Extra room so the bottom row clears the iPhone home bar.
        padding: '8px 8px max(28px, env(safe-area-inset-bottom))',
        backgroundColor: isLight ? '#f3f4f6' : '#18181b',
        borderTop: `1px solid ${isLight ? '#d1d5db' : '#3f3f46'}`,
        boxShadow: '0 -4px 16px rgba(0,0,0,0.15)',
      }}
    >
      {format === 'numbers' ? (
        <>
          <div style={grid(7)}>{NUMBER_KEYS.map((n) => button(n, () => onType(n), { fontSize: '1.25rem' }))}</div>
          <div style={grid(4)}>{ACCIDENTAL_KEYS.map((text) => button(text, () => onType(text)))}{moreKey}</div>
          {qualityKeys}
        </>
      ) : bassNotes ? (
        // The box ends in "/", so offer bass notes to finish it (e.g. G/B).
        <div style={grid(6)}>{bassNotes.map((note) => button(note, () => onType(note), {}, `Bass note ${note}`))}</div>
      ) : (
        <>
          <div style={{ ...grid(4), maxHeight: '144px', overflowY: 'auto' }}>
            {chips.map((chip) => button(chip.label, () => onChip(chip.chord)))}
          </div>
          {qualityKeys}
        </>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: format === 'numbers' ? '1fr 1fr 2fr' : '1fr 1fr 1fr 1fr 1.6fr', gap: '6px' }}>
        {button('ABC', onKeyboard, {}, 'Use the normal keyboard')}
        {format !== 'numbers' && moreKey}
        {format !== 'numbers' && slashKey}
        {button('⌫', onDelete, {}, 'Delete')}
        {button('Next', onNext, { backgroundColor: '#2563eb', borderColor: '#2563eb', color: '#ffffff' })}
      </div>
    </div>
  );
}
