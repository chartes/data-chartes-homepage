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

Tout se passe dans `resources.json` :

- `facets` déclare les rubriques de filtres (Catégories, Type de dépôt, Protocole), leurs options et leurs pictogrammes ;
- `resources` liste les cartes. Les champs `category`, `repositories` et `protocols` reprennent les `value` des options. `url` et `image` sont facultatifs ; sans `url`, la carte affiche « Lien à venir » ;
- `notice` est le bandeau signalant un catalogue de démonstration. Supprimer ce champ quand les données définitives sont en place.

Les ressources actuelles sont des **fixtures** reprises de la maquette. Pour toute nouvelle image, documenter sa source et ses droits dans `IMAGES_SOURCES.md`.
