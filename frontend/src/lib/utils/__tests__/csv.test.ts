import { describe, it, expect } from 'vitest';
import { validateCsv, type CsvColumnDef } from '../csv';

const VIN_SCHEMA: CsvColumnDef[] = [
  { name: 'vin', required: true, desc: 'Vehicle VIN' },
  { name: 'make', required: false, desc: 'Make' },
  { name: 'year', required: false, desc: 'Year' },
  { name: 'state', required: false, desc: 'State' },
];

describe('validateCsv', () => {
  it('returns valid:false with error for empty string', () => {
    const result = validateCsv('', VIN_SCHEMA);
    expect(result.valid).toBe(false);
    expect(result.errors[0].message).toBe('File is empty');
    expect(result.rowCount).toBe(0);
  });

  it('returns valid:false for whitespace-only content', () => {
    const result = validateCsv('   \n   ', VIN_SCHEMA);
    expect(result.valid).toBe(false);
  });

  it('returns valid:true for well-formed CSV', () => {
    const csv = 'vin,make,year\n1FTFW1ET5EKF12345,Ford,2022';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.valid).toBe(true);
    expect(result.rowCount).toBe(1);
    expect(result.headers).toEqual(['vin', 'make', 'year']);
  });

  it('flags missing required column', () => {
    const csv = 'make,year\nFord,2022';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.valid).toBe(false);
    expect(result.errors[0].row).toBe(0);
    expect(result.errors[0].column).toBe('vin');
    expect(result.errors[0].message).toContain('"vin" is missing');
  });

  it('flags VIN with wrong length', () => {
    const csv = 'vin\n1FTFW'; // 5 chars, not 17
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.message.includes('17 characters'))).toBe(true);
    expect(result.errors.find((e) => e.column === 'vin')?.row).toBe(2);
  });

  it('accepts VIN with exactly 17 characters', () => {
    const csv = 'vin\n1FTFW1ET5EKF12345';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.errors.filter((e) => e.column === 'vin')).toHaveLength(0);
  });

  it('flags year outside 1990-2030 range', () => {
    const csv = 'vin,year\n1FTFW1ET5EKF12345,1985';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.errors.some((e) => e.column === 'year')).toBe(true);
  });

  it('flags year with non-digit characters', () => {
    const csv = 'vin,year\n1FTFW1ET5EKF12345,20xx';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.errors.some((e) => e.column === 'year')).toBe(true);
  });

  it('accepts valid year in range', () => {
    const csv = 'vin,year\n1FTFW1ET5EKF12345,2024';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.errors.filter((e) => e.column === 'year')).toHaveLength(0);
  });

  it('flags state code longer than 2 letters', () => {
    const csv = 'vin,state\n1FTFW1ET5EKF12345,CAL';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.errors.some((e) => e.column === 'state')).toBe(true);
  });

  it('accepts 2-letter state code', () => {
    const csv = 'vin,state\n1FTFW1ET5EKF12345,CA';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.errors.filter((e) => e.column === 'state')).toHaveLength(0);
  });

  it('calls custom validate function and includes its error message', () => {
    const schema: CsvColumnDef[] = [
      {
        name: 'vin', required: true, desc: 'VIN',
        validate: (v) => v.startsWith('BAD') ? 'Custom VIN error' : null,
      },
    ];
    // 17-char VIN starting with BAD — passes length check, triggers custom validator
    const csv = 'vin\nBAD00000000000001';
    const result = validateCsv(csv, schema);
    expect(result.errors.some((e) => e.message === 'Custom VIN error')).toBe(true);
  });

  it('preview contains at most 5 rows', () => {
    const header = 'vin';
    const rows = Array.from({ length: 10 }, (_, i) => `1FTFW1ET5EKF1234${i}`).join('\n');
    const result = validateCsv(`${header}\n${rows}`, VIN_SCHEMA);
    expect(result.preview.length).toBeLessThanOrEqual(5);
  });

  it('strips quotes from headers', () => {
    const csv = '"vin","make"\n1FTFW1ET5EKF12345,Ford';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.headers).toEqual(['vin', 'make']);
  });

  it('lowercases headers', () => {
    const csv = 'VIN,MAKE\n1FTFW1ET5EKF12345,Ford';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.headers).toEqual(['vin', 'make']);
  });

  it('caps errors at 50 entries', () => {
    // 60 rows with bad VINs
    const header = 'vin';
    const rows = Array.from({ length: 60 }, (_, i) => `SHORT${i}`).join('\n');
    const result = validateCsv(`${header}\n${rows}`, VIN_SCHEMA);
    expect(result.errors.length).toBeLessThanOrEqual(50);
  });

  it('returns correct rowCount for multi-row CSV', () => {
    const csv = 'vin\n1FTFW1ET5EKF12345\n2HGFB2F57DH504985\n3VWFE21C04M000001';
    const result = validateCsv(csv, VIN_SCHEMA);
    expect(result.rowCount).toBe(3);
  });
});
