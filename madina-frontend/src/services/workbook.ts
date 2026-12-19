import { strToU8, zipSync } from 'fflate'
import type { Report } from '../types'
import type { Translate } from '../locales/messages'

const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const sheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const packageNS = 'http://schemas.openxmlformats.org/package/2006/relationships'
const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'

function escape(value: string) {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'')
    .replace(/_x([0-9a-f]{4})_/gi, '_x005F_x$1_')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}

type Cell = string | number | null
function row(index: number, cells: Cell[], style = 0) {
  return '<row r="' + index + '" ht="21" customHeight="1">' + cells.map((value,col) => {
    const address = 'ABCDE'[col] + index
    const attrs = `r="${address}" s="${style}"`
    if (typeof value === 'number') return `<c ${attrs}><v>${value}</v></c>`
    // Explicit inline strings, even for text beginning with =, +, -, @ or tabs.
    // Never emit formulas, links or macros for a memo.
    return `<c ${attrs} t="inlineStr"><is><t xml:space="preserve">${escape(value ?? '—')}</t></is></c>`
  }).join('') + '</row>'
}

const styles = `<styleSheet xmlns="${sheetNS}">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE9B949"/></patternFill></fill></fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="3"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0"/><xf xfId="0" fontId="1" fillId="2" borderId="0" applyFill="1" applyFont="1"/><xf xfId="0" fontId="1" fillId="0" borderId="0" applyFont="1"/></cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`

export function demoWorkbook({ period, payments, totals }: Report, t: Translate) {
  const lines = [
    row(1, ['ZLedger KZ', t('demo'), t('demoText'), '', ''], 1),
    row(2, [t('period'), period.start + ' — ' + period.end]),
    row(3, [t('transactions'), totals.count]),
    row(4, [t('income'), 'ZEC', totals.zec, 'KZT', totals.kzt], 2),
    row(5, [totals.missing ? t('missing') : '']),
    row(6, [t('date'), t('memo'), t('amount_zec'), t('rate_kzt'), t('amount_kzt')], 1),
    ...payments.map((p,i) => row(i+7,[p.date,p.memo,p.amount_zec,p.rate_kzt,p.amount_kzt])),
  ]
  const sheet = `<worksheet xmlns="${sheetNS}">
    <sheetViews><sheetView workbookViewId="0"><pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
    <cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="36" customWidth="1"/><col min="3" max="5" width="26" customWidth="1"/></cols>
    <sheetData>${lines.join('')}</sheetData><autoFilter ref="A6:E${lines.length}"/><mergeCells count="1"><mergeCell ref="C1:E1"/></mergeCells>
  </worksheet>`
  const files: Record<string,string> = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${type}styles+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${relNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><sheets><sheet name="ZLedger KZ" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${relNS}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relNS}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': styles,
    'xl/worksheets/sheet1.xml': sheet,
  }
  const archive = zipSync(Object.fromEntries(Object.entries(files).map(([name,content]) => [name,strToU8(xml + content)])))
  return new Blob([new Uint8Array(archive)], { type: type + 'sheet' })
}
