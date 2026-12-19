/** Citation d'entretien : discrète, avec le poste et le fichier source. */
import type { Citation as TypeCitation } from "../../demo/api";

export function Citation({ c }: { c: TypeCitation | null | undefined }) {
  if (!c) return null;
  return (
    <figure className="pres-citation">
      <blockquote>« {c.citation} »</blockquote>
      <figcaption>
        {c.qui} · <span className="pres-source">{c.fichier.split("/").pop()}</span>
      </figcaption>
    </figure>
  );
}
