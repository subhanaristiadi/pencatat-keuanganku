import type { Transaction } from "./types";

export type MonthlyReportInput = {
  month: string;
  openingBalance: number;
  income: number;
  expense: number;
  balance: number;
  transactions: Transaction[];
};

export type SpreadsheetFile = {
  name: string;
  content: string;
};

type CellValue = string | number;

type ReportCell = {
  value?: CellValue;
  style?: number;
};

type ReportRow = {
  cells: ReportCell[];
  height?: number;
};

type ReportSheet = {
  rows: ReportRow[];
  columnWidths: number[];
  merges: string[];
};

/** Indices into cellXfs in the styles.xml part. */
const STYLE = {
  title: 1,
  subtitle: 2,
  section: 3,
  header: 4,
  text: 5,
  center: 6,
  number: 7,
} as const;

const REPORT_COLUMN_COUNT = 5;
const REPORT_COLUMN_WIDTHS = [22, 18, 18, 34, 14];

const monthFormatter = new Intl.DateTimeFormat("id-ID", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function columnName(index: number): string {
  let name = "";
  let value = index + 1;
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

function mergedRow(text: string, style: number, height: number): ReportRow {
  return {
    height,
    cells: Array.from({ length: REPORT_COLUMN_COUNT }, (_, index) => ({
      value: index === 0 ? text : undefined,
      style,
    })),
  };
}

function summaryRow(label: string, value: number): ReportRow {
  return {
    cells: [
      { value: label, style: STYLE.text },
      { value, style: STYLE.number },
    ],
  };
}

export function buildReportSheet(input: MonthlyReportInput): ReportSheet {
  const [year, monthNumber] = input.month.split("-").map(Number);
  const monthDate = new Date(Date.UTC(year, monthNumber - 1, 1));
  const monthLabel = monthFormatter.format(monthDate);

  const rows: ReportRow[] = [
    mergedRow("Laporan Keuangan Bulanan", STYLE.title, 26),
    mergedRow(`Bulan ${monthLabel}`, STYLE.subtitle, 20),
    { cells: [] },
    {
      cells: [
        { value: "RINGKASAN", style: STYLE.header },
        { value: "Jumlah (Rp)", style: STYLE.header },
      ],
    },
    summaryRow("Saldo awal", input.openingBalance),
    summaryRow("Total pemasukan", input.income),
    summaryRow("Total pengeluaran", input.expense),
    summaryRow("Saldo akhir", input.balance),
    { cells: [] },
    mergedRow("DAFTAR TRANSAKSI", STYLE.section, 20),
    {
      cells: ["Tanggal", "Tipe", "Jumlah (Rp)", "Deskripsi", "Kategori"].map(
        (value) => ({ value, style: STYLE.header })
      ),
    },
    ...input.transactions.map(
      (item): ReportRow => ({
        cells: [
          { value: item.tanggal, style: STYLE.center },
          { value: item.tipe, style: STYLE.center },
          { value: Number(item.jumlah), style: STYLE.number },
          { value: item.deskripsi, style: STYLE.text },
          { value: item.kategori, style: STYLE.center },
        ],
      })
    ),
  ];

  return {
    rows,
    columnWidths: [...REPORT_COLUMN_WIDTHS],
    merges: ["A1:E1", "A2:E2", "A10:E10"],
  };
}

function makeWorksheet(sheet: ReportSheet): string {
  const sheetRows = sheet.rows
    .map((row, rowIndex) => {
      const rowNumber = rowIndex + 1;
      const cells = row.cells
        .map((cell, columnIndex) => {
          const reference = `${columnName(columnIndex)}${rowNumber}`;
          const styleAttribute = cell.style ? ` s="${cell.style}"` : "";
          const value = cell.value;

          if (value === undefined || value === "") {
            return styleAttribute ? `<c r="${reference}"${styleAttribute}/>` : "";
          }

          if (typeof value === "number" && Number.isFinite(value)) {
            return `<c r="${reference}"${styleAttribute}><v>${value}</v></c>`;
          }

          // Excel interprets these as ordinary inline strings, not formulas.
          return `<c r="${reference}"${styleAttribute} t="inlineStr"><is><t xml:space="preserve">${xmlEscape(String(value))}</t></is></c>`;
        })
        .join("");
      const heightAttribute = row.height
        ? ` ht="${row.height}" customHeight="1"`
        : "";
      return `<row r="${rowNumber}"${heightAttribute}>${cells}</row>`;
    })
    .join("");

  const columns = sheet.columnWidths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
    )
    .join("");

  const merges = sheet.merges.length
    ? `<mergeCells count="${sheet.merges.length}">${sheet.merges
        .map((reference) => `<mergeCell ref="${reference}"/>`)
        .join("")}</mergeCells>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="15"/>
  <cols>${columns}</cols>
  <sheetData>${sheetRows}</sheetData>
  ${merges}
  <pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
</worksheet>`;
}

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0"/>
  </numFmts>
  <fonts count="4">
    <font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="16"/><name val="Calibri"/><family val="2"/></font>
    <font><b/><sz val="13"/><name val="Calibri"/><family val="2"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FF7F7F7F"/></left>
      <right style="thin"><color rgb="FF7F7F7F"/></right>
      <top style="thin"><color rgb="FF7F7F7F"/></top>
      <bottom style="thin"><color rgb="FF7F7F7F"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="8">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createXlsx(files: SpreadsheetFile[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  const write16 = (view: DataView, offset: number, value: number) =>
    view.setUint16(offset, value, true);
  const write32 = (view: DataView, offset: number, value: number) =>
    view.setUint32(offset, value >>> 0, true);

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const checksum = crc32(data);
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(localHeader.buffer);
    write32(localView, 0, 0x04034b50);
    write16(localView, 4, 20);
    write16(localView, 6, 0x0800);
    write16(localView, 8, 0);
    write16(localView, 10, 0);
    write16(localView, 12, 0);
    write32(localView, 14, checksum);
    write32(localView, 18, data.length);
    write32(localView, 22, data.length);
    write16(localView, 26, nameBytes.length);
    write16(localView, 28, 0);
    localHeader.set(nameBytes, 30);
    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(centralHeader.buffer);
    write32(centralView, 0, 0x02014b50);
    write16(centralView, 4, 20);
    write16(centralView, 6, 20);
    write16(centralView, 8, 0x0800);
    write16(centralView, 10, 0);
    write16(centralView, 12, 0);
    write16(centralView, 14, 0);
    write32(centralView, 16, checksum);
    write32(centralView, 20, data.length);
    write32(centralView, 24, data.length);
    write16(centralView, 28, nameBytes.length);
    write16(centralView, 30, 0);
    write16(centralView, 32, 0);
    write16(centralView, 34, 0);
    write16(centralView, 36, 0);
    write32(centralView, 38, 0);
    write32(centralView, 42, localOffset);
    centralHeader.set(nameBytes, 46);
    centralParts.push(centralHeader);
    localOffset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  write32(endView, 0, 0x06054b50);
  write16(endView, 4, 0);
  write16(endView, 6, 0);
  write16(endView, 8, files.length);
  write16(endView, 10, files.length);
  write32(endView, 12, centralSize);
  write32(endView, 16, localOffset);
  write16(endView, 20, 0);

  // Concatenate into one owned ArrayBuffer so BlobPart stays compatible with
  // TypeScript's stricter ArrayBuffer typing.
  const parts = [...localParts, ...centralParts, end];
  const totalSize = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalSize);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }

  return new Blob([output.buffer as ArrayBuffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

export function buildMonthlyReportFiles(
  input: MonthlyReportInput
): SpreadsheetFile[] {
  const sheet = buildReportSheet(input);

  return [
    {
      name: "[Content_Types].xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    },
    {
      name: "_rels/.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Laporan Bulanan" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    },
    {
      name: "xl/styles.xml",
      content: STYLES_XML,
    },
    {
      name: "xl/worksheets/sheet1.xml",
      content: makeWorksheet(sheet),
    },
  ];
}

export function buildMonthlyReportXlsx(input: MonthlyReportInput): Blob {
  return createXlsx(buildMonthlyReportFiles(input));
}
