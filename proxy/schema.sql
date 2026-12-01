-- AugmentAble-Proxy: Datenbank (Cloudflare D1)
-- Es werden keine Bilder gespeichert, nur ein Hash von Bild+Prompt und die erzeugte Beschreibung.
CREATE TABLE IF NOT EXISTS codes (
  code    TEXT PRIMARY KEY,
  label   TEXT,
  active  INTEGER NOT NULL DEFAULT 1,
  created TEXT
);
CREATE TABLE IF NOT EXISTS usage (
  code     TEXT NOT NULL,
  day      TEXT NOT NULL,           -- JJJJ-MM-TT
  requests INTEGER NOT NULL DEFAULT 0, -- alle Anfragen (inkl. Cache)
  upstream INTEGER NOT NULL DEFAULT 0, -- echte Modellaufrufe (kosten Geld)
  PRIMARY KEY (code, day)
);
CREATE TABLE IF NOT EXISTS cache (
  key      TEXT PRIMARY KEY,
  response TEXT NOT NULL,
  created  TEXT
);
