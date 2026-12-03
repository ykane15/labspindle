// =====================================================================
// BoxOffice — Cross-tool clipboard bridge
// =====================================================================

export type LabSpindleObjectType = 'chart' | 'table' | 'slide' | 'image';

interface LabSpindleObject {
  type: LabSpindleObjectType;
  payload: object;
}

const MIME_PREFIX = 'application/x-labspindle-';

function mimeTypeFor(type: LabSpindleObjectType): string {
  return `${MIME_PREFIX}${type}`;
}

function fallbackPlain(type: LabSpindleObjectType, payload: object): string {
  const p = payload as Record<string, unknown>;
  if (typeof p.title === 'string' && p.title) return `[LabSpindle ${type}] ${p.title}`;
  if (typeof p.src === 'string' && p.src) return p.src;
  return JSON.stringify({ type, payload });
}

function fallbackHtml(type: LabSpindleObjectType, payload: object): string | undefined {
  const p = payload as Record<string, unknown>;
  if ((type === 'chart' || type === 'image') && typeof p.src === 'string') {
    return `<img src="${p.src}" alt="${p.title || type}" />`;
  }
  if (type === 'table') {
    const data = Array.isArray(p.data) ? p.data : [];
    const rows = data
      .map((row: unknown) => {
        const cells = Array.isArray(row) ? row : [];
        return `<tr>${cells.map((c: unknown) => `<td>${String(c ?? '')}</td>`).join('')}</tr>`;
      })
      .join('');
    return `<table>${rows}</table>`;
  }
  if (type === 'slide') {
    if (typeof p.html === 'string') return p.html;
    return `<div>${fallbackPlain(type, payload)}</div>`;
  }
  return undefined;
}

/**
 * Write a LabSpindle object to the clipboard in a custom MIME type, plus
 * plain text and HTML fallbacks when they make sense.
 */
export async function copyLabSpindleObject(
  type: LabSpindleObjectType,
  payload: object,
): Promise<void> {
  const envelope = JSON.stringify({ type, payload });
  const plain = fallbackPlain(type, payload);
  const html = fallbackHtml(type, payload);

  try {
    const items: Record<string, Blob> = {
      [mimeTypeFor(type)]: new Blob([envelope], { type: mimeTypeFor(type) }),
    };
    items['text/plain'] = new Blob([plain], { type: 'text/plain' });
    if (html) {
      items['text/html'] = new Blob([html], { type: 'text/html' });
    }
    await navigator.clipboard.write([new ClipboardItem(items)]);
    return;
  } catch {
    // Some browsers (or insecure contexts) don't support rich clipboard writes.
    // Fall back to plain text so the user still has something usable.
  }
  await navigator.clipboard.writeText(plain);
}

/**
 * Read a LabSpindle object from a paste event's DataTransfer.
 * Falls back to text/plain (JSON/table) or text/html when no custom type exists.
 */
export function readLabSpindleObject(
  clipboardData: DataTransfer,
): { type: LabSpindleObjectType; payload: object } | null {
  for (const t of clipboardData.types) {
    if (t.startsWith(MIME_PREFIX)) {
      const raw = clipboardData.getData(t);
      try {
        const parsed = JSON.parse(raw) as LabSpindleObject;
        if (parsed && typeof parsed === 'object' && parsed.type && parsed.payload) {
          return { type: parsed.type, payload: parsed.payload };
        }
      } catch {
        // ignore malformed payload
      }
    }
  }

  const plain = clipboardData.getData('text/plain');
  if (plain) {
    if (plain.startsWith('data:image/')) {
      return { type: 'image', payload: { src: plain } };
    }
    try {
      const parsed = JSON.parse(plain) as LabSpindleObject;
      if (parsed && typeof parsed === 'object' && parsed.type && parsed.payload) {
        return { type: parsed.type, payload: parsed.payload };
      }
      if (Array.isArray(parsed)) {
        return { type: 'table', payload: { data: parsed } };
      }
    } catch {
      // not JSON — treat as a simple table
    }
    const rows = plain
      .split(/\r?\n/)
      .filter((line) => line.trim())
      .map((line) => line.split('\t'));
    if (rows.length > 0) {
      return { type: 'table', payload: { data: rows } };
    }
  }

  const html = clipboardData.getData('text/html');
  if (html) {
    return { type: 'slide', payload: { html } };
  }

  return null;
}

/** Plain text helper. */
export async function copyToClipboard(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}

/**
 * Read the async clipboard for a LabSpindle object (used by button-triggered
 * paste when no DataTransfer is available).
 */
export async function readLabSpindleClipboardItems(): Promise<{
  type: LabSpindleObjectType;
  payload: object;
} | null> {
  if (!navigator.clipboard.read) return null;
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      for (const type of item.types) {
        if (type.startsWith(MIME_PREFIX)) {
          const blob = await item.getType(type);
          const raw = await blob.text();
          try {
            const parsed = JSON.parse(raw) as LabSpindleObject;
            if (parsed && typeof parsed === 'object' && parsed.type && parsed.payload) {
              return { type: parsed.type, payload: parsed.payload };
            }
          } catch {
            // ignore malformed payload
          }
        }
      }
    }
  } catch {
    // ignore permission errors
  }
  return null;
}
