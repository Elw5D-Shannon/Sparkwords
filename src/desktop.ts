import { shell } from 'electron';

export function openExternal(url: string): Promise<void> {
  return shell.openExternal(url);
}
