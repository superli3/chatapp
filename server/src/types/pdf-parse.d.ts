declare module 'pdf-parse' {
  interface PDFData {
    text: string;
    numpages: number;
    numrender: number;
    info: {
      Title?: string;
      Author?: string;
      Subject?: string;
      Keywords?: string;
      Creator?: string;
      Producer?: string;
      CreationDate?: string;
      ModDate?: string;
    };
    metadata: Record<string, unknown> | null;
    version: string;
  }

  function pdf(dataBuffer: Buffer | ArrayBuffer): Promise<PDFData>;
  export = pdf;
}
