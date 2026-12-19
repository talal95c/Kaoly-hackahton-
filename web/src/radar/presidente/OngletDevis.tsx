/** Onglet « Devis » : l'état de chaque devis, rafraîchi par le journal (le flux SSE invalide la requête). */
import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "../../components/fabricui/data-table";
import { Badge } from "../../components/fabricui/badge";
import { Skeleton } from "../../components/fabricui/skeleton";
import { Button } from "../../components/fabricui/button";
import { euros, ilYa, nombre, useDevisEtats, type EtatDevis, type LigneDevis } from "../../demo/api";

export const ETATS_DEVIS: { cle: EtatDevis; libelle: string }[] = [
  { cle: "demande", libelle: "Requested" },
  { cle: "pret", libelle: "Ready" },
  { cle: "envoye", libelle: "Sent" },
  { cle: "signe", libelle: "Signed" },
  { cle: "relance", libelle: "Followed up" },
];

const echapper = (s: string | null | undefined) =>
  (s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Mise à jour de moins d'une heure : la mention relative (« à l'instant », « il y a 4 min »). */
const recente = (iso: string | null) => !!iso && Date.now() - new Date(iso).getTime() < 3_600_000;

const colonnes: DataTableColumn<LigneDevis>[] = [
  {
    key: "client",
    label: "Client",
    width: "26%",
    sort: (r) => r.client_nom,
    html: (r) =>
      `<span class="pres-dt-client"><strong>${echapper(r.client_nom)}</strong>${
        r.demo && recente(r.date_etat) ? `<span class="pres-dt-instant">${echapper(ilYa(r.date_etat!))}</span>` : ""
      }</span>`,
  },
  { key: "objet", label: "Subject", width: "30%", html: (r) => `<span class="pres-dt-objet">${echapper(r.objet)}</span>` },
  { key: "montant", label: "Amount (excl. VAT)", align: "end", sort: (r) => r.montant_ht ?? -1, html: (r) => echapper(euros(r.montant_ht)) },
  {
    key: "etat",
    label: "Status",
    skeleton: "badge",
    sort: (r) => ETATS_DEVIS.findIndex((e) => e.cle === r.etat),
    html: (r) =>
      `<span class="badge badge--sm badge--dot pres-etat" data-etat="${r.etat}">${echapper(ETATS_DEVIS.find((e) => e.cle === r.etat)?.libelle ?? r.etat)}</span>`,
  },
  { key: "libelle", label: "Latest activity", html: (r) => `<span class="pres-dt-discret">${echapper(r.libelle_etat)}</span>` },
];

export function OngletDevis() {
  const q = useDevisEtats();
  const lignes = useMemo(() => {
    const l = q.data?.lignes ?? [];
    return [...l.filter((x) => x.demo), ...l.filter((x) => !x.demo)];
  }, [q.data]);
  const demo = useMemo(() => new Set(lignes.filter((l) => l.demo).map((l) => String(l.id))), [lignes]);

  if (q.isPending)
    return (
      <div className="pres-pile" aria-busy="true">
        <div className="pres-comptes">
          {ETATS_DEVIS.map((e) => (
            <Skeleton key={e.cle} shape="block" height={58} />
          ))}
        </div>
        <Skeleton shape="block" height={320} />
      </div>
    );
  if (q.isError)
    return (
      <div className="pres-vide" role="alert">
        <p>Couldn't load quote status: {q.error.message}</p>
        <Button variant="ghost" onClick={() => void q.refetch()}>
          Try again
        </Button>
      </div>
    );
  const d = q.data;
  return (
    <div className="pres-pile">
      <header className="pres-entete">
        <div>
          <h2>Quotes</h2>
          <p>
            Every quote by status, updated live as the team works. Latest activity first.
          </p>
        </div>
      </header>
      <ul className="pres-comptes" aria-label="Quotes by status">
        {ETATS_DEVIS.map((e) => (
          <li key={e.cle} className="pres-compte" data-etat={e.cle}>
            <Badge size="sm" dot className="pres-etat" data-etat={e.cle}>
              {e.libelle}
            </Badge>
            <strong>{nombre(d.comptes[e.cle] ?? 0)}</strong>
          </li>
        ))}
      </ul>
      {lignes.length === 0 ? (
        <p className="pres-vide">No quotes in the sales export yet.</p>
      ) : (
        <div className="pres-table">
          <DataTable<LigneDevis>
            rows={lignes}
            columns={colonnes}
            rowId={(r) => r.id}
            pageSize={8}
            empty={() => ({ title: "No quotes" })}
            summary={(vue, de, a) => `<b>${nombre(de)}–${nombre(a)}</b> of ${nombre(vue.length)}`}
            onRender={(tbody) =>
              tbody.querySelectorAll<HTMLTableRowElement>("tr[data-id]").forEach((tr) => tr.classList.toggle("pres-dt-demo", demo.has(tr.dataset.id ?? "")))
            }
          />
        </div>
      )}
      <p className="pres-source">Source: {d.source}</p>
    </div>
  );
}
