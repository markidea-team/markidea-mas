export function str(fd: FormData, key: string): string {
  const value = fd.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

export function nullable(fd: FormData, key: string): string | null {
  const value = str(fd, key);
  return value === '' ? null : value;
}

export function num(fd: FormData, key: string): number | null {
  const value = str(fd, key);
  if (value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function int(fd: FormData, key: string): number | null {
  const value = num(fd, key);
  return value === null ? null : Math.round(value);
}
