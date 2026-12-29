declare const __LOCAL_ASSETS__: boolean | undefined;

/** Adres pliku dołączonego do aplikacji albo null, gdy build z nich nie korzysta. */
export function localAssetUrl(path: string): string | null {
  if (typeof __LOCAL_ASSETS__ === 'undefined' || !__LOCAL_ASSETS__) return null;
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return new URL(`${base}local-assets/${path}`, self.location.origin).href;
}
