# data-chartes-homepage

Homepage pour data.chartes.psl.eu

## Lancement rapide

Elle doit donc être servie en HTTP (via un serveur local) pour éviter les erreurs de CORS :

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000/
```

## Pages

- `index.html` : le catalogue ;
- `legal.html` : mentions légales, liées depuis le pied de page. Elle partage `styles.css` et le bandeau de `script.js` ; penser à mettre à jour sa date de dernière mise à jour à chaque modification.

## Ajouter ou modifier une ressource

Utiliser `resources.json`.

- `facets` déclare les rubriques de filtres, dans l'ordre d'affichage. `"open": true` ouvre une rubrique par défaut (sur téléphone, elles restent toutes repliées) :
  - Catégories, Type de dépôt, Protocole : cases à cocher, avec leurs options et leurs pictogrammes ;
  - Dates extrêmes : `"type": "range"`, un double curseur dont les bornes sont calculées à partir du champ `dates` des ressources. Une ressource est retenue si sa période chevauche l'intervalle choisi ; les ressources sans dates sont exclues dès que l'intervalle est restreint.
- `resources` liste les cartes, dans l'ordre d'affichage. Champs :
  - `title`, `description` ;
  - `category`, `repositories`, `protocols` : reprennent les `value` des options de facettes ;
  - `dates` *(facultatif)* : dates extrêmes, par exemple `"1326-1504"` ;
  - `url` *(facultatif)* : destination du bouton « Accéder à la ressource » de la carte dépliée, ouverte dans un nouvel onglet. Sans `url`, la carte affiche « Lien à venir » ;
  - `docUrl` *(facultatif)* : lien « Documentation » affiché en bas de la carte (outils), ouvert dans un nouvel onglet ;
  - `viewerUrl` *(facultatif)* : petite icône « œil » en bas de la carte (manifestes), qui ouvre la visionneuse IIIF dans un nouvel onglet. La visionneuse ne sait pas encore ouvrir directement une collection : le lien mène à sa page d'accueil, où l'on choisit la collection dans la liste ;
  - `tags` *(facultatif)* : étiquettes textuelles, par exemple `["Python"]` ;
  - `image` *(facultatif)* : `{ "src": "images/…" }` pour une image patrimoniale recadrée, ou `{ "src": "images/logos/…", "fit": "logo" }` pour un logo affiché en entier. `source` *(facultatif, non affiché)* : adresse d'origine de l'image (notice, fichier), pour en retrouver la provenance et les droits.

