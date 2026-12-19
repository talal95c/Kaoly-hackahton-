# Index du corpus

Inventaire de toutes les notes, adresses et entrées de capture, avec identifiant stable, provenance et statut. C'est le seul fichier du skill qui porte des versions, des chiffres de catalogue et des dates.

**Date de consultation : 15 novembre 2026**, sauf mention contraire. Les versions viennent du registre npm à cette date.

## Sommaire

- Légende
- A · Référence de goût et ses pistes
- B · Outils d'agent
- C · Prompting et skills
- D · Formes, identités et studios
- E · Édition
- F · Lumière, verre et shaders
- G · Pinterest et storyboard
- H · Publications originales
- I · Vidéo, archives et audio
- J · Lectures complémentaires
- K · Outils 3D
- L · Galeries
- M · Bibliothèques et systèmes
- N · Défilement et scènes vivantes
- S · Entrées des captures (S1 à S4)
- X · Découvertes de la première enquête
- Y · Découvertes de l'enquête propre
- Captures Plurtix et Pluto
- Pistes restées ouvertes

## Légende

**Provenance.** C : commanditaire. R : complément déjà repéré. P : découverte de la première enquête. E : découverte de l'enquête propre.

**Statut.**
- [vu] : rendu observé en navigateur piloté (captures restées dans l'atelier, non livrées).
- [lu] : texte lu lors de cette enquête, rien n'a été vu.
- [lu 1re] : lu par la première enquête, non rouvert ici.
- [recherche] : connu par des résultats de recherche ou une source secondaire.
- [bloqué] : accès refusé (raison indiquée).
- [non ouvert] : lien conservé sans consultation.
- [mémoire] : à vérifier avant usage.

**Discipline.** « Autre » : film d'animation, storyboard, 3D rendue, son. Gardé dans l'index avec sa pertinence éventuelle pour le front.

## A · Référence de goût et ses pistes

| Id | Référence | Prov. | Statut | Ce qui a été établi |
|---|---|---|---|---|
| A1 | Portfolio de Dominik Fojcik — fojcikdominik.com | C | [vu] bureau à 1024 et 1440 px, états à position fixée ; [vu] repli sur téléphone émulé. Geste réel, son et vrai téléphone non observés | Étude complète dans compositions.md. Conteneur de défilement `.page-scroll` avec Lenis, longueur d'environ 18 hauteurs de fenêtre ; polices chargées OffBit et Doto ; contenu sémantique en HTML sous le canevas |
| A2 | bio.fojcikdominik.com | P | [vu] | Page simple vers laquelle l'accueil bascule sur téléphone émulé sans GPU : portrait rond, promesse, deux actions, projets numérotés |
| A3 | trust-map.com (Salesforce AI Trust Map) | P | [vu] 1024 et 390 px, premier écran et bascule de mode ; [lu] HTML. Carte 3D elle-même non parcourue | Premier affichage : fenêtre de consentement modale qui retient le focus. Ensuite un écran-titre avec « Scroll to continue » et « Skip tutorial », et un lien « Skip to main content » en premier dans l'ordre de tabulation. Sur mobile : progression « Zone 0 of 5 · 0 % complete » en haut, « Mission Control » en bas avec deux boutons ronds de 44 à 46 px, « Follow the guided path » et « Drag the map freely » (état `aria-pressed`) ; le toucher bascule bien d'un mode à l'autre. Les flèches du clavier ne font pas avancer pendant le tutoriel |
| A4 | /articles : trois tutoriels Codrops de l'auteur | P | [bloqué] 403 sur Codrops, y compris en relecture ; résumé tiers Y29 | « Relighting Images with Depth Maps and Three.js » (19 août 2026) : carte de profondeur lissée, normales dérivées, ombres douces, Three.js TSL et WebGPU. Lien avec le portrait : hypothèse non confirmée. Les deux autres (kinetic images avec React Three Fiber, particules GPGPU) non lus |
| A5 | /tools : Image Depth Generator, Loopsite | P | [lu 1re] | Outils de l'auteur ; non ouverts ici |
| A6 | /credits | P | [lu] | Deux modèles 3D : « Low Poly Asian Tower Block » (Colin Greenall, Sketchfab) et « 6 Axis Industrial Robot Arm » (RedHyacinth, Fab), avec modifications décrites. Licence non indiquée sur la page. Modèle de crédit d'asset |
| A7 | /about | P | [lu] | « Every site is made from scratch. No templates, no ai slop, nothing your competitors already have. » Deux offres (editorial, immersive). Processus numéroté 01 à 04. Rien sur l'accessibilité ni le mouvement réduit |
| A8 | Profil LinkedIn, « Design BTS » du Trust Map | P | [non ouvert] | Demande une session ; non tenté |

## B · Outils d'agent

Note brute : « vercel labs ui taste skill impeccable playwright cli awesime design image 23.js ».

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| B1 | Vercel Labs agent-skills | C | [lu 1re] | Huit skills dont web-design-guidelines et react-view-transitions. MIT |
| B2 | Web Interface Guidelines — vercel.com/design/guidelines | C | [lu] | Règles relues : cible ≥ 24 px, 44 px sur mobile ; champ ≥ 16 px sur mobile ; pas de `transition: all` ; mouvement réduit ; indicateur retardé d'environ 150–300 ms et visible 300–500 ms ; APCA préféré ; chiffres tabulaires ; alignement optique ; rayons imbriqués ; « Animations are cancelable by user input » |
| B3 | Taste Skill — Leonxlnx/taste-skill | C | [lu] SKILL.md | Version 2.5.1 ; skill `design-taste-frontend` ; héros distribués par script (« Deal, never choose by taste ») avec historique ; vérifications à 1440, 1024, 820, 768, 390 px, plus 320 px pour le débordement ; hook d'arrêt qui lance un contrôle. Le nombre exact de héros n'a pas été recompté. MIT. Voir fiche F2 |
| B4 | Impeccable — pbakaus/impeccable | C | [lu] | Apache 2.0 ; version npm 4.9.1 ; 24 commandes (critique, audit, polish, distill, bolder, quieter…) ; PRODUCT.md et DESIGN.md ; détecteur de 62 règles (`npx impeccable detect`) ; « started from Anthropic's frontend-design skill » |
| B5 | Playwright CLI — microsoft/playwright-cli | C | [lu] et utilisé (bibliothèque Playwright 1.66) | `@playwright/cli` 0.1.24, Apache 2.0. Commandes relues : `open --device`, `resize`, `screenshot`, `press`, `mousemove`, `mousewheel`, `set-reduced-motion`, `video-start`, `video-stop`. Pas de commande de défilement séparée : la molette agit sous le pointeur |
| B6 | Awesome DESIGN.md | C | [lu 1re] | Fichiers DESIGN.md extraits de sites réels. Extraction de valeurs CSS publiques, pas une direction. MIT |
| B7 | Pretext — Chenglou | C | [lu 1re] ; version relevée | `@chenglou/pretext` 1.0.0, MIT. Mesure de texte multiligne sans DOM. Renvoi S1-20 |
| B8 | « awesime design image » | C | non identifié | Hypothèses : B6 ; image-to-code ; dépôt imagegen-skills de l'auteur de B3. Aucune ne peut être confirmée par la note seule |
| B9 | « 23.js » | C | non identifié | Hypothèse : Three.js (F1). Non confirmée |

## C · Prompting et skills

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| C1 | Guide de prompting Anthropic, prompting best practices | C | [lu 1re] | Expliquer la raison d'une consigne ; adoucir le langage emphatique ; section frontend |
| C2 | Documentation Claude Code sur les skills — code.claude.com/docs/en/skills | C | [lu] | `SKILL.md` sous 500 lignes ; description et `when_to_use` tronqués à 1 536 caractères ; 5 000 premiers tokens réattachés après compaction ; dossier `synced` réservé, préfixe `anthropic-skills` réservé ; hors Claude Code, seuls `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools` sont acceptés |
| C3 | Exemples Anthropic | C | voir X2 | |

## D · Formes, identités et studios

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| D1 | Shapes Gallery (Monika Michalczyk) | C | [lu 1re] | Formes SVG ; licence non indiquée : ne pas réutiliser sans la vérifier |
| D2 | brandarchives.xyz | C | [lu 1re] | Redirige vers une vente de domaine |
| D3 | Brand Archive (singulier) | P | [bloqué] 429 lors de la première enquête ; non retenté | Candidat pour la note du commanditaire |
| D4 | Ordinary Folk — ordinaryfolk.co | C | [lu] | Studio de motion design à Vancouver ; projets crédités : Distance, Google Doodle « Salsa », Rio 40°. Autre discipline |
| D5 | Processus du studio | C | [lu 1re] | Message, Design, Animation, Audio. Autre discipline ; utile pour « le script avant le style » |
| D6 | Play (expérimentations et ressources) | C | [lu 1re] | Fichiers After Effects et Cinema 4D ; seul « This is Nouns » déclare une licence (CC0). Autre discipline |

## E · Édition

Note brute : « Bloomberg covers – noble rat – acne paper – buffalo zine – nautilus ». Aucune couverture n'a été vue en image.

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| E1 | Businessweek par Commercial Type | C | [lu 1re] ; adresse fonctionnelle non retrouvée ici | Relance de 2010 (Tyrangiel, Turley) ; Neue Haas Grotesk ; Druk par Berton Hasebe ; variantes Stencil, Mono, Agate. Les deux citations (présence sur la page, « untouched by human hands ») viennent de la première enquête. Recoupé par recherche : Druk créé pour Turley, Druk Wide pour la section Etc. en 2013 |
| E2 | Businessweek par karlssonwilker | C | [lu 1re] | Système d'infographies ; guide standardisant couleurs, trames, traits, interlignage, angles |
| E3 | Noble Rot par All Purpose | C | [lu 1re] | Correspondance probable pour « noble rat ». Numéros 32 à 36, couvertures sérigraphiées |
| E4 | Acne Paper | C | [lu 1re] | Numéro 21, « Autoportrait » |
| E5 | Buffalo Zine | C | [lu 1re] | Numéro 22. Changement de format à chaque numéro : [mémoire] |
| E6 | Nautilus — nautil.us | C | [vu] 1440 et 390 px | Grille de cartes (image, titre serif centré, signature) ; fenêtre de consentement sur la colonne centrale au premier affichage ; lien d'évitement en premier dans l'ordre de tabulation. À 390 px le consentement occupe tout le premier écran : la disposition « en pile » décrite par la première enquête n'a pas été vue |

## F · Lumière, verre et shaders

Notes brutes : « Chroe reflectin - light and shadow - cubes and wave » ; « react three fiber - liquid glass.js -shader gradient - liquid logo ».

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| F0 | Piste « chrome, reflets, lumière, ombre, cubes, ondes » | C | note de travail | Pas de source. Le portrait d'A1 en est un exemple observé (blocs, lumière latérale) |
| F1 | Three.js | C | version relevée | `three` 0.187.0, MIT |
| F2 | React Three Fiber | C | version relevée | `@react-three/fiber` 9.8.2, MIT |
| F3 | ShaderGradient — ruucm/shadergradient | C | [lu] | `@shadergradient/react` 2.4.20, MIT. Configuration par props ou par chaîne d'URL. Le README ne dit rien du mouvement réduit : à gérer soi-même |
| F4 | Liquid Glass.js (plusieurs implémentations) | C | [recherche] ; versions relevées | `liquid-glass-js` 0.1.0 (MIT) ; dashersw/liquid-glass-js (dépend de html2canvas pour capturer la page) ; naughtyduk/liquidGL (`liquid-gl` 3.0.0, MIT, rastériseur intégré) ; `@ybouane/liquidglass` 1.0.3 (MIT). La note ne permet pas de dire laquelle est visée. Point commun : la capture du fond est l'étape coûteuse |
| F5 | « Liquid logo » | C | [recherche], non confirmé | Candidat : composant LiquidMetal de Paper Shaders (`@paper-design/shaders-react` 0.0.82, Apache 2.0), effet de métal liquide appliqué à un logo |

## G · Pinterest et storyboard

Note brute : « Pinterest API : generation prompt for a storyboard then animate ».

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| G1 | API Pinterest | C | [bloqué] la page de référence ne rend que sa navigation à la lecture de texte | Permissions et limites non vérifiées |
| G2 | Client officiel de recherche | P | [lu 1re] | `GET /search/pins` et `/search/boards` cherchent dans le compte de l'utilisateur ; `/search/partner/pins` (terme, pays) est en bêta et non ouverte à toutes les applications |

Chaîne décrite par la note, avec les rôles : la **recherche** de références est faite par l'utilisateur dans ses propres tableaux (seule recherche garantie par l'API) ; le **prompt** de storyboard est écrit par l'agent à partir de ces références ; les **images** sont produites par un générateur tiers ; l'**animation** relève d'un autre outil. Pour ce skill, seule la première étape compte, et elle a un repli : un dossier local de références fourni par le commanditaire. Une épingle est une inspiration, pas un asset réutilisable.

## H · Publications originales

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| H1 | Post Instagram Dc_2Y1qI0ZH | C | [bloqué] mur de connexion | Non retenté : pas de réutilisation de session |
| H2 | Post Instagram DcpLuSIvaSx, « The Builders » | C | [bloqué] mur de connexion | Idem |
| H3 | « viiual onthology jason swet » | C | non résolu | Recherche refaite avec visual ontology, visual anthology, Sweet, Swett, Sweeten : rien de concordant |
| H4 | Publication X de Bogdan | C | [bloqué] 402 lors de la première enquête | Non retenté |
| H5 | Patch (lien court) | C | [lu 1re] | Plateforme de jeux et de mods avec assets sous licence. Rapport avec les captures non établi |

## I · Vidéo, archives et audio

Autre discipline, utile quand un écran a besoin de médias réels.

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| I1 | Destockd | C | [non ouvert] | Vidéo de stock |
| I2 | Archival Footage / A/V Geeks | C | [non ouvert] | Films d'archives ; vérifier les droits titre par titre |
| I3 | Pexels et son API | C | [lu] | Clé d'API ; 200 requêtes par heure et 20 000 par mois par défaut ; lien visible vers Pexels et crédit du photographe demandés ; interdiction de reproduire le service |
| I4 | Openverse et son API | C | [bloqué] la page de l'API ne rend que son titre à la lecture de texte | Limites et authentification non vérifiées |
| I5 | real-sfx (Clipwing) | P | [lu 1re] | Son frontmatter YAML était invalide sur GitHub : raison de valider le sien |
| I6 | Earshot | P | [lu 1re] | « Ears for coding agents », MIT. Piste pour vérifier un rendu sonore à l'oreille, non essayée |
| I7 | Agent Reach | P | [lu 1re] | Réutilise la session du navigateur. Non utilisé, faute d'accord explicite |

## J · Lectures complémentaires

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| J1 | Lasseter, « Principles of Traditional Animation Applied to 3D Computer Animation », SIGGRAPH 1987 | R | [lu] par le résumé de SIGGRAPH Education (Y5) | Onze principes ; *solid drawing* absent |
| J2 | Emil Kowalski, « You Don't Need Animations » | R | [lu] | Les quatre citations de la première enquête sont confirmées ; exemple Raycast |
| J3 | Fondamentaux de Remotion | R | [non ouvert] | Vidéo programmée. Autre discipline |
| J4 | Google Fonts Knowledge | R | [non ouvert] | Vocabulaire typographique (x-height, tracking, leading) |
| J5 | W3C, Understanding 2.5.8 Target Size (Minimum) | R | [lu] | 24 × 24 px CSS, niveau AA, cinq exceptions (Spacing, Equivalent, Inline, User agent control, Essential) ; 2.5.5 vise 44 × 44 |
| J6 | W3C APG, combobox | R | [lu] | Définition, quatre comportements d'autocomplétion, clavier (flèches, Échap, Entrée, Alt+Bas), `aria-expanded`, `aria-controls`, `aria-activedescendant`, `aria-autocomplete` |
| J7 | MDN, `prefers-reduced-motion` | R | [lu] | « removes, reduces, or replaces motion-based animations » ; agrandir ou déplacer de grands objets peut déclencher des troubles vestibulaires |
| J8 | web.dev, INP | R | [lu] | Clics, touchers, touches ; ni survol ni défilement ; 200 ms et 500 ms au 75ᵉ centile ; trois phases |

## K · Outils 3D et autres voies de production

Tous [non ouvert], provenance C. Autre discipline, sauf quand un objet 3D devient le sujet d'un écran : il faut alors regarder ce que l'artiste peut encore modifier (maillage, textures, éclairage) et le poids du fichier livré au navigateur.

| Id | Référence | Usage |
|---|---|---|
| K1 | MCP for Blender | piloter Blender |
| K2 | BlenderProc | préparer des rendus |
| K3 | TRELLIS.2 | objet 3D depuis une image |
| K4 | Hunyuan3D (version 2 repérée) | objet 3D depuis une image |
| K5 | TripoSR | objet 3D depuis une image |
| K6 | ComfyUI | graphes de génération |
| K7 | Motion Canvas | animation programmée |
| K8 | Gaussian Splatting | reconstruction multivue |

## L · Galeries

Une galerie se choisit pour résoudre un problème précis de composant ou de lecture, pas pour y prendre un style.

| Id | Référence | Prov. | Statut | Notes | Problème qu'elle aide à résoudre |
|---|---|---|---|---|---|
| L1 | Scrolltide | C | [lu 1re] | Prompts à coller ; la page affichait 149 templates, 107 composants, 55 shaders ; chiffres du commanditaire non confirmés ; payant | aucun retenu |
| L2 | Scroll Shaders | C | [lu 1re] | « 117 shaders · 11 shelves » dans le héros, « All 164 » dans les tarifs ; payant, redistribution interdite | voir un shader avant d'en écrire un |
| L3 | Footer Design | C | [lu 1re] | Galerie filtrable par style | comparer des pieds de page à beaucoup de liens |
| L4 | CTA Gallery | C | [lu 1re] | Huit catégories, filtres par industrie | comparer des formulations d'action |
| L5 | Refero Styles | C | [lu 1re] | Systèmes extraits de sites réels en DESIGN.md, connexion MCP | relever les valeurs d'un site existant avant une retouche |

## M · Bibliothèques et systèmes

À comparer sur un composant concret. Aucune n'a été essayée dans les essais (pas de build).

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| M1 | HorizonX | C | [lu 1re] | Abonnement ; éditeurs de textures et de shaders |
| M2 | Originkit | C | [lu 1re] | Slogan seul lisible |
| M3 | Transitions.dev (Jakub Antalik) | C | [lu 1re] | Transitions nommées, « Motion Skill », MCP |
| M4 | beUI | C | [lu 1re] | Composants React, Framer Motion, Tailwind ; MIT pour la partie publique |
| M5 | Obsidian UI | C | [lu 1re] | React et Tailwind, MIT |
| M6 | Aceternity UI | C | [lu] | Composants à copier pour React et Next.js, Tailwind et Motion ; plus de 100 composants gratuits, offre payante pour gabarits et blocs ; exemples : Liquid Glass, Background Cubes Grid, Cloud Shader |
| M7 | Astryx (Meta) | C | [lu 1re] | Design system en bêta, React 19 et StyleX |
| M8 | Bencho | C | [lu 1re] | Démos classées par type d'interaction (Hover, Press, Drag, Loading…) : classement utile pour chercher par comportement |
| M9 | BoardUI | C | [lu 1re] | React Aria, Tailwind 4, TanStack Table ; tier gratuit MIT. Pertinent pour un outil de facturation avec build |
| M10 | Reverse UI | C | [lu 1re] | Composants animés, payant |

## N · Défilement et scènes vivantes

| Id | Référence | Prov. | Statut | Notes |
|---|---|---|---|---|
| N1 | Lenis — darkroomengineering/lenis | C | [lu] et mesuré | `lenis` 1.3.27, MIT. Enveloppe le défilement natif ; `lerp` 0,1 par défaut ; respecte le mouvement réduit par défaut ; pas de `scroll-snap` CSS natif (paquet `lenis/snap`) ; lissage interrompu au-dessus des iframes ; plafonds sur Safari. Mesure comparée au natif dans mouvement-et-interaction.md |
| N2 | GSAP et ScrollTrigger | C | [lu] | `gsap` 3.15.1. Licence « Standard no charge » en vigueur depuis le 30 avril 2025 : usage commercial gratuit, tous les plugins compris ; restriction pour les outils d'animation visuelle sans code concurrents de Webflow. Points relus : `scrub`, `pin` (animer les enfants), `snap`, `clamp()`, `normalizeScroll` |
| N3 | Vanta — tengbao | C | [lu 1re] ; version relevée | `vanta` 0.5.24, dernière publication en septembre 2022 : maintenance à l'arrêt apparent. Fonds animés sur three.js r134 ou p5.js ; `effect.destroy()` |
| N4 | React Bits — DavidHDev | C | [lu 1re] | Composants animés en quatre variantes. Licence MIT + Commons Clause à lire avant réutilisation. Le paquet npm homonyme `react-bits` (1.0.5, 2022) est un autre projet |
| N5 | « UI-UX-front desinger » | C | non identifié | Candidat [recherche] : nextlevelbuilder/ui-ux-pro-max-skill (MIT). Non confirmé. L'intention associée est reprise dans la critique des transitions : où suis-je, que vois-je, que puis-je faire |

## S · Entrées des captures

Auteur non identifié. Les captures 1 et 5 portent la même liste (S1). Renvois : F1 à F10 désignent les fiches de decouvertes.md ; « mvt » désigne mouvement-et-interaction.md ; « critique » désigne critique-navigateur.md.

### S1 · Répertoire esthétique (captures 1 et 5)

Statut retenu : répertoire de procédés à passer au test « procédé ou tic » (F1).

| Id | Entrée | Renvoi |
|---|---|---|
| S1-1 | Dithering | mvt, techniques ; Y10 ; observé sur A1 |
| S1-2 | ASCII over video | même test que S1-1 : matière du sujet ou filtre ? |
| S1-3 | Infinite canvases | mvt, techniques |
| S1-4 | Disco logos | F1 |
| S1-5 | Renaissance branding | F1 |
| S1-6 | Monet backgrounds | F1 |
| S1-7 | Dark gradient heroes | F1, F2 |
| S1-8 | Pixel loaders | observé sur A1 (« LOADING » en points) ; critique : attente avant contenu |
| S1-9 | Instrument Serif | F1 ; X7 sur la convergence des polices |
| S1-10 | One italic word | F10 |
| S1-11 | Cream backgrounds | F1 ; identité à préserver en retouche (F8) |
| S1-12 | All-caps eyebrows | F1 |
| S1-13 | Pulsing live dots | F1 |
| S1-14 | Sparkle icons | F1 |
| S1-15 | Liquid Glass | mvt, techniques ; F4 de la série F du corpus |
| S1-16 | Three icon cards | F1 |
| S1-17 | Decorative flowcharts | F1 |
| S1-18 | Endless marquees | mouvement sans geste : mvt, scène à l'arrêt |
| S1-19 | Squircles | F1 |
| S1-20 | Pretext text wrapping | B7 ; mvt, retours de ligne |

### S2 · Recettes d'interaction (capture 2)

Toutes traitées dans mvt, « Valeurs de départ et domaine de validité ».

| Id | Entrée | Id | Entrée |
|---|---|---|---|
| S2-1 | Ease-out for entrances | S2-11 | Enter from the trigger |
| S2-2 | Dropdowns at 150–250ms | S2-12 | Exit to the trigger |
| S2-3 | Stagger list rows by 30ms | S2-13 | No bounce on everyday UI |
| S2-4 | Scale to 0.97 on press | S2-14 | Don't tween while held |
| S2-5 | Stretch moving knobs 12% | S2-15 | Make exits 20% shorter |
| S2-6 | Stagger as details settle | S2-16 | Overlap old & new states |
| S2-7 | Arcs for object movement | S2-17 | Masks for reveals & colour |
| S2-8 | Pulse to confirm success | S2-18 | Crossfade icons + blur |
| S2-9 | Ease-in-out for moves | S2-19 | Rubber band past bounds |
| S2-10 | Start popovers at 0.95 | S2-20 | Reuse the same layoutId |

S2-6, S2-7, S2-8 et S2-17 n'ont pas de ligne propre dans le tableau de mvt : S2-6 suit S2-3, S2-7 suit le principe des arcs, S2-8 est une *secondary action*, S2-17 est un moyen de révélation à juger comme toute transition (mi-parcours, arrêt, retour).

### S3 · Vocabulaire du craft (capture 3)

| Id | Terme | Où il sert |
|---|---|---|
| S3-1 | Kerning | titres en grand corps |
| S3-2 | Optical centre | alignement à l'œil (S4-17, B2) |
| S3-3 | Tabular numbers | F6 |
| S3-4 | Layout shift | critique, tableau |
| S3-5 | Tracking | capitales et petits corps |
| S3-6 | Optimistic update | état d'erreur après échec : annuler visiblement |
| S3-7 | x-height | choix d'une police lisible en petit corps |
| S3-8 | Touch target | J5 ; critique, passe 7 |
| S3-9 | Leading | serré pour les titres, ouvert pour le texte |
| S3-10 | Origin-aware animation | S2-11, S2-12 |
| S3-11 | OKLCH | mvt, tension couleur ; Y8 |
| S3-12 | Widow | critique, passe 3 ; mvt, retours de ligne |
| S3-13 | Safe area | barres collantes sur mobile |
| S3-14 | Stagger | S2-3 |
| S3-15 | Line length | critique, passe 3 |
| S3-16 | Affordance | premier geste lisible sans consigne |
| S3-17 | Combobox | J6 |
| S3-18 | Interruptible animation | mvt ; X3 ; B2 |
| S3-19 | Progressive disclosure | détail à la demande dans un outil dense |
| S3-20 | Shared element transition | mvt, « même idée, trois niveaux » |

### S4 · Critique et corrections (capture 4)

| Id | Entrée | Renvoi |
|---|---|---|
| S4-1 | Delete filler badges | F1 |
| S4-2 | Drop redundant labels | F1 |
| S4-3 | Unitalicize random words | F10 |
| S4-4 | Mono only where needed | compositions, typographie de facturation |
| S4-5 | Use a design system | parcours, étape 1 ; F8 |
| S4-6 | Show the actual product | F1 ; critique, tableau |
| S4-7 | Enlarge the main feature | critique, passe 1 |
| S4-8 | Group with spacing | critique, passe 4 |
| S4-9 | Make headlines specific | test de perte |
| S4-10 | Emphasize the CTA | critique, passe 2 |
| S4-11 | Add an accent colour | critique, passe 2 ; pas en retouche (F8) |
| S4-12 | Keep icons consistent | F8 |
| S4-13 | Remove embellishments | F1 |
| S4-14 | Inner radius = outer − padding | B2 (rayons imbriqués) |
| S4-15 | Improve text contrast | Y8 ; B2 (APCA) |
| S4-16 | Wrap headlines properly | critique, passe 3 |
| S4-17 | Align by eye, not pixels | S3-2 ; X5 |
| S4-18 | Use tabular nums | F6 |
| S4-19 | Add loading states | critique, passe 6 |
| S4-20 | Animate useful feedback | mvt, la fréquence décide |

## X · Découvertes de la première enquête

| Id | Référence | Statut | Notes |
|---|---|---|---|
| X1 | Skill authoring best practices, Anthropic | [lu] | `name` : 64 caractères, minuscules, chiffres, tirets, sans « anthropic » ni « claude » ; `description` : 1 024 caractères, troisième personne ; corps sous 500 lignes ; références à un niveau ; sommaire au-delà de 100 lignes ; pas d'information datée ; tester avec une instance neuve |
| X2 | SKILL.md du skill frontend-design d'Anthropic | [lu] | Part du sujet (« Ground your designs in the subject matter ») ; liste de marqueurs de rendu par défaut qui recoupe S1 ; processus en deux passes avec croquis ASCII. Le nombre de lignes n'a pas été recompté |
| X3 | Apple, WWDC 2018, session 803, « Designing Fluid Interfaces » | [lu] transcription | Citations confirmées : interface redirigeable, suivi un pour un, trajets d'entrée et de sortie cohérents, amortissement de 100 % au départ, dépassement pour les gestes à élan. Pensé pour le tactile natif |
| X4 | Rauno Freiberg, « Invisible Details of Interaction Design », juillet 2023 | [lu] | Fréquence et nouveauté ; contre-exemples où le mouvement aide (cohérence spatiale, élan conservé) |
| X5 | Linear, « How we redesigned the Linear UI (part II) », 28 mars 2024 | [lu] | Karri Saarinen, Yann-Edern Gillet, Andreas Eldh, Romain Cascino. Trois variables de thème au lieu de 98 ; LCH ; navigation écartée ; stress tests ; environ six semaines |
| X6 | Jakob Nielsen, « Response Times: The 3 Important Limits » | [lu] | 0,1 s, 1 s, 10 s ; d'après Miller 1968 et Card et al. 1991 |
| X7 | « Improving frontend design through Skills », Anthropic, 12 novembre 2025 | [lu] | « Distributional convergence » ; consigne « at the right altitude » ; retour vers d'autres choix communs (Space Grotesk) |
| X8 | Radio Garden — radio.garden | [vu] 1440 et 390 px, avant et après lecture, vue Search (le globe n'est pas apparu dans les captures en rendu logiciel) ; [lu] archive Beeld & Geluid | Crédits selon l'archive : concept et production Studio Puckey avec Moniker ; technologie Studio Puckey ; design, UI et UX Studio Puckey avec Moniker et Phillip Bührer ; développé en coordination avec le Netherlands Institute for Sound and Vision. Voir Y1 |
| X9 | trust-map.com et articles Codrops | voir A3, A4 | |

## Y · Découvertes de l'enquête propre

Toutes extérieures aux liens fournis. Provenance E.

| Id | Référence | Statut | Axe |
|---|---|---|---|
| Y1 | Dutch Design Awards 2017, galerie « Radio Garden » (Studio Puckey, Moniker) — dutchdesignawards.nl/en/gallery/radio-garden/ | [lu] | Q1, Q2 |
| Y2 | Adam Clark Estes, « A Peek Inside the Design Process at Bloomberg Businessweek », 2 février 2012 (repris par Yahoo News) | [lu] | Q1 |
| Y3 | « Richard Turley interviewed », magCulture, 28 juin 2024 (entretien d'Arjun Basu, podcast The Full Bleed) | [lu] | Q1 |
| Y4 | Nicki Vance, « Designing interactive tables: keyboard navigation and selection », Moneyhawk, 23 octobre 2017 — kevinlynagh.com/moneyhawk/archive/blog/ | [lu] | Q2, outil dense au clavier |
| Y5 | SIGGRAPH Education, HyperGraph, résumé de Lasseter 1987 | [lu] | mouvement |
| Y6 | Bay-Wei Chang et David Ungar, « Animation: From Cartoons to the User Interface », UIST 1993, p. 45–55 — bibliography.selflanguage.org/_static/animation.pdf | [lu] PDF | mouvement |
| Y7 | Jeffrey Heer et George Robertson, « Animated Transitions in Statistical Data Graphics », IEEE TVCG 13(6), 2007 — homes.cs.washington.edu/~jheer/files/2007-AnimatedTrans-InfoVis.pdf | [lu] PDF, résumé et protocole | mouvement, contre-exemple |
| Y8 | Daryl Koopersmith et Wilson Miner, « Designing accessible color systems », Stripe, 15 octobre 2019 — stripe.com/blog/accessible-color-systems | [lu] | Q3, couleur |
| Y9 | W. J. Doherty et A. J. Thadani, « The Economic Value of Rapid Response Time », IBM, 1982 — vm.ibm.com/devpages/jelliott/evrrt.html | [bloqué] certificat invalide ; connu par sources secondaires (Laws of UX, Dave Rupert) | repères UX |
| Y10 | Surma, « Ditherpunk — The article I wish I had about monochrome image dithering », 4 janvier 2021 — surma.dev/things/ditherpunk/ | [lu] | Q4 |
| Y11 | George A. Miller, « The Magical Number Seven, Plus or Minus Two », Psychological Review 63, 1956 — psychclassics.yorku.ca/Miller/ | [lu] | repères UX |
| Y12 | Nelson Cowan, « The magical number 4 in short-term memory », Behavioral and Brain Sciences 24(1), 2001 | [recherche] résumé | repères UX |
| Y13 | MDN, `text-wrap-style` | [lu] | Q3 |
| Y14 | Chrome for Developers, View Transitions | [lu] | Q4 |
| Y15 | MDN, « Using the View Transition API » | [lu] | Q4 |
| Y16 | RFC 9413, « Maintaining Robust Protocols », M. Thomson et D. Schinazi, juin 2023 | [lu] | repères UX |
| Y17 | Jakob Nielsen, « End of Web Design », 22 juillet 2000 | [lu] | repères UX |
| Y18 | Paul M. Fitts, 1954, Journal of Experimental Psychology (PDF localisé : cs303.stanford.edu/papers/1954-Fitts.pdf) | [recherche] | repères UX |
| Y19 | W. E. Hick 1952 ; R. Hyman 1953 | [recherche] sources secondaires | repères UX |
| Y20 | MDN, Media Session API | [lu] | critique, audio |
| Y21 | W3C, Understanding 2.4.11 Focus Not Obscured (Minimum) | [lu] | critique |
| Y23 | Chrome DevTools, émulation des media features CSS | [lu] | critique |
| Y24 | Microsoft Typography, registre des fonctions OpenType, `tnum` | [lu] | Q3, facturation |
| Y26 | Paper Shaders, Liquid Metal — shaders.paper.design/liquid-metal | [recherche] | candidat pour F5 |
| Y27 | nextlevelbuilder/ui-ux-pro-max-skill | [recherche] | candidat pour N5 |
| Y29 | Résumé daily.dev de l'article Codrops « Relighting Images with Depth Maps and Three.js » | [lu] secondaire | A4 |

| Y30 | Archives sonores du CNRS–Musée de l'Homme — archives.crem-cnrs.fr | [lu] par la session d'essai du brief 1, non relu par l'examinateur | boucle de référence (exemple de SKILL.md) |

Les numéros Y22, Y25 et Y28 ne sont pas attribués. Y30 a été trouvé par une session d'essai : provenance « essai ».

## Captures Plurtix et Pluto

| Capture | Identification | Statut |
|---|---|---|
| Plurtix | plurtix.com est une billetterie sans rapport avec le titre. La phrase « Ship the automation, Not the glue code » reste introuvable par recherche exacte | origine ouverte |
| Pluto | talentpluto.com affiche bien « Your career needs an agent. » et « Sign up » | [vu] 1440 et 390 px : l'image actuelle du héros est une scène de nuit dans une voiture, avec une citation en surimpression. La composition à l'escalier n'est pas en ligne à cette date (version antérieure ou variante) |

## Pistes restées ouvertes

- H1, H2, H4 : publications derrière un mur de connexion ou de paiement.
- H3 : « viiual onthology jason swet ».
- B8 « awesime design image », B9 « 23.js », F5 « liquid logo », N5 « UI-UX-front desinger » : candidats sans confirmation.
- Origine de la capture Plurtix ; version du site Pluto montrant l'escalier.
- A1 : geste réel, son, capteurs de mouvement, comportement sur un vrai téléphone et cause exacte de la bascule vers A2.
- A3 : parcours de la carte 3D elle-même dans chacun des deux modes, au clavier et au doigt, une fois le tutoriel passé.
- A4 : lecture directe des trois tutoriels Codrops ; lien entre le premier et le portrait.
- E1 à E5 : aucune couverture vue en image ; adresse de la page Commercial Type sur Businessweek.
- Y9 : texte d'origine de Doherty et Thadani.
- G1, I4 : permissions et limites des API Pinterest et Openverse.
- Un site d'archive sonore avec étude de cas publiée par ses auteurs.

## Reconsultation des conventions — 17 novembre 2026

C2 — [documentation officielle Claude Code](https://code.claude.com/docs/en/skills), texte relu : frontmatter en première ligne, description pour la sélection, références chargées à la demande, corps recommandé sous 500 lignes et réattachement limité aux 5 000 premiers tokens après compaction. Le choix de champs portables `name` et `description` est conservé. La découverte du dossier a été constatée dans le catalogue natif du CLI ; sa sélection par le modèle reste non évaluée à cause de la limite de session.

X3 — [WCAG : taille minimale des cibles](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html), texte relu : 24 px concerne le minimum avec exceptions d’espacement et de contexte ; 44 px est une cible renforcée, retenue ici pour les commandes tactiles principales. Les mesures brutes des scripts sont des indices à examiner, pas un verdict automatique de conformité.
