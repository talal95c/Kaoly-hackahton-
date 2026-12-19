"""Vérifie la lecture des plaques par Gemini sur radar/terrain/photos_test.
Usage: set -a; . ~/.radar.env; set +a; uv run python docs/demo/terrain/verifier_photos.py [modele]
(clé GEMINI_API_KEY lue dans l'environnement ; palier gratuit : 15 requêtes/min -> pause de 5 s)"""
import os,sys,json,time,pathlib
from google import genai
from google.genai import types
R=pathlib.Path(__file__).resolve().parents[3]/"radar/terrain/photos_test"
MODELE=sys.argv[1] if len(sys.argv)>1 else "gemini-3.5-flash-lite"
SCHEMA={"type":"object","properties":{"fluide":{"type":"string","nullable":True},"charge_kg":{"type":"number","nullable":True},"annee":{"type":"integer","nullable":True},"marque":{"type":"string","nullable":True},"modele":{"type":"string","nullable":True},"numero_serie":{"type":"string","nullable":True},"confiance":{"type":"number"}},"required":["fluide","charge_kg","annee","marque","modele","numero_serie","confiance"]}
PROMPT=("Photo d'une plaque signalétique ou étiquette d'un équipement frigorifique. Lis uniquement ce qui est visible : "
"fluide frigorigène (ex. R404A, R134a), charge en kg, année de fabrication (4 chiffres ; une date 06/DEC/99 donne 1999), marque, modèle, numéro de série. "
"Mets null si illisible ou absent. N'invente rien. confiance entre 0 et 1.")
c=genai.Client(api_key=os.environ["GEMINI_API_KEY"])
norm=lambda s:None if s is None else s.replace(" ","").replace("-","").upper()
ok=0;n=0
for p in json.load(open(R/"photos.json")):
    t=time.time()
    r=c.models.generate_content(model=MODELE,contents=[types.Part.from_bytes(data=(R/p["fichier"]).read_bytes(),mime_type="image/jpeg"),PROMPT],
        config=types.GenerateContentConfig(response_mime_type="application/json",response_schema=SCHEMA))
    d=json.loads(r.text);dt=time.time()-t
    a=p["attendu"]
    res={k:(norm(str(d.get(k)))==norm(str(a[k])) if k!="charge_kg" else d.get(k)==a[k]) for k in a}
    good=all(res.values());ok+=good;n+=1
    print(p["id"],f"{dt:.1f}s","OK" if good else "ECART",json.dumps(d,ensure_ascii=False),"attendu",a)
    time.sleep(5)
print(f"{MODELE}: {ok}/{n} conformes")
