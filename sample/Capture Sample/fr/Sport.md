### Sport

[[Capture Sample/Start|Choisir une langue]]

#### Préparation

Activez Suivi sportif. Aucun identifiant nécessaire. Saisissez le poids quotidien en kg en haut pour tracer la courbe, ou saisissez un lien ou un nom stable, chargez les choix, sélectionnez les groupes musculaires puis enregistrez.

Résultat : propriété `weight` dans `daily/YYYY-MM-DD.md` et `data/exercise.json`. Les identifiants musculaires sont communs aux langues ; le schéma fourni propose les vues homme/femme et face/dos, synchronisées avec les cases à cocher.

Les chemins ci-dessus sont relatifs à Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "exercise", lang: "fr" });
```

[[Capture Sample/fr/Demarrer|Retour au guide]]
