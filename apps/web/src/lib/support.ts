/**
 * "Buy me a coffee" link. A plain link rather than Buy Me a Coffee's widget script: it loads nothing
 * from their servers until someone clicks, so it needs no cookie consent.
 *
 * Off unless VITE_BUYMEACOFFEE_USERNAME is set at build time.
 */
export function buyMeACoffeeUrl(
  username: string | undefined = import.meta.env.VITE_BUYMEACOFFEE_USERNAME,
): string | null {
  const name = username?.trim().replace(/^@/, '') ?? '';
  // Buy Me a Coffee page names are letters, digits, underscores and hyphens.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) return null;
  return `https://buymeacoffee.com/${name}`;
}
