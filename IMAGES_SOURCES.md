# Inventaire des images

Inventaire des visuels utilisés par la page d'accueil de data.chartes.psl.eu (état au 5 novembre 2026).

## Vignettes des cartes

Toutes les vignettes proviennent du dépôt de configuration des éditions électroniques de l'École :
[chartes/dots-vue-elec-settings](https://github.com/chartes/dots-vue-elec-settings/tree/dev) (branche `dev`).
Ce dépôt ne déclare pas de licence. Leur réutilisation sur ce site a été **validée par l'ENC** (échange du 5 novembre 2026).

Traitement appliqué : redimensionnement à 720 px maximum, conversion en JPEG, suppression des métadonnées.
Deux images ont aussi été recadrées (voir la colonne « Fichier source »).

Les vignettes sont décoratives (`alt=""`). Elles ne reproduisent pas la ressource décrite par la carte.
Les crédits sont affichés dans le pied de page, sous « Crédits iconographiques ».

| Fichier local | Thème | Document représenté | Fichier source | Carte | Crédit affiché | Points à confirmer |
|---|---|---|---|---|---|---|
| `images/cartulaires-carte-environs-paris.jpg` | Cartographie ancienne | Carte des environs de Paris, détail portant la mention « Département de Paris » | [`cartulaires/assets/images/logo_cartulaires.png`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/cartulaires/assets/images/logo_cartulaires.png) | Cartulaires (textes) | École nationale des chartes – PSL, visuel de l'édition des cartulaires | Carte d'origine (Cassini ou carte de l'époque révolutionnaire ?), institution de conservation |
| `images/dubourg-portrait-grave.jpg` | Portrait gravé | Portrait gravé d'un homme portant une fraise | [`dubourg/assets/images/logo_dubourg.png`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/dubourg/assets/images/logo_dubourg.png) | Dubourg | École nationale des chartes – PSL, visuel de l'édition Dubourg | Identité du personnage, graveur, institution de conservation |
| `images/edit-de-nantes-1598.jpg` | Chartes, diplomatique | Édit de Nantes, avril 1598 : mention dorsale, initiale et suscription « Henry par la grace de Dieu Roy de France et de Navarre » | [`edits/assets/images/banner_edits.png`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/edits/assets/images/banner_edits.png) (recadré sur la partie gauche, 640 × 372 px) | Cartulaires (images) | Archives nationales, d'après l'estampille visible sur le document | Cote exacte et notice des Archives nationales (estampille « Archives – Sect. hist. – du Royaume ») |
| `images/archives-nationales-galerie.jpg` | Archives | Galerie de rayonnages d'archives (« AN galerie Parlement », d'après le nom du fichier) | [`testaments/assets/images/AN_galerie_Parlement.png`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/testaments/assets/images/AN_galerie_Parlement.png) | Nakalator | École nationale des chartes – PSL (crédit photographique à préciser) | Lieu (Archives nationales ?) et auteur de la photographie |
| `images/carte-paris-detail.jpg` | Cartographie ancienne | Carte de Paris et de ses environs (détail : Montmartre, le Roule, Vaugirard) | [`cartulaires/assets/images/banner_cartulaires.png`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/cartulaires/assets/images/banner_cartulaires.png) (recadré, 560 × 351 px à partir de x = 1180) | Cartulaires (manifestes IIIF) | École nationale des chartes – PSL, visuel de l'édition des cartulaires | Carte d'origine et institution de conservation |
| `images/ducange-glossarium-favre.jpg` | Livre ancien | Du Cange, *Glossarium mediae et infimae latinitatis*, édition Favre, dix volumes reliés | [`ducange/assets/images/glossarium_favre_10vol.jpg`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/ducange/assets/images/glossarium_favre_10vol.jpg) | Ducange | École nationale des chartes – PSL, visuel de l'édition du Ducange | Auteur de la photographie, exemplaire photographié |
| `images/formulaire-morchesne.jpg` | Diplomatique | Formulaire d'Odart Morchesne, « Table de ce present prothocolle » (date « 1426 » en marge) | [`formulaires/assets/images/logo_morchesne.png`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/formulaires/assets/images/logo_morchesne.png) | DoTS (documentation) | École nationale des chartes – PSL, visuel de l'édition des formulaires | Manuscrit, cote et institution de conservation |
| `images/armorial-revel-montferrand.jpg` | Enluminure, armorial | « La ville et chastiau de Montferrand », Armorial de Guillaume Revel (XVe siècle) | [`montferrand/assets/images/couv_montferrand.jpg`](https://github.com/chartes/dots-vue-elec-settings/blob/dev/montferrand/assets/images/couv_montferrand.jpg) | Thunderdots (documentation) | École nationale des chartes – PSL, visuel de l'édition de Montferrand | Probablement BnF, ms. Français 22297 ; l'estampille rouge n'est pas lisible à cette résolution. Mention « Source gallica.bnf.fr / BnF » à ajouter si l'origine Gallica est confirmée |

### Fichiers du dépôt non retenus

Ces fichiers pourront servir à de futures cartes :

- `ducange/assets/images/C._du_Cange.jpg` : portrait gravé de Charles du Fresne du Cange ;
- `edits/assets/images/edits.png` : acte royal imprimé avec une initiale ornée (« Charles par la grace de Dieu… ») ;
- `montferrand/assets/images/couv_montferrand2.jpg` : version large de la vue de Montferrand ;
- `sanctoral_elec/assets/images/sanctoral_200.jpg` : page de manuscrit enluminée, trop petite (200 px) pour une vignette ;
- `default/assets/images/banner_default.png` : collage pâli, inutilisable image par image.

### Thèmes non couverts

Ces thèmes de la section 6 du CLAUDE.md n'ont pas encore de visuel :

- **École nationale des chartes – PSL** : aucune photographie de l'établissement ;
- **Héraldique au sens strict** : armoiries ou blasons. L'Armorial de Revel est présent, mais par une vue de ville.

## Logos et pictogrammes

| Fichier local | Logo | Source | Modification |
|---|---|---|---|
| `images/logos/enc-psl.svg` | École nationale des chartes – PSL | [dots-suite/dots-vue `src/assets/images/logo_enc_red_small.svg`](https://github.com/dots-suite/dots-vue/blob/master/src/assets/images/logo_enc_red_small.svg) | Aucune |
| `images/logos/dots.svg` | DoTS, utilisé pour le protocole DTS | Tracés repris de [dots-suite/dots-vue `src/assets/images/DotsLogo.vue`](https://github.com/dots-suite/dots-vue/blob/master/src/assets/images/DotsLogo.vue) | Extrait du composant Vue vers un SVG autonome. Couleurs figées (#1b2c39, #cc3e46), relevées sur `logo_dots.png` du même dépôt |
| `images/logos/nakala.svg` | Nakala | [dots-suite/dots-vue `src/assets/images/logo_nakala.svg`](https://github.com/dots-suite/dots-vue/blob/master/src/assets/images/logo_nakala.svg) | Aucune |
| `images/logos/iiif.svg` | IIIF | [IIIF/website `source/.old/img/iiif-logo-pre.svg`](https://github.com/IIIF/website/blob/main/source/.old/img/iiif-logo-pre.svg) | Aucune |
| `images/logos/github.svg` | GitHub (« mark ») | [primer/octicons `icons/mark-github-24.svg`](https://github.com/primer/octicons/blob/main/icons/mark-github-24.svg) | Couleur de remplissage #1f2328 ajoutée |
| `images/logos/gitlab.svg` | GitLab (tanuki actuel) | [gitlab-org/gitlab `app/assets/images/logo.svg`](https://gitlab.com/gitlab-org/gitlab/-/blob/master/app/assets/images/logo.svg) | Attributs `class` retirés |

Les logos de tiers (GitHub, GitLab, IIIF, Nakala) sont des marques de leurs détenteurs. Ils sont employés ici seulement pour signaler où une ressource est déposée et quel protocole elle utilise.
