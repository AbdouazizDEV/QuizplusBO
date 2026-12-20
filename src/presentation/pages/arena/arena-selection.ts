import { useEffect, useState } from 'react';

const STORAGE = 'quizz.arena.edition';

export function readArenaEditionKey(): string {
  return localStorage.getItem(STORAGE) ?? '';
}

export function writeArenaEditionKey(key: string) {
  if (key) localStorage.setItem(STORAGE, key);
  else localStorage.removeItem(STORAGE);
  window.dispatchEvent(new Event('arena-edition'));
}

export function useArenaEditionKey(): string {
  const [key, setKey] = useState(readArenaEditionKey);
  useEffect(() => {
    const sync = () => setKey(readArenaEditionKey());
    window.addEventListener('arena-edition', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('arena-edition', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return key;
}
