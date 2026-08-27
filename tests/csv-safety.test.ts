import { describe, expect, it } from 'vitest';
import { csvDocument, csvEscape, csvRow } from '../frontend/src/utils/csv';

describe('CSV export safety', () => {
  it('keeps plain values and negative numbers intact', () => {
    expect(csvEscape('Cafe Bien Xanh')).toBe('Cafe Bien Xanh');
    expect(csvEscape(-5)).toBe('-5');
    expect(csvEscape('-3.14')).toBe('-3.14');
  });

  it('applies RFC 4180 quoting to commas, quotes, and newlines', () => {
    expect(csvEscape('Quan 1, TP HCM')).toBe('"Quan 1, TP HCM"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape('line1\nline2')).toBe('"line1\nline2"');
  });

  it('neutralizes spreadsheet formula injection', () => {
    expect(csvEscape('=1+1')).toBe("'=1+1");
    expect(csvEscape('+CMD')).toBe("'+CMD");
    expect(csvEscape('-2+3')).toBe("'-2+3");
    expect(csvEscape('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvEscape('\t=1+1')).toBe("'\t=1+1");
  });

  it('neutralizes and quotes a formula containing a comma', () => {
    expect(csvEscape('=HYPERLINK("http://x"),y'))
      .toBe('"\'=HYPERLINK(""http://x""),y"');
  });

  it('builds rows and CRLF-delimited documents', () => {
    expect(csvRow(['a', 'b,c', 3])).toBe('a,"b,c",3');
    expect(csvDocument([['h1', 'h2'], ['=x', null]]))
      .toBe("h1,h2\r\n'=x,");
  });
});
