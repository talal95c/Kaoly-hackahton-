/** Photo de la plaque : l'IA lit fluide, charge et année ; le technicien confirme ; la fiche machine est complétée. */
import { useEffect, useState } from "react";
import { useConfirmerPlaque, useLirePlaque, usePhotosTest } from "../../api/hooks";
import type { CarteIntervention, LecturePlaque, ReponseConfirmationPlaque } from "../../api/modeles";
import { Bouton, Icone } from "../../design";
import { formatDuree, formatPourcent } from "../../format";
import { Attente, Feuille, MessageErreur } from "./outils";
import { ListeSignaux } from "./signaux";

type Source = { photo: Blob } | { photoTest: string };

export function FeuillePlaque({ carte, technicienId, ouverte, onFermer }: { carte: CarteIntervention; technicienId: string; ouverte: boolean; onFermer: () => void }) {
  const lire = useLirePlaque();
  const confirmer = useConfirmerPlaque();
  const [voirTests, setVoirTests] = useState(false);
  const photosTest = usePhotosTest(ouverte && voirTests);
  const [apercu, setApercu] = useState<string | null>(null);
  const [derniereSource, setDerniereSource] = useState<Source | null>(null);
  const [saisie, setSaisie] = useState<{ fluide: string; charge: string; annee: string } | null>(null);
  const [lecture, setLecture] = useState<LecturePlaque | null>(null);
  const [resultat, setResultat] = useState<ReponseConfirmationPlaque | null>(null);

  useEffect(() => {
    if (!ouverte) {
      setVoirTests(false);
      setSaisie(null);
      setLecture(null);
      setResultat(null);
      setDerniereSource(null);
      lire.reset();
      confirmer.reset();
      setApercu((a) => {
        if (a?.startsWith("blob:")) URL.revokeObjectURL(a);
        return null;
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouverte]);

  const lancerLecture = (source: Source, image: string) => {
    setApercu((a) => {
      if (a?.startsWith("blob:") && a !== image) URL.revokeObjectURL(a);
      return image;
    });
    setDerniereSource(source);
    setLecture(null);
    setSaisie(null);
    lire.mutate(
      { planifId: carte.planif_id, technicienId, source },
      {
        onSuccess: (l) => {
          setLecture(l);
          setSaisie({
            fluide: l.fluide ?? "",
            charge: typeof l.charge_kg === "number" ? String(l.charge_kg) : "",
            annee: typeof l.annee === "number" ? String(l.annee) : "",
          });
        },
      },
    );
  };

  const envoyer = () => {
    if (!saisie) return;
    const charge = Number(saisie.charge.replace(",", ".").trim());
    const annee = Number(saisie.annee.trim());
    confirmer.mutate(
      {
        planif_id: carte.planif_id,
        technicien_id: technicienId,
        fluide: saisie.fluide.trim() || null,
        charge_kg: saisie.charge.trim() && Number.isFinite(charge) ? charge : null,
        annee: saisie.annee.trim() && Number.isInteger(annee) ? annee : null,
      },
      { onSuccess: (r) => setResultat(r) },
    );
  };

  const chargeInvalide = Boolean(saisie?.charge.trim()) && !Number.isFinite(Number(saisie?.charge.replace(",", ".")));
  const anneeInvalide = Boolean(saisie?.annee.trim()) && !/^\d{4}$/.test(saisie?.annee.trim() ?? "");

  return (
    <Feuille ouverte={ouverte} onFermer={onFermer} titre="Nameplate photo">
      <p className="feuille__contexte">
        {carte.client_nom}
        {carte.machine_libelle ? ` · ${carte.machine_libelle}` : ""}
      </p>

      {resultat ? (
        <div className="pile">
          <div className="message-terrain message-terrain--succes" role="status">
            <Icone nom="coche" taille={22} />
            <div>
              <strong>Machine record updated</strong>
              <span className="bloc">The office can see the update. Dara has refreshed what it knows about this machine.</span>
            </div>
          </div>
          {resultat.action ? (
            <p className="envoye-bureau">
              Sent to the office: <strong>{resultat.action.titre}</strong>
            </p>
          ) : null}
          {resultat.signaux.length > 0 ? <ListeSignaux signaux={resultat.signaux} /> : <p className="discret">Nothing to flag for this machine.</p>}
          <Bouton variante="principal" grand plein onClick={onFermer}>
            Done
          </Bouton>
        </div>
      ) : lire.isPending ? (
        <div className="pile">
          {apercu ? <img src={apercu} alt="Nameplate photo sent" className="plaque-apercu" /> : null}
          <Attente texte="Reading the nameplate: refrigerant, charge, year…" />
        </div>
      ) : saisie && lecture ? (
        <div className="pile">
          {apercu ? <img src={apercu} alt="Nameplate photo read" className="plaque-apercu plaque-apercu--petit" /> : null}
          <p className="petit discret">
            Read by {lecture.modele_ia ?? "AI"}
            {lecture.duree_ms ? ` in ${formatDuree(lecture.duree_ms)}` : ""}
            {typeof lecture.confiance === "number" ? ` · confidence ${formatPourcent(lecture.confiance > 1 ? lecture.confiance / 100 : lecture.confiance)}` : ""}. Check, then confirm.
          </p>
          <label className="champ-terrain">
            <span>Refrigerant</span>
            <input value={saisie.fluide} onChange={(e) => setSaisie({ ...saisie, fluide: e.target.value })} autoCapitalize="characters" placeholder="Not on the plate" />
          </label>
          <div className="champs-duo">
            <label className="champ-terrain">
              <span>Charge (kg)</span>
              <input inputMode="decimal" value={saisie.charge} onChange={(e) => setSaisie({ ...saisie, charge: e.target.value })} placeholder="Not read" aria-invalid={chargeInvalide} />
            </label>
            <label className="champ-terrain">
              <span>Year</span>
              <input inputMode="numeric" value={saisie.annee} onChange={(e) => setSaisie({ ...saisie, annee: e.target.value })} placeholder="Not read" aria-invalid={anneeInvalide} />
            </label>
          </div>
          {chargeInvalide || anneeInvalide ? <p className="petit texte-alerte">{chargeInvalide ? "Charge must be a number, e.g. 2.5. " : ""}{anneeInvalide ? "Year must have four digits." : ""}</p> : null}
          {lecture.marque || lecture.modele || lecture.numero_serie ? (
            <dl className="plaque-lu">
              {lecture.marque ? (
                <div>
                  <dt>Brand</dt>
                  <dd>{lecture.marque}</dd>
                </div>
              ) : null}
              {lecture.modele ? (
                <div>
                  <dt>Model</dt>
                  <dd>{lecture.modele}</dd>
                </div>
              ) : null}
              {lecture.numero_serie ? (
                <div>
                  <dt>Serial no.</dt>
                  <dd className="mono">{lecture.numero_serie}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
          {confirmer.isError ? <MessageErreur erreur={confirmer.error} /> : null}
          <Bouton variante="principal" grand plein icone="coche" chargement={confirmer.isPending} disabled={chargeInvalide || anneeInvalide} onClick={envoyer}>
            Confirm and update the record
          </Bouton>
          <Bouton grand plein variante="discret" disabled={confirmer.isPending} onClick={() => { setSaisie(null); setLecture(null); lire.reset(); }}>
            Retake photo
          </Bouton>
        </div>
      ) : (
        <div className="pile">
          {lire.isError ? <MessageErreur erreur={lire.error} onReessayer={derniereSource && apercu ? () => lancerLecture(derniereSource, apercu) : undefined} /> : null}
          <label className="bouton bouton--principal bouton--grand bouton--plein bouton-photo">
            <Icone nom="appareil" taille={20} />
            Take a photo of the nameplate
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="visuellement-cache"
              onChange={(e) => {
                const fichier = e.target.files?.[0];
                e.target.value = "";
                if (fichier) lancerLecture({ photo: fichier }, URL.createObjectURL(fichier));
              }}
            />
          </label>
          <Bouton grand plein onClick={() => setVoirTests((v) => !v)} aria-expanded={voirTests}>
            {voirTests ? "Hide sample photos" : "Use a sample photo"}
          </Bouton>
          {voirTests ? (
            photosTest.isPending ? (
              <Attente texte="Loading sample photos…" />
            ) : photosTest.isError ? (
              <MessageErreur erreur={photosTest.error} onReessayer={() => void photosTest.refetch()} />
            ) : photosTest.data.length === 0 ? (
              <p className="discret">No sample photos available on the server.</p>
            ) : (
              <ul className="photos-test">
                {photosTest.data.map((p) => (
                  <li key={p.id}>
                    <button type="button" className="photo-test" onClick={() => lancerLecture({ photoTest: p.id }, p.url)}>
                      <img src={p.url} alt="" loading="lazy" />
                      <span className="photo-test__texte">
                        <strong>{p.legende}</strong>
                        <span className="petit discret">
                          {p.source} · {p.licence}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : null}
        </div>
      )}
    </Feuille>
  );
}
