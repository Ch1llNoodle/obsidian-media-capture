### Cours

[[Capture Sample/Start|Choisir une langue]]

#### Préparation

Activez Suivi des séries. Les vidéos multi-épisodes et collections Bilibili ne nécessitent aucune clé ; les playlists YouTube fonctionnent sans clé par défaut, ou ajoutez une clé YouTube Data API v3 facultative dans les connexions pour les playlists de plus de 100 vidéos.

Résultat : `data/courses.json` et la note quotidienne exemple du jour dans `daily`. Cocher un épisode inclut les épisodes précédents non vus ; décocher ne touche que cet épisode. Utilisez Actualiser les épisodes ou Dissocier selon vos besoins.

Les chemins ci-dessus sont relatifs à Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "courses", lang: "fr" });
```

[[Capture Sample/fr/Demarrer|Retour au guide]]
