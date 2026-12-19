import { Avatar } from "../components/fabricui/avatar";
import { useCibleDemo } from "../demo/FournisseurDemo";
import "./profils.css";

const profils = [
  { id: "E022", nom: "Karine Laine", role: "Administration des ventes" },
  { id: "E004", nom: "Rachid Masson", role: "Direction commerciale" },
  { id: "E001", nom: "Marion Kone", role: "Direction générale" },
  { id: "E085", nom: "Mathieu Chevalier", role: "Technicien frigoriste" },
];
export const profil = profils.find(p => p.id === sessionStorage.getItem("radar.profil")) ?? profils[1];
export const terrain = profil.id === "E085";
export const adv = profil.id === "E022";
export const direction = profil.id === "E001";
export const accueilTerrain = "/terrain?profil=E085";
export const fileProfil = adv ? "/radar/actions?site=paris&module=m1" : "/radar/actions";

export function Profils() {
  const cible = useCibleDemo("profil-presidente");
  return <label className="choix-profil" {...cible}>
    <Avatar name={profil.nom} decorative/>
    <span>{profil.nom}<small>{profil.role}</small></span>
    <b aria-hidden="true">⌄</b>
    <select value={profil.id} aria-label="Changer de profil de démonstration" onChange={e=>{
      const id = e.target.value;
      sessionStorage.setItem("radar.profil", id);
      window.location.assign(id === "E085" ? accueilTerrain : "/radar");
    }}>
      <optgroup label="Profils de démonstration">
        {profils.map(p=><option key={p.id} value={p.id}>{p.nom} · {p.role}</option>)}
      </optgroup>
    </select>
  </label>;
}
