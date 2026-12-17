export function isSessionVersionCurrent(
  tokenVersion: number | undefined,
  accountVersion: number | undefined,
): boolean {
  return (tokenVersion ?? 0) === (accountVersion ?? 0);
}
