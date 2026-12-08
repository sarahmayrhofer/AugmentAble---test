"""VizWiz: KI-Alt-Texte gegen 5 menschliche Beschreibungen.

- sim_mean / sim_max : SBERT-Kosinus KI ↔ jede menschliche Beschreibung (Mittel / bester Treffer)
- human_ceiling      : dieselbe Metrik Mensch ↔ die übrigen Menschen (leave-one-out) als Obergrenze
- stability          : SBERT KI-Lauf 1 ↔ KI-Lauf 2 (ohne Cache)
- Sprache            : Anteil deutscher Alt-Texte auf deutschen Seiten
Außerdem ein blindes Bewertungsblatt (rating_sheet.csv + rating_key.csv) für die menschliche Bewertung.
"""
import csv, json, os, random, re, statistics, sys
from pathlib import Path

RES = Path(__file__).resolve().parent.parent / "results" / os.environ.get("SCRIPT", "fixed")
data = json.loads((RES / "vizwiz.json").read_text())

try:
    from sentence_transformers import SentenceTransformer, util
    _m = SentenceTransformer("all-MiniLM-L6-v2")
    METRIC = "sbert-all-MiniLM-L6-v2-cosine"
    _c = {}
    def sim(a, b):
        for s in (a, b):
            if s not in _c:
                _c[s] = _m.encode(s, convert_to_tensor=True)
        return float(util.cos_sim(_c[a], _c[b])[0][0])
except Exception as e:  # noqa
    print("⚠ sentence-transformers fehlt – Fallback Token-F1:", e, file=sys.stderr)
    METRIC = "token-f1 (fallback)"
    def sim(a, b):
        ta, tb = re.findall(r"\w+", a.lower()), re.findall(r"\w+", b.lower())
        common = sum(min(ta.count(t), tb.count(t)) for t in set(ta))
        if not common:
            return 0.0
        p, r = common / len(ta), common / len(tb)
        return 2 * p * r / (p + r)

rows = []
for it in data["items"]:
    caps = it["captions"]
    alt = (it.get("en") or {}).get("alt")
    row = {"file": it["file"], "alt": alt, "model": (it.get("en") or {}).get("model"), "captions": caps}
    if alt:
        s = [sim(alt, c) for c in caps]
        row["sim_mean"], row["sim_max"] = statistics.mean(s), max(s)
    # menschliche Obergrenze: jede Beschreibung gegen die übrigen
    hs = [statistics.mean(sim(c, o) for j, o in enumerate(caps) if j != i) for i, c in enumerate(caps)]
    row["human_ceiling"] = statistics.mean(hs)
    rep = (it.get("repeat") or {}).get("alt")
    if alt and rep:
        row["stability"] = sim(alt, rep)
    if it.get("de"):
        row["de_alt"], row["de_lang"] = it["de"].get("alt"), it["de"].get("lang")
    row["len"] = len(alt) if alt else None
    rows.append(row)

ok = [r for r in rows if r.get("alt")]

# CIDEr-D (Standardmetrik der VizWiz-Captioning-Challenge), fair gegen Menschen verglichen:
# Für jede der 5 menschlichen Beschreibungen i wird sie selbst und der KI-Text gegen die übrigen
# 4 Referenzen bewertet (Leave-one-out), dann über i gemittelt. So haben KI und Mensch dieselbe
# Zahl an Referenzen. CIDEr bevorzugt kurze, wortgleiche Texte; SBERT bleibt die Hauptmetrik.
def _tok(t):
    return " ".join(re.findall(r"[a-z0-9]+", (t or "").lower()))

def cider_loo(items):
    try:
        from pycocoevalcap.cider.cider import Cider
    except Exception as e:  # noqa
        print("⚠ pycocoevalcap fehlt – CIDEr übersprungen:", e, file=sys.stderr)
        return None
    items = [r for r in items if r.get("alt") and len(r["captions"]) >= 5]
    if not items:
        return None
    per_ai = {k: [] for k in range(len(items))}
    per_hu = {k: [] for k in range(len(items))}
    for i in range(5):
        gts = {k: [_tok(c) for j, c in enumerate(r["captions"][:5]) if j != i] for k, r in enumerate(items)}
        _, ai = Cider().compute_score(gts, {k: [_tok(r["alt"])] for k, r in enumerate(items)})
        _, hu = Cider().compute_score(gts, {k: [_tok(r["captions"][i])] for k, r in enumerate(items)})
        for k in range(len(items)):
            per_ai[k].append(float(ai[k]))
            per_hu[k].append(float(hu[k]))
    for k, r in enumerate(items):
        r["cider"] = statistics.mean(per_ai[k])
        r["cider_human"] = statistics.mean(per_hu[k])
    return True

CIDER = cider_loo(ok)
de = [r for r in rows if "de_lang" in r]
def m(k, rs):
    v = [r[k] for r in rs if r.get(k) is not None]
    return round(statistics.mean(v), 3) if v else None

def ci(vals, B=2000, seed=7):
    """95-%-Bootstrap-Konfidenzintervall des Mittelwerts (Perzentil-Methode)."""
    vals = [v for v in vals if v is not None]
    if len(vals) < 2:
        return None
    rng = random.Random(seed)
    means = sorted(statistics.mean(rng.choices(vals, k=len(vals))) for _ in range(B))
    return [round(means[int(0.025 * B)], 3), round(means[int(0.975 * B) - 1], 3)]

# gepaart je Bild: KI-Ähnlichkeit minus menschliche Obergrenze (> 0 = KI näher an den Menschen als diese untereinander)
diff = [r["sim_mean"] - r["human_ceiling"] for r in ok if r.get("sim_mean") is not None]

summary = {
    "metric": METRIC, "n": len(rows), "beschrieben": len(ok),
    "sim_mean": m("sim_mean", ok), "sim_max": m("sim_max", ok), "human_ceiling": m("human_ceiling", rows),
    "stability": m("stability", ok), "n_stability": len([r for r in ok if "stability" in r]),
    "de_n": len(de), "de_deutsch": sum(1 for r in de if r["de_lang"] == "deu"),
    "de_englisch": sum(1 for r in de if r["de_lang"] == "eng"),
    "laenge_median": statistics.median([r["len"] for r in ok]) if ok else None,
    "ueber_125_zeichen": sum(1 for r in ok if r["len"] > 125),
    "beginnt_mit_image_of": sum(1 for r in ok if re.match(r"^(an? )?(image|picture|photo) of", r["alt"], re.I)),
    "cider": m("cider", ok) if CIDER else None,
    "cider_human": m("cider_human", ok) if CIDER else None,
    "ci95": {
        "sim_mean": ci([r.get("sim_mean") for r in ok]),
        "sim_max": ci([r.get("sim_max") for r in ok]),
        "human_ceiling": ci([r["human_ceiling"] for r in rows]),
        "stability": ci([r.get("stability") for r in ok]),
        "ki_minus_mensch": ci(diff),
        "cider": ci([r.get("cider") for r in ok]) if CIDER else None,
        "cider_human": ci([r.get("cider_human") for r in ok]) if CIDER else None,
        "cider_ki_minus_mensch": ci([r["cider"] - r["cider_human"] for r in ok if "cider" in r]) if CIDER else None,
        "methode": "Bootstrap, 2000 Ziehungen, Perzentil, Seed 7",
    },
    "ki_minus_mensch": round(statistics.mean(diff), 3) if diff else None,
    "modelle": {k: sum(1 for r in ok if r["model"] == k) for k in {r["model"] for r in ok}},
}
(RES / "vizwiz_summary.json").write_text(json.dumps({"summary": summary, "items": rows}, indent=1, ensure_ascii=False))

# Blindes Bewertungsblatt: je Bild KI-Text und eine zufällige menschliche Beschreibung, Reihenfolge zufällig
rng = random.Random(42)
with open(RES / "rating_sheet.csv", "w", newline="") as f1, open(RES / "rating_key.csv", "w", newline="") as f2:
    w1, w2 = csv.writer(f1), csv.writer(f2)
    w1.writerow(["nr", "bild", "text_A", "text_B",
                 "A_korrekt_1-5", "A_relevant_1-5", "A_laenge_ok_ja_nein", "A_erfunden_ja_nein",
                 "B_korrekt_1-5", "B_relevant_1-5", "B_laenge_ok_ja_nein", "B_erfunden_ja_nein", "kommentar"])
    w2.writerow(["nr", "A_ist", "B_ist"])
    for i, r in enumerate(ok, 1):
        human = rng.choice(r["captions"])
        pair = [("KI", r["alt"]), ("Mensch", human)]
        rng.shuffle(pair)
        w1.writerow([i, f"data/vizwiz/val/{r['file']}", pair[0][1], pair[1][1]] + [""] * 9)
        w2.writerow([i, pair[0][0], pair[1][0]])

print("Metrik:", METRIC)
print(json.dumps(summary, indent=1, ensure_ascii=False))
