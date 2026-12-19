# Démo en direct — 3 minutes, dans le produit

URL : https://radar-production-6553515a.up.railway.app. L'ordinateur est projeté et sert pour le bureau ; le téléphone sert pour le technicien (`/terrain`).

## 0:00 – 0:20 · La landing
Elle présente Radar : ce qu'il trouve, module par module, avec les chiffres calculés en direct par l'API. Puis cliquer sur **Ouvrir Radar**.

## 0:20 – 1:00 · Le bureau, « Aujourd'hui »
1. Choisir le rôle **ADV**. On voit les actions du jour : un verbe, le pourquoi, l'échéance, et le montant en second.
2. Ouvrir un devis à envoyer (M1). La fiche montre le calcul, les preuves relues en direct (fichier et ligne), puis le document.
3. Cliquer sur **Régénérer** : le modèle rédige en direct, et le contrôleur affiche les valeurs vérifiées.

## 1:00 – 2:00 · Le technicien, puis le bureau en direct
1. Sur le téléphone, ouvrir `/terrain`, choisir Maxime Bourgeois, le 3 décembre, et la carte de l'Hôtel Le Opale (chambre froide au R404A, 17 ans).
2. Photographier la plaque, ou toucher « Utiliser une photo de test ».
3. Dicter le compte rendu, ou toucher « Utiliser une note vocale de test », puis confirmer.
4. Toucher **« C'est fait, lance le devis »**.
5. Sur l'ordinateur, sans recharger : la facture et le devis apparaissent en tête d'« Aujourd'hui » pour l'ADV, marqués « depuis le terrain ».

## 2:00 – 2:40 · Valider
1. Ouvrir le devis et cliquer sur **Valider et déposer**.
2. Le document apparaît dans la **Boîte d'envoi** (démonstration : rien ne part réellement).
3. Passer au rôle **Recouvrement** pour montrer les relances et les avoirs, puis au rôle **Direction** pour montrer toutes les familles.

## 2:40 – 3:00 · La confiance
- Cliquer sur **Relancer Radar** : toute la chaîne est rejouée sur les fichiers bruts, en environ 5 s.
- Ouvrir la page **Architecture** : le schéma est généré par le code, et le coût de l'IA est mesuré appel par appel.
- Conclure : « Le code calcule, l'IA écrit, un contrôleur vérifie, l'humain valide. »

## Si le direct lâche
- **Pas de micro ou pas de réseau sur le téléphone** : utiliser la note vocale de test et la photo de test, qui passent par le vrai traitement.
- **Pas de téléphone** : ouvrir `/terrain` dans un second onglet, en vue mobile.
- **Pour repartir de zéro entre deux répétitions** : `POST /api/demo/rejouer` ; chaque redéploiement repart aussi d'un journal vide.
