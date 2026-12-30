export function openExternal(url: string): Promise<void> {
  const { shell } = require('electron');
  return shell.openExternal(url);
}
