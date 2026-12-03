// =====================================================================
// Path utilities for BoxOffice file operations.
// =====================================================================

/**
 * Normalize a path returned by the native save dialog.
 *
 * On macOS, if the user types an absolute POSIX path (e.g. `/tmp/foo/bar.docx`)
 * into the save dialog's filename field, the dialog treats it as a literal
 * filename and converts every `/` into a `:`. The returned path then looks
 * like `<current-dir>/:tmp:foo:bar.docx`. This function detects that pattern
 * and restores the intended absolute path.
 *
 * Rules:
 * - If the basename contains no colons, return the path unchanged.
 * - If replacing colons with slashes in the basename produces an absolute
 *   POSIX path (starts with `/`), return that path.
 * - Otherwise return the original path unchanged.
 */
export function normalizeSavePath(path: string): string {
  if (!path) return path;

  // Split into directory and basename. The corruption only affects the
  // basename (the part the user typed); the directory is supplied by the
  // dialog and never contains the injected colons.
  const lastSlash = path.lastIndexOf('/');
  if (lastSlash === -1) return path;

  const basename = path.slice(lastSlash + 1);

  if (!basename.includes(':')) return path;

  const restored = basename.replace(/:/g, '/');
  // Only treat it as a corrupted absolute path if the restored basename
  // itself is an absolute path (starts with `/`). This avoids mangling
  // legitimate filenames that happen to contain colons.
  if (restored.startsWith('/')) {
    return restored;
  }

  return path;
}
