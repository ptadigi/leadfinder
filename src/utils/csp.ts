function escapeAttribute(value: string): string {
    return value
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export function injectCspNonce(html: string, nonce: string): string {
    const meta = `<meta name="csp-nonce" content="${escapeAttribute(nonce)}">`;
    return html.includes('</head>')
        ? html.replace('</head>', `${meta}</head>`)
        : `${meta}${html}`;
}
