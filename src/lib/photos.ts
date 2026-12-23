/** Adres zdjęcia: ścieżka zaczynająca się od „/” to plik publiczny (np. zdjęcia demo), w innym razie plik wgrany przez właściciela. */
export const photoUrlOf = (path: string | null | undefined): string | null => (!path ? null : path.startsWith("/") ? path : `/api/photos/${path}`);
