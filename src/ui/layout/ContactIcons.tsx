/** Small inline brand-style icons for the counsellor's contact lines. */
/** `tone="white"` is the same mark reversed (white bubble, green phone) for use on a green button. */
export function WhatsAppIcon({ size = 16, tone = 'green' }: { size?: number; tone?: 'green' | 'white' }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <path
        fill={tone === 'white' ? '#fff' : '#25D366'}
        d="M12.04 2a9.9 9.9 0 0 0-8.5 14.95L2 22l5.2-1.36A9.9 9.9 0 1 0 12.04 2z"
      />
      <path
        fill={tone === 'white' ? '#25D366' : '#fff'}
        d="M17.2 14.4c-.28-.14-1.66-.82-1.92-.91-.26-.1-.45-.14-.63.14-.19.28-.72.91-.88 1.1-.16.19-.33.21-.61.07-.28-.14-1.18-.43-2.25-1.38a8.4 8.4 0 0 1-1.56-1.94c-.16-.28 0-.43.12-.57.13-.13.28-.33.42-.5.14-.16.19-.28.28-.47.1-.19.05-.35-.02-.5-.07-.14-.63-1.52-.87-2.08-.23-.55-.46-.47-.63-.48h-.54c-.19 0-.5.07-.76.35-.26.28-1 .98-1 2.38 0 1.4 1.02 2.76 1.16 2.95.14.19 2 3.06 4.85 4.29.68.29 1.2.47 1.62.6.68.22 1.3.19 1.79.12.55-.08 1.66-.68 1.9-1.34.23-.66.23-1.22.16-1.34-.07-.12-.26-.19-.54-.33z"
      />
    </svg>
  );
}

export function EmailIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <rect x="2" y="5" width="20" height="14" rx="2.5" fill="var(--accent)" />
      <path d="M3.5 7.5l8.5 6 8.5-6" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
