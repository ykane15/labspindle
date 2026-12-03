// =====================================================================
// BoxOffice Slides — PDF export
// =====================================================================

import { safeFileName } from '../utils';

export async function slidesToPdfBlob(
  container: HTMLElement,
  title: string
): Promise<{ blob: Blob; filename: string }> {
  const html2pdf = (await import('html2pdf.js')).default;
  const filename = `${safeFileName(title)}.pdf`;

  // Disable transitions and element animations during PDF capture
  container.querySelectorAll('[class*="slide-transition"], [class*="animation-"]').forEach((node) => {
    const el = node as HTMLElement;
    el.style.animation = 'none';
    el.style.opacity = '1';
    el.style.transform = 'none';
  });

  const blob: Blob = await html2pdf()
    .set({
      margin: 10,
      filename,
      image: { type: 'jpeg', quality: 0.95 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' },
    })
    .from(container)
    .outputPdf('blob');

  return { blob, filename };
}
