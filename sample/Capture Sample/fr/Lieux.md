### Lieux

[[Capture Sample/Start|Choisir une langue]]

#### Préparation

Activez Suivi des lieux et renseignez une clé Amap Web Service. Recherchez un mot-clé et éventuellement une ville, puis choisissez un lieu pour enregistrer la visite du jour.

Résultat: Notes dans places et propriété places de la note quotidienne exemple du jour.

Les chemins ci-dessus sont relatifs à Capture Sample.

Après sauvegarde, la note quotidienne du jour s’ouvre. Vérifiez sa propriété `places` et suivez le lien vers le lieu. Sélectionner le même lieu réutilise sa note et conserve un seul lien de visite. La liste ci-dessous permet de réordonner ou retirer les visites du jour (tout en gardant la note du lieu) et de réutiliser un lieu enregistré ; avec le plugin Maps, ouvrez `Capture Sample/Places.base` pour afficher la carte.

```dataviewjs
await dv.view("Capture Sample/scripts/demo", { module: "places", lang: "fr" });
```

[[Capture Sample/fr/Demarrer|Retour au guide]]
