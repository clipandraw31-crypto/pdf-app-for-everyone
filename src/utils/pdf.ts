/**
 * Builds a minimal, standards-compliant single-page PDF document data URL
 * so sample PDF attachments can be previewed and downloaded offline with zero external requests.
 */
export function buildSamplePdfDataUrl(title: string, lines: string[]): string {
  const escapePdfText = (value: string) =>
    value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const contentOps: string[] = [
    'BT',
    '/F1 18 Tf',
    '56 756 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 10 Tf',
    '0 -22 Td',
    '(Folium Offline Architecture Reference) Tj',
    '0 -24 Td',
    '/F1 11 Tf',
  ];

  lines.forEach((line, idx) => {
    const dy = idx === 0 ? 0 : -17;
    if (dy !== 0) contentOps.push(`0 ${dy} Td`);
    contentOps.push(`(${escapePdfText(line)}) Tj`);
  });
  contentOps.push('ET');

  const stream = contentOps.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return `data:application/pdf;base64,${btoa(pdf)}`;
}
