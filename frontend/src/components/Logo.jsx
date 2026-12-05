export default function Logo({ light = false }) {
  return (
    <span className={'logo' + (light ? ' logo--light' : '')}>
      <svg width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill={light ? '#fff' : '#16181D'} />
        <path d="M40 18H28a8 8 0 0 0 0 16h8a8 8 0 0 1 0 16H22" stroke="#FF5A1F" strokeWidth="7" fill="none" strokeLinecap="round" />
      </svg>
      sportak
    </span>
  );
}
