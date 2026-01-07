import { readFile } from 'fs/promises';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import type { FileAttachment } from '../types.js';

export async function processFile(
  filePath: string,
  originalName: string,
  mimeType: string
): Promise<Partial<FileAttachment>> {
  const buffer = await readFile(filePath);
  const base64 = buffer.toString('base64');

  // For images and PDFs that providers support natively, just return base64
  if (mimeType.startsWith('image/')) {
    return { base64 };
  }

  if (mimeType === 'application/pdf') {
    // Return base64 for native PDF support, but also extract text as fallback
    try {
      const pdfData = await pdf(buffer);
      return { base64, extractedText: pdfData.text };
    } catch (error) {
      console.error('PDF extraction error:', error);
      return { base64 };
    }
  }

  // For other file types, extract text
  const extractedText = await extractText(buffer, mimeType, originalName);
  return { extractedText };
}

async function extractText(
  buffer: Buffer,
  mimeType: string,
  fileName: string
): Promise<string> {
  try {
    // Word documents
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      fileName.endsWith('.docx')
    ) {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }

    // Excel spreadsheets
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
      mimeType === 'application/vnd.ms-excel' ||
      fileName.endsWith('.xlsx') ||
      fileName.endsWith('.xls')
    ) {
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      let text = '';

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        text += `--- Sheet: ${sheetName} ---\n`;
        text += XLSX.utils.sheet_to_csv(sheet);
        text += '\n\n';
      }

      return text;
    }

    // CSV files
    if (mimeType === 'text/csv' || fileName.endsWith('.csv')) {
      return buffer.toString('utf-8');
    }

    // Plain text files
    if (
      mimeType.startsWith('text/') ||
      mimeType === 'application/json' ||
      mimeType === 'application/xml'
    ) {
      return buffer.toString('utf-8');
    }

    // Old Word documents (.doc)
    if (
      mimeType === 'application/msword' ||
      fileName.endsWith('.doc')
    ) {
      // mammoth doesn't support .doc, return a message
      return '[Unable to extract text from .doc file. Please convert to .docx]';
    }

    return '[Unsupported file type for text extraction]';
  } catch (error) {
    console.error('Text extraction error:', error);
    return `[Error extracting text: ${error instanceof Error ? error.message : 'Unknown error'}]`;
  }
}

export function getSupportedMimeTypes(): string[] {
  return [
    // Images
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    // Documents
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    // Spreadsheets
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'text/csv',
    // Text
    'text/plain',
    'text/html',
    'text/css',
    'text/javascript',
    'application/json',
    'application/xml',
  ];
}

export function getFileExtensions(): string[] {
  return [
    '.jpg', '.jpeg', '.png', '.gif', '.webp',
    '.pdf',
    '.doc', '.docx',
    '.xls', '.xlsx', '.csv',
    '.txt', '.html', '.css', '.js', '.json', '.xml',
  ];
}
