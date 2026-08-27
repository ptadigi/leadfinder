import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');
const leadsDir = path.join(root, 'frontend', 'src', 'pages', 'Leads');

describe('Vietnamese text encoding', () => {
  it('keeps Leads page labels as UTF-8 text instead of mojibake', () => {
    const files = fs.readdirSync(leadsDir).filter(file => file.endsWith('.tsx'));
    const text = files
      .map(file => fs.readFileSync(path.join(leadsDir, file), 'utf8'))
      .join('\n');

    const mojibakeMarkers = ['\u00c3', '\u00c4', '\u00c6', '\u00e2\u20ac'];
    for (const marker of mojibakeMarkers) {
      expect(text).not.toContain(marker);
    }

    expect(text).toContain('Danh sách khách hàng tiềm năng đã thu thập');
    expect(text).toContain('Tên');
    expect(text).toContain('SĐT');
    expect(text).toContain('Địa chỉ');
    expect(text).toContain('Đánh giá');
    expect(text).toContain('Từ khóa');
    expect(text).toContain('Ngày tạo');
  });
});
