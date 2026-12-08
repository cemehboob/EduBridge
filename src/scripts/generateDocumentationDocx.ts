import fs from 'fs';
import path from 'path';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  AlignmentType,
  Header,
  Footer
} from 'docx';

function parseInlineRuns(text: string, isCode = false): TextRun[] {
  if (isCode) {
    return [new TextRun({ text, font: 'Courier New', size: 19, color: '1E293B' })];
  }
  const runs: TextRun[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**')) {
      runs.push(new TextRun({ text: part.slice(2, -2), bold: true, size: 22, font: 'Calibri' }));
    } else if (part.startsWith('`') && part.endsWith('`')) {
      runs.push(new TextRun({ text: part.slice(1, -1), font: 'Courier New', size: 20, color: '4338CA' }));
    } else {
      // Strip markdown links [label](url) -> label (url)
      const cleaned = part.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');
      runs.push(new TextRun({ text: cleaned, size: 22, font: 'Calibri' }));
    }
  }
  return runs.length > 0 ? runs : [new TextRun({ text: '', size: 22, font: 'Calibri' })];
}

function buildTable(rows: string[][]): Table {
  const tableRows = rows.map((cells, rIdx) =>
    new TableRow({
      children: cells.map((cellText) =>
        new TableCell({
          shading: rIdx === 0 ? { fill: 'EEF2FF' } : undefined,
          borders: {
            top: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            bottom: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            left: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' },
            right: { style: BorderStyle.SINGLE, size: 1, color: 'CBD5E1' }
          },
          children: [
            new Paragraph({
              spacing: { before: 60, after: 60 },
              children: parseInlineRuns(cellText.trim())
            })
          ]
        })
      )
    })
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: tableRows
  });
}

function markdownToDocxChildren(md: string): Array<Paragraph | Table> {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const children: Array<Paragraph | Table> = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];
  let tableRows: string[][] = [];

  const flushCode = () => {
    if (codeLines.length === 0) return;
    for (const cl of codeLines) {
      children.push(
        new Paragraph({
          spacing: { before: 20, after: 20 },
          shading: { fill: 'F8FAFC' },
          children: parseInlineRuns(cl || ' ', true)
        })
      );
    }
    codeLines = [];
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    children.push(buildTable(tableRows));
    children.push(new Paragraph({ text: '', spacing: { after: 120 } }));
    tableRows = [];
  };

  for (const rawLine of lines) {
    const line = rawLine;
    if (line.trim().startsWith('```')) {
      flushTable();
      if (inCodeBlock) {
        flushCode();
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|');
      const isSeparator = cells.every((c) => /^[:\-\s]+$/.test(c));
      if (!isSeparator) {
        tableRows.push(cells);
      }
      continue;
    } else {
      flushTable();
    }

    if (!trimmed) {
      children.push(new Paragraph({ text: '', spacing: { after: 80 } }));
      continue;
    }

    if (trimmed === '---') {
      children.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'CBD5E1' } },
          spacing: { before: 80, after: 120 }
        })
      );
      continue;
    }

    if (trimmed.startsWith('# ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.TITLE,
          spacing: { before: 120, after: 160 },
          children: [new TextRun({ text: trimmed.slice(2), bold: true, size: 36, color: '1E1B4B', font: 'Calibri' })]
        })
      );
    } else if (trimmed.startsWith('## ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 220, after: 100 },
          children: [new TextRun({ text: trimmed.slice(3), bold: true, size: 28, color: '312E81', font: 'Calibri' })]
        })
      );
    } else if (trimmed.startsWith('### ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 160, after: 80 },
          children: [new TextRun({ text: trimmed.slice(4), bold: true, size: 24, color: '4338CA', font: 'Calibri' })]
        })
      );
    } else if (trimmed.startsWith('- ') || /^\d+\.\s/.test(trimmed)) {
      const cleanBullet = trimmed.replace(/^-\s+/, '').replace(/^\d+\.\s+/, '');
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { before: 40, after: 40 },
          children: parseInlineRuns(cleanBullet)
        })
      );
    } else {
      children.push(
        new Paragraph({
          spacing: { before: 40, after: 80 },
          children: parseInlineRuns(trimmed)
        })
      );
    }
  }

  flushCode();
  flushTable();
  return children;
}

async function convertFolder(dirPath: string) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  let count = 0;
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      count += await convertFolder(fullPath);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const md = fs.readFileSync(fullPath, 'utf8');
      const titleLine = md.split('\n').find((l) => l.startsWith('# '))?.slice(2) || entry.name.replace('.md', '');
      const doc = new Document({
        sections: [
          {
            headers: {
              default: new Header({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [new TextRun({ text: `EduBridge Enterprise Documentation — ${titleLine}`, size: 16, color: '64748B', font: 'Calibri' })]
                  })
                ]
              })
            },
            footers: {
              default: new Footer({
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: 'EduBridge Platform (https://helpandeducate.com) • Confidential Technical & Governance Document', size: 16, color: '64748B', font: 'Calibri' })]
                  })
                ]
              })
            },
            children: markdownToDocxChildren(md)
          }
        ]
      });
      const outPath = fullPath.replace(/\.md$/, '.docx');
      const buf = await Packer.toBuffer(doc);
      fs.writeFileSync(outPath, buf);
      fs.unlinkSync(fullPath);
      count++;
      console.log(`Generated: ${path.relative(process.cwd(), outPath)}`);
    }
  }
  return count;
}

async function main() {
  const targets = [
    path.join(process.cwd(), 'documentation', 'README.md'),
    path.join(process.cwd(), 'documentation', 'priority-1-essential'),
    path.join(process.cwd(), 'documentation', 'priority-2-production-quality'),
    path.join(process.cwd(), 'documentation', 'priority-3-advanced-maturity')
  ];

  let total = 0;
  for (const t of targets) {
    if (!fs.existsSync(t)) continue;
    const stat = fs.statSync(t);
    if (stat.isDirectory()) {
      total += await convertFolder(t);
    } else if (stat.isFile() && t.endsWith('.md')) {
      const md = fs.readFileSync(t, 'utf8');
      const doc = new Document({
        sections: [{ children: markdownToDocxChildren(md) }]
      });
      const outPath = t.replace(/\.md$/, '.docx');
      fs.writeFileSync(outPath, await Packer.toBuffer(doc));
      fs.unlinkSync(t);
      total++;
      console.log(`Generated: ${path.relative(process.cwd(), outPath)}`);
    }
  }
  console.log(`\nTotal Word (.docx) documents generated: ${total}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
