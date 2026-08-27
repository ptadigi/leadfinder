export function normalizeSearch(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function matchSearch(text: string, query: string): boolean {
  return normalizeSearch(text).includes(normalizeSearch(query));
}
