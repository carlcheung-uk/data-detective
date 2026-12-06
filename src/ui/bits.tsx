export function MagnifierLogo({ className = "logo-glass" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="26" cy="26" r="16" fill="rgba(224,184,101,0.12)" stroke="currentColor" strokeWidth="4" />
      <circle cx="22" cy="22" r="4" fill="rgba(255,255,255,0.35)" />
      <path d="M38 38 L54 56" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    </svg>
  );
}

export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="stars" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, index) => (
        <svg key={index} viewBox="0 0 20 20" className={index < n ? "star on" : "star"} aria-hidden="true">
          <path d="M10 1.6 12.4 7l5.8.5-4.4 3.8 1.4 5.6L10 14.2 4.8 16.9 6.2 11.3 1.8 7.5 7.6 7z" />
        </svg>
      ))}
    </span>
  );
}

export function MuteButton({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button type="button" className="btn btn-ghost mute" aria-pressed={muted} onClick={onToggle}>
      <Speaker off={muted} />
      {muted ? "Muted" : "Sound"}
    </button>
  );
}

function Speaker({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="speaker" aria-hidden="true">
      <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
      {off ? (
        <path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" strokeWidth="2" />
      ) : (
        <path d="M16 9c1.2 1 1.8 2 1.8 3S17.2 14 16 15M18.5 6.5c2 1.8 3 3.6 3 5.5s-1 3.7-3 5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      )}
    </svg>
  );
}

export function Lens({ x, y, label, text }: { x: number; y: number; label: string; text: string }) {
  const size = 128;
  let left = x + 84;
  let top = y - size / 2;
  if (left + size > window.innerWidth - 8) left = Math.max(8, x - size - 84);
  if (top < 8) top = 8;
  if (top + size > window.innerHeight - 8) top = Math.max(8, window.innerHeight - size - 8);
  return (
    <div className="lens" style={{ left, top, width: size, height: size }} aria-hidden="true">
      <small>{label}</small>
      <strong>{text}</strong>
    </div>
  );
}

