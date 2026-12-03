// =====================================================================
// Simple obfuscation for AI API keys stored in SQLite.
// NOT cryptographically secure — only prevents casual shoulder-surfing.
// =====================================================================

const KEY = 'labspindle-ai-obfuscation-key';

export function obfuscate(plain: string): string {
  if (!plain) return '';
  const bytes = new TextEncoder().encode(plain);
  const keyBytes = new TextEncoder().encode(KEY);
  const xored = bytes.map((b, i) => b ^ keyBytes[i % keyBytes.length]);
  return btoa(String.fromCharCode(...xored));
}

export function deobfuscate(obfuscated: string): string {
  if (!obfuscated) return '';
  try {
    const xored = Uint8Array.from(atob(obfuscated), (c) => c.charCodeAt(0));
    const keyBytes = new TextEncoder().encode(KEY);
    const bytes = xored.map((b, i) => b ^ keyBytes[i % keyBytes.length]);
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}
