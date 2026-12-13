// Turn rows into CSV text that Excel and Google Sheets can open.
// rows = [[cell, cell, ...], ...]   (the first row is usually the column titles)
export function toCsv(rows) {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          const text = String(cell ?? '');
          // cells with a comma, a quote or a new line go inside quotes
          return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
        })
        .join(',')
    )
    .join('\r\n');
}

// Download the rows as a file. The first character tells Excel the file is UTF-8.
export function downloadCsv(filename, rows) {
  const blob = new Blob(['\ufeff' + toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
