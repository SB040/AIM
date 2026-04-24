/**
 * CSV template download and validation utilities.
 */

export interface CsvColumnDef {
  name: string;
  required: boolean;
  desc: string;
  validate?: (value: string) => string | null; // returns error message or null
}

/** Generate and download a CSV template file. */
export function downloadCsvTemplate(columns: CsvColumnDef[], filename: string) {
  const header = columns.map((c) => c.name).join(',');
  const example = columns.map((c) => {
    // Generate a placeholder example
    if (c.name === 'vin') return '1FTFW1ET5EKF12345';
    if (c.name === 'make') return 'Freightliner';
    if (c.name === 'model') return 'Cascadia';
    if (c.name === 'year') return '2024';
    if (c.name.includes('state')) return 'CA';
    if (c.name.includes('zip')) return '90012';
    if (c.name.includes('phone')) return '(555) 555-0100';
    if (c.name.includes('email')) return 'contact@example.com';
    if (c.name === 'uninstall_required') return 'no';
    return '';
  }).join(',');
  const csv = `${header}\n${example}\n`;
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface CsvValidationError {
  row: number;
  column: string;
  message: string;
}

export interface CsvValidationResult {
  valid: boolean;
  headers: string[];
  rowCount: number;
  errors: CsvValidationError[];
  preview: string[][]; // first 5 rows
}

/** Parse and validate a CSV string against a column schema. */
export function validateCsv(content: string, schema: CsvColumnDef[]): CsvValidationResult {
  const lines = content.trim().split('\n').map((l) => l.trim()).filter(Boolean);
  const errors: CsvValidationError[] = [];

  if (lines.length === 0) {
    return { valid: false, headers: [], rowCount: 0, errors: [{ row: 0, column: '', message: 'File is empty' }], preview: [] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase().replace(/"/g, ''));

  // Check required columns exist
  const requiredCols = schema.filter((c) => c.required);
  for (const col of requiredCols) {
    if (!headers.includes(col.name)) {
      errors.push({ row: 0, column: col.name, message: `Required column "${col.name}" is missing` });
    }
  }

  // Parse data rows
  const dataRows = lines.slice(1);
  const preview: string[][] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const values = dataRows[i].split(',').map((v) => v.trim().replace(/"/g, ''));
    if (i < 5) preview.push(values);

    // Validate each cell against schema
    for (const col of schema) {
      const colIdx = headers.indexOf(col.name);
      if (colIdx === -1) continue;
      const value = values[colIdx] ?? '';

      if (col.required && !value) {
        errors.push({ row: i + 2, column: col.name, message: `"${col.name}" is required` });
      }

      // Built-in validations
      if (value && col.name === 'vin' && value.length !== 17) {
        errors.push({ row: i + 2, column: col.name, message: `VIN must be exactly 17 characters (got ${value.length})` });
      }
      if (value && col.name === 'year' && (!/^\d{4}$/.test(value) || +value < 1990 || +value > 2030)) {
        errors.push({ row: i + 2, column: col.name, message: `Year must be a 4-digit number between 1990-2030` });
      }
      if (value && col.name.includes('state') && !/^[A-Z]{2}$/i.test(value)) {
        errors.push({ row: i + 2, column: col.name, message: `State must be a 2-letter code` });
      }

      if (value && col.validate) {
        const err = col.validate(value);
        if (err) errors.push({ row: i + 2, column: col.name, message: err });
      }
    }

    // Cap errors to avoid overwhelming the UI
    if (errors.length > 50) break;
  }

  return {
    valid: errors.length === 0,
    headers,
    rowCount: dataRows.length,
    errors: errors.slice(0, 50),
    preview,
  };
}
