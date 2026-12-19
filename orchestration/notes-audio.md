# Notes audio (mesures réelles, 19 déc.)

## Conclusion
- Transcription : Gemini `gemini-3.5-flash-lite`, audio en octets inline (accepte webm/opus du navigateur tel quel). 1,6 à 1,8 s pour 6 s de parole. Repli : Gradium ASR (4 s pour 6 s d'audio, refuse webm : convertir en ogg ou wav avec ffmpeg).
- Synthèse : Gradium TTS, ~5,5 s pour 24 mots (11 s d'audio), sortie WAV directe. Gemini TTS fonctionne mais 27 à 52 s : inutilisable en direct.
- `GRADIUM_API_KEY` est bien une clé Gradium (api.gradium.ai), PAS Groq (api.groq.com/openai/v1/models répond 401).
- Idée : pré-générer les réponses parlées dès l'ouverture de la carte (TTS pendant que le technicien lit) ou mettre en cache par texte (hash) ; 5,5 s en direct reste acceptable avec un indicateur.

## Gradium (auth : en-tête `x-api-key`, base `https://api.gradium.ai/api`)
Voix françaises : `GET /voices/?include_catalog=true&language=fr` (sans `include_catalog`, la liste est vide). Catalogue : Timothée `x7b22W95zSLZopBh`, Arnaud `aXMVwiUhITMrwPzd` (testé), Lilou `4iKxBtHBRzr1YOph`, Apolline `6oIkS98REoVZ1dEw`, Héloïse `Jided0Po87wnTKys`. Les ID de la doc (Chloé `0U9m3ow6wR2h3Cqn`) renvoient 400 "Embeddings not found" : utiliser les UID du catalogue. Pas de paramètre de langue en TTS (la voix fixe la langue).

```python
import httpx, os
H = {"x-api-key": os.environ["GRADIUM_API_KEY"]}; B = "https://api.gradium.ai/api"
r = httpx.post(B + "/post/speech/tts", headers=H, timeout=60,
    json={"text": texte, "voice_id": "aXMVwiUhITMrwPzd", "output_format": "wav", "only_audio": True})
r.raise_for_status(); wav = r.content   # audio/wav, mono 48 kHz 16 bits, lisible par <audio>
```
Piège : l'en-tête WAV annonce une longueur de flux (durée fantaisiste pour le module `wave`) ; les navigateurs le lisent sans souci. Pour un en-tête propre : `ffmpeg -i in.wav -c copy out.wav`. Autres formats : `opus`, `pcm_16000`, `pcm_24000`... (plus léger : `opus`, non testé).

Transcription (corps = octets bruts, pas de multipart ; `json_config` avec `language` obligatoire en paramètre d'URL) :
```python
import json
r = httpx.post(B + "/post/speech/asr", headers={**H, "Content-Type": "audio/ogg"},
    params={"json_config": json.dumps({"language": "fr"})}, content=audio_bytes, timeout=90)
txt = " ".join(json.loads(l)["text"] for l in r.text.splitlines() if l.startswith('{"type":"text"'))
```
Réponse en NDJSON (`ready`, `step`, `text`, `end_text`...). Formats acceptés : wav, pcm, ogg/opus ; `audio/webm` donne 400, et `audio/opus` renvoie 200 mais texte vide. Converter : `ffmpeg -i in.webm -c:a libopus out.ogg`. Qualité : correcte mais "pressostat" mal reconnu ("présosta", "Pressosta"), alors que Gemini l'écrit juste. Latence 4,0 à 4,3 s pour 6 s d'audio (16 s pour 11 s : proche du temps réel).
Tarifs (doc Gradium, https://docs.gradium.ai/llms-full.txt) : TTS 1 crédit par caractère, STT 2 crédits par seconde d'audio (un blog parle de 3). Palier gratuit : 1 500 caractères par session TTS.

## Gemini (clé GEMINI_API_KEY)
Modèles ouverts à la clé : aucun modèle `tts`/`transcribe`/`native-audio` dans `models.list()` (34 modèles : gemini-3.5-flash(-lite), 3.6/3.7/3.8-flash, 3.1-flash-lite, gemini-omni-*, gemma-4, lyria...). `gemini-2.5-flash-lite` est refusé (404, plus ouvert aux nouveaux utilisateurs). Mais `gemini-2.5-flash-preview-tts` répond en REST direct.

Transcription (SDK) :
```python
from google import genai; from google.genai import types
c = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
r = c.models.generate_content(model="gemini-3.5-flash-lite", contents=[
    types.Part.from_bytes(data=audio_bytes, mime_type="audio/webm"),   # audio/ogg et audio/webm testés
    "Transcris fidèlement cet audio en français. Réponds uniquement par la transcription."])
print(r.text)
```
1,6 s (ogg), 1,8 s (webm), phrase de 6 s ; transcription juste (pressostat HP). Safari enregistre en mp4/aac (`audio/mp4`, non testé, supporté normalement par Gemini).

Synthèse : le SDK google-genai installé échoue (400 "Unknown name speechConfig") ; en REST ça marche :
```python
import base64, wave
r = httpx.post("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
  headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]}, timeout=90,
  json={"contents": [{"parts": [{"text": "Dis en français : " + texte}]}],
        "generationConfig": {"responseModalities": ["AUDIO"],
          "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}}}})
pcm = base64.b64decode(r.json()["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])  # PCM 16 bits mono 24 kHz
w = wave.open("out.wav", "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes(pcm); w.close()
```
Latence : 52 s puis 27 s pour 10 s d'audio (24 mots). Trop lent pour du direct ; à réserver à du pré-calcul.

## Limites
- Gemini palier gratuit : 15 requêtes par minute par modèle (429 observé en enchaînant les photos). Prévoir un réessai après `retryDelay`.
- Tarifs Gemini non vérifiés (non mesurés ici).
- Navigateur : MediaRecorder donne `audio/webm;codecs=opus` (Chrome/Android) ou `audio/mp4` (Safari/iOS) ; l'envoyer tel quel à Gemini.
