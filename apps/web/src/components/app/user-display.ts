/** Up to two initials from the name, or the first letter of the email address. */
export function initialsFor(name: string | null, email: string): string {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? `${words[0]?.[0] ?? ''}${words.at(-1)?.[0] ?? ''}`
      : (words[0]?.[0] ?? email.trim()[0] ?? '?');
  return letters.toUpperCase();
}

/** How to greet someone: their name, else the part of the address before the @. */
export function displayNameFor(name: string | null, email: string): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  return email.split('@')[0] || email;
}

/** A date and time for people, e.g. "12 January 2027 at 14:30", in UTC so server and reader agree. */
export function formatSessionEnd(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(new Date(iso));
}
