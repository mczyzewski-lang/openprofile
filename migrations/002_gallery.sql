-- Mini galeria zdjęć profilu (ścieżki publiczne). Zdjęcia demonstracyjne przedstawiają fikcyjne osoby.
ALTER TABLE experts ADD COLUMN IF NOT EXISTS gallery text[] NOT NULL DEFAULT '{}';
