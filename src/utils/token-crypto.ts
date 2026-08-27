import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';

function keyFromSecret(secret: string): Buffer {
    return createHash('sha256').update(secret).digest();
}

export function encryptToken(value: string | null | undefined, secret: string): string | null {
    if (!value) return null;
    if (!secret) throw new Error('TOKEN_ENCRYPTION_KEY is required');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', keyFromSecret(secret), iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv.toString('base64url'), tag.toString('base64url'), encrypted.toString('base64url')].join('.');
}

export function decryptToken(value: string | null | undefined, secret: string): string | null {
    if (!value) return null;
    if (!secret) throw new Error('TOKEN_ENCRYPTION_KEY is required');
    const [ivRaw, tagRaw, encryptedRaw] = value.split('.');
    if (!ivRaw || !tagRaw || !encryptedRaw) throw new Error('Invalid encrypted token format');
    const decipher = createDecipheriv('aes-256-gcm', keyFromSecret(secret), Buffer.from(ivRaw, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagRaw, 'base64url'));
    const decrypted = Buffer.concat([
        decipher.update(Buffer.from(encryptedRaw, 'base64url')),
        decipher.final(),
    ]);
    return decrypted.toString('utf8');
}
