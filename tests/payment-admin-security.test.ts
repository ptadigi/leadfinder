import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');

describe('payment and admin security guards', () => {
  it('does not log IPN secrets or authorization headers', () => {
    const source = fs.readFileSync(path.join(root, 'src', 'api', 'routes', 'payment.ts'), 'utf8');

    expect(source).not.toMatch(/logger\.(info|warn)\([^)]*x-secret-key/is);
    expect(source).not.toMatch(/logger\.(info|warn)\([^)]*authorization/is);
    expect(source).not.toMatch(/logger\.warn\([^)]*expected:/is);
  });

  it('preserves the configured SePay IPN secret when saving admin config', () => {
    const source = fs.readFileSync(path.join(root, 'src', 'api', 'routes', 'admin.ts'), 'utf8');

    expect(source).toContain('ipn_secret:');
    expect(source).toMatch(/ipn_secret:\s*req\.body\.sepay_ipn_secret\s*\?\?\s*\(settings\.sepay\?\.ipn_secret\s*\|\|\s*''\)/);
  });
});
