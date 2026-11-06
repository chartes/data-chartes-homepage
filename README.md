# data-chartes-homepage
Homepage for data.chartes.psl.eu

Site statique (HTML, CSS, JavaScript natif), sans dépendance ni étape de compilation.

## Lancer en local

La page charge `resources.json` avec `fetch`. Elle doit donc être servie en HTTP : ouvrir `index.html` directement depuis le disque ne fonctionne pas.

```sh
python3 -m http.server 8000
# puis ouvrir http://localhost:8000/
```

## Ajouter ou modifier une ressource

Tout se passe dans `resources.json`.

- `facets` déclare les rubriques de filtres, dans l'ordre d'affichage :
  - Catégories, Type de dépôt, Protocole : cases à cocher, avec leurs options et leurs pictogrammes ;
  - Dates extrêmes : `"type": "range"`, un double curseur dont les bornes sont calculées à partir du champ `dates` des ressources. Une ressource est retenue si sa période chevauche l'intervalle choisi ; les ressources sans dates sont exclues dès que l'intervalle est restreint.
- `resources` liste les cartes, dans l'ordre d'affichage. Champs :
  - `title`, `description` ;
  - `category`, `repositories`, `protocols` : reprennent les `value` des options de facettes ;
  - `dates` *(facultatif)* : dates extrêmes, par exemple `"1326-1504"` ;
  - `url` *(facultatif)* : lien principal, ouvert dans un nouvel onglet ; la carte entière est cliquable. Sans `url`, la carte affiche « Lien à venir » ;
  - `docUrl` *(facultatif)* : lien « Documentation » affiché en bas de la carte (outils), ouvert dans un nouvel onglet ;
  - `tags` *(facultatif)* : étiquettes textuelles, par exemple `["Python"]` ;
  - `image` *(facultatif)* : `{ "src": "images/…" }` pour une image patrimoniale recadrée, ou `{ "src": "images/logos/…", "fit": "logo" }` pour un logo affiché en entier.

Pour toute nouvelle image, documenter sa source et ses droits dans `IMAGES_SOURCES.md`.
