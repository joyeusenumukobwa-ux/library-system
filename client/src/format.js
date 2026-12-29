/** The API sends 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS'; only the day is shown. */
export function formatDate(value) {
  if (!value) return '—';
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const formatNumber = (n) => Number(n).toLocaleString('en');
export const plural = (n, word) => `${formatNumber(n)} ${word}${Number(n) === 1 ? '' : 's'}`;
export const sourceName = { purchased: 'Purchased', donated: 'Donated' };
export const roleName = { admin: 'Administrator', librarian: 'Librarian' };

function csvCell(value) {
  let text = String(value ?? '');
  // Stops spreadsheets from running text as a formula. Phone numbers such as +234 800 are left alone.
  if (/^[=@\t\r]/.test(text) || (/^[+-]/.test(text) && !/^[+-][\d\s()-]+$/.test(text))) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function downloadCsv(filename, columns, rows) {
  const lines = [columns.map((c) => c.label), ...rows.map((row) => columns.map((c) => (c.text ? c.text(row) : row[c.key])))];
  const csv = `\uFEFF${lines.map((line) => line.map(csvCell).join(',')).join('\r\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
