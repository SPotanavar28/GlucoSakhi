import { GlucoseReading } from '../types/glucosakhi';
import { validateAndSanitizeReading } from './storage';

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportReadingsToCsv(readings: GlucoseReading[]): string {
  const header = ['id', 'date', 'time', 'glucose_mgdl', 'context', 'notes', 'timestamp'];
  const lines = [header.join(',')];
  const sorted = [...readings].sort((a, b) => a.timestamp - b.timestamp);

  for (const r of sorted) {
    lines.push(
      [
        escapeCsvCell(r.id),
        escapeCsvCell(r.date),
        escapeCsvCell(r.time),
        escapeCsvCell(r.glucose_mgdl),
        escapeCsvCell(r.context),
        escapeCsvCell(r.notes),
        escapeCsvCell(r.timestamp),
      ].join(',')
    );
  }
  return lines.join('\n');
}

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function importReadingsFromCsv(csvText: string): {
  readings: GlucoseReading[];
  skippedRows: number;
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one reading.');
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idxOf = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const idIdx = idxOf(['id']);
  const dateIdx = idxOf(['date']);
  const timeIdx = idxOf(['time']);
  const valIdx = idxOf(['glucose_mgdl', 'glucose', 'value']);
  const ctxIdx = idxOf(['context', 'reading_context']);
  const notesIdx = idxOf(['notes']);
  const tsIdx = idxOf(['timestamp']);

  if (dateIdx === -1 || valIdx === -1) {
    throw new Error('CSV header must include at least "date" and "glucose_mgdl" columns.');
  }

  const imported: GlucoseReading[] = [];
  let skippedRows = 0;

  for (let i = 1; i < lines.length; i++) {
    const row = splitCsvLine(lines[i]);
    const candidate = validateAndSanitizeReading({
      id: idIdx >= 0 ? row[idIdx] : undefined,
      date: row[dateIdx],
      time: timeIdx >= 0 && row[timeIdx] ? row[timeIdx] : '08:00',
      glucose_mgdl: Number(row[valIdx]),
      context: ctxIdx >= 0 ? row[ctxIdx] : 'Other',
      notes: notesIdx >= 0 ? row[notesIdx] : '',
      timestamp: tsIdx >= 0 && row[tsIdx] ? Number(row[tsIdx]) : undefined,
    });
    if (candidate) {
      imported.push(candidate);
    } else {
      skippedRows++;
    }
  }

  if (imported.length === 0 && skippedRows > 0) {
    throw new Error(
      'No valid readings found in CSV. Ensure dates use YYYY-MM-DD, times use HH:MM, and glucose_mgdl values are positive numbers.'
    );
  }

  return { readings: imported, skippedRows };
}
