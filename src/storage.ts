import { useEffect, useState } from 'react';

export function useSaved<T>(key: string, initial: T) {
  const name = 'toan11.v2.' + key;
  const [saved, setSaved] = useState(true);
  const [value, setValue] = useState<T>(() => {
    try {
      const data = localStorage.getItem(name);
      return data === null ? initial : JSON.parse(data);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(name, JSON.stringify(value));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [name, value]);
  return [value, setValue, saved] as const;
}

export function download(url: string, name: string) {
  const link = document.createElement('a');
  link.download = 'Toan11-' + name;
  link.href = url;
  link.click();
}
