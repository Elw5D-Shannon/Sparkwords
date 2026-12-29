import { preview } from './core';

declare global {
  interface Window {
    lexiPreview?: typeof preview;
  }
}

window.lexiPreview = preview;

export {};
