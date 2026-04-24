'use client';

import { useState, useCallback } from 'react';
import { Upload, Download, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/layout';
import { Card, Button, Badge } from '@/components/ui';
import { downloadCsvTemplate, validateCsv, type CsvColumnDef, type CsvValidationResult } from '@/lib/utils/csv';

const csvColumns: CsvColumnDef[] = [
  { name: 'vin', required: true, desc: 'Vehicle Identification Number (17 chars)' },
  { name: 'make', required: true, desc: 'Vehicle manufacturer (e.g. Freightliner)' },
  { name: 'model', required: true, desc: 'Vehicle model (e.g. Cascadia)' },
  { name: 'year', required: true, desc: 'Model year (4 digits)' },
  { name: 'location_address', required: true, desc: 'Street address where vehicle is located' },
  { name: 'location_city', required: true, desc: 'City' },
  { name: 'location_state', required: true, desc: 'State (2-letter code, e.g. CA)' },
  { name: 'location_zip', required: true, desc: 'ZIP code' },
  { name: 'fleet_number', required: false, desc: 'Your internal fleet / asset identifier' },
  { name: 'location_contact_name', required: false, desc: 'Point of contact at the vehicle location' },
  { name: 'location_contact_phone', required: false, desc: 'Contact phone number at location' },
  { name: 'uninstall_required', required: false, desc: 'yes/no — whether an existing device needs removal first' },
  { name: 'color', required: false, desc: 'Vehicle color' },
  { name: 'notes', required: false, desc: 'Any additional information for the installation team' },
];

export default function CustomerUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ imported: number } | null>(null);
  const [validation, setValidation] = useState<CsvValidationResult | null>(null);

  const handleFileChange = useCallback(async (selectedFile: File | null) => {
    setFile(selectedFile);
    setValidation(null);
    if (!selectedFile) return;

    // Read and validate the file
    const text = await selectedFile.text();
    const result = validateCsv(text, csvColumns);
    setValidation(result);
  }, []);

  const handleUpload = async () => {
    if (!file || (validation && !validation.valid)) return;
    setUploading(true);
    // Mock upload
    await new Promise((r) => setTimeout(r, 1500));
    setResult({ imported: validation?.rowCount ?? 0 });
    setUploading(false);
  };

  const handleDownloadTemplate = () => {
    downloadCsvTemplate(csvColumns, 'vehicle-upload-template.csv');
  };

  return (
    <div>
      <PageHeader
        title="Upload Vehicles"
        description="Submit your vehicle fleet data for installation scheduling"
        action={
          <Button variant="secondary" size="sm" onClick={handleDownloadTemplate}>
            <Download className="w-3.5 h-3.5" /> Download Template
          </Button>
        }
      />

      {result ? (
        <Card className="text-center py-12">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-100 mb-2">Upload Successful</h3>
          <p className="text-sm text-gray-400 mb-6">{result.imported} vehicles have been imported and queued for review.</p>
          <Button onClick={() => { setResult(null); setFile(null); setValidation(null); }}>Upload Another File</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload area */}
          <div className="space-y-4">
            <Card>
              <h3 className="text-base font-semibold text-gray-100 mb-4">Upload CSV File</h3>
              <div className="border-2 border-dashed border-bg-border rounded-card p-8 text-center mb-4">
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="hidden"
                  id="vehicle-csv"
                />
                <label htmlFor="vehicle-csv" className="cursor-pointer">
                  <Upload className="w-10 h-10 text-gray-500 mx-auto mb-3" />
                  <p className="text-sm text-gray-300">{file ? file.name : 'Click to select a CSV file'}</p>
                  <p className="text-xs text-gray-500 mt-1">CSV files only, max 10MB</p>
                </label>
              </div>

              {/* Validation results */}
              {validation && (
                <div className="space-y-3">
                  {validation.valid ? (
                    <div className="flex items-center gap-2 p-3 bg-success-muted rounded-button text-success text-sm">
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                      <span>Validation passed — {validation.rowCount} row{validation.rowCount !== 1 ? 's' : ''} ready to upload</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 p-3 bg-error-muted rounded-button text-error text-sm">
                        <XCircle className="w-4 h-4 flex-shrink-0" />
                        <span>{validation.errors.length} validation error{validation.errors.length !== 1 ? 's' : ''} found</span>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1">
                        {validation.errors.map((err, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs text-gray-400 px-2">
                            <AlertTriangle className="w-3 h-3 text-warning flex-shrink-0 mt-0.5" />
                            <span>Row {err.row}, <span className="font-mono text-gray-300">{err.column}</span>: {err.message}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Data preview */}
                  {validation.preview.length > 0 && (
                    <div>
                      <p className="text-xs text-gray-500 mb-2">Preview (first {validation.preview.length} rows)</p>
                      <div className="overflow-x-auto rounded-button border border-bg-border">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-bg-elevated">
                              {validation.headers.map((h) => (
                                <th key={h} className="px-2 py-1.5 text-left text-gray-400 font-medium">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {validation.preview.map((row, ri) => (
                              <tr key={ri} className="border-t border-bg-border/50">
                                {row.map((cell, ci) => (
                                  <td key={ci} className="px-2 py-1 text-gray-300 whitespace-nowrap">{cell || '—'}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <Button
                loading={uploading}
                disabled={!file || (validation !== null && !validation.valid)}
                onClick={handleUpload}
                className="w-full mt-4"
              >
                <Upload className="w-4 h-4" /> Upload & Process
              </Button>
            </Card>
          </div>

          {/* Column reference */}
          <Card>
            <h3 className="text-base font-semibold text-gray-100 mb-4">CSV Column Reference</h3>
            <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
              {csvColumns.map((col) => (
                <div key={col.name} className="flex items-start gap-2 py-1.5 px-2 rounded hover:bg-bg-elevated transition-colors">
                  <code className="text-xs font-mono text-violet-400 w-40 flex-shrink-0">{col.name}</code>
                  <span className="text-xs text-gray-400 flex-1">{col.desc}</span>
                  {col.required && <Badge variant="error" className="text-[10px]">required</Badge>}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
