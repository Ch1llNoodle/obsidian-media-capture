### Lecture

[[Capture Sample/Start|Choisir une langue]]

#### Préparation

Activez Suivi de lecture. Aucun identifiant n’est nécessaire pour les pages quotidiennes. Saisissez le livre et la date, chargez la progression, indiquez les pages et enregistrez. Un même titre désigne un même livre ; rechargez après un changement. Pour synchroniser aussi les surlignages WeRead, configurez la clé API WeRead facultative dans Services (QR code pris en charge).

Résultat: data/reading.json, la note quotidienne exemple de la date choisie et reading/<Livre>.md pour les surlignages WeRead.

Les chemins ci-dessus sont relatifs à Capture Sample.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "reading", lang: "fr" });
```

[[Capture Sample/fr/Demarrer|Retour au guide]]
