/** Helpers to extend the exclude list of the config (no VS Code dependency, unit-testable). */

/**
 * Exclude pattern for a path relative to the server root (posix, no leading slash).
 * The pattern is anchored with a leading "/" so it only matches that exact path, not same-named entries
 * elsewhere; folders get a trailing "/" (it is ignored when matching, but shows what the entry is).
 * Returns undefined if the name cannot be expressed as a pattern (comma splits entries, * and ? are wildcards).
 */
export function excludePatternFor(relToRoot: string, isDirectory: boolean): string | undefined {
  const rel = relToRoot.replace(/^\/+|\/+$/g, '');
  if (!rel || rel === '.' || rel.startsWith('..')) return undefined;
  if (/[,*?]/.test(rel)) return undefined;
  return `/${rel}${isDirectory ? '/' : ''}`;
}

const norm = (p: string) => p.trim().replace(/\/+$/, '').replace(/^\//, '');

/** True if the list already contains this entry (a comma separated entry counts as several). */
export function hasExclude(list: string[] | undefined, pattern: string): boolean {
  const want = norm(pattern);
  return (list ?? []).some((e) => e.split(',').some((x) => norm(x) === want));
}

/** Returns the list with the pattern added (unchanged copy if it is already in there). */
export function addExclude(list: string[] | undefined, pattern: string): string[] {
  const out = [...(list ?? [])];
  if (!hasExclude(out, pattern)) out.push(pattern);
  return out;
}

/** Returns the list without the single-entry pattern (comma separated entries are left alone). */
export function removeExclude(list: string[] | undefined, pattern: string): string[] {
  return (list ?? []).filter((e) => e !== pattern);
}
