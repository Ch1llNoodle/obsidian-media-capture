> [English](Service-connections.md) · [简体中文](Service-connections-zh-CN.md) · **Français** · [日本語](Service-connections-ja.md) · [Deutsch](Service-connections-de.md)

Après avoir activé un module ou sélectionné une source quotidienne, ouvrez **Paramètres → Media Capture → Services**. Seuls les identifiants requis par vos fonctions actives s’affichent (Amap est partagé entre recherche de lieux et météo).

> [!NOTE]
> Les champs sont masqués par défaut ; le bouton œil les révèle temporairement. Une valeur renseignée indique un enregistrement sauvegardé, **pas** un test de connexion réussi.

## Référence des identifiants

| Usage | Fournisseur | Valeur à renseigner |
| --- | --- | --- |
| **Séries** | TMDB | `API Read Access Token` (pas une clé API v3) |
| **Listes de cours / vidéos** | YouTube | Clé Data API v3 (facultative ; laissez vide pour l’analyse sans clé ; Bilibili sans clé) |
| **Surlignages de lecture** | WeRead | Clé API facultative (`wrk-...`, sous **Lecture**) : cliquez sur **Scanner QR** dans Services pour l’obtenir via WeChat (seule la clé API est conservée, les cookies temporaires sont supprimés) ou saisissez-la manuellement. |
| **Études** | Maimemo | Jeton Open API |
| **Lieux et météo** | Amap | Clé Web Service |
| **Localisation** | Tencent Maps | Clé de localisation |
| **Message** | DeepSeek | Clé API |
| **Poésie** | Jinrishici | User Token |
| **Phase lunaire** | `wttr.in` | Aucun |
| Douban | Douban | Activez Douban. Dans Media Capture → Services, sélectionnez **Connexion par QR code** et scannez le code avec l’application Douban (la session est vérifiée avant d’être enregistrée). |

### Fonctions sans clé de service

- **Capture de médias**, **Sport**, **Journal des tâches** et le suivi des pages dans **Lecture** ne nécessitent aucune de ces clés.

## Sécurité et stockage

> [!WARNING]
> Créez vos identifiants depuis l’espace API/développeur de votre propre compte et collez-les **uniquement** dans les paramètres du plugin — jamais dans une page exemple, une note Markdown ou un dépôt public.

- Désactiver une fonction masque ses champs sans supprimer les valeurs enregistrées.

### Synchronisation des identifiants

La synchronisation chiffrée est disponible depuis la version 0.25.0. Utilisez la même version du plugin sur tous les appareils. Par défaut, les nouveaux identifiants restent sur cet appareil.

1. Sur l’appareil où les identifiants sont les plus complets, ouvrez **Services → Activer la synchronisation chiffrée**. Créez et confirmez une phrase secrète unique de 12 caractères minimum.
2. Synchronisez `.obsidian/plugins/media-capture/data.json`. Une fois le fichier reçu, choisissez **Services → Déverrouiller les identifiants** sur les autres appareils et saisissez la même phrase.

Le plugin chiffre les identifiants avec AES-256-GCM. Le stockage local des secrets conserve la clé de déverrouillage. La phrase secrète reste hors des fichiers synchronisés. Les modifications et suppressions sont répercutées. Conservez la phrase séparément. Si l’appareil ne peut pas conserver la clé, déverrouillez à nouveau après le redémarrage du plugin.

Après la synchronisation, les identifiants locaux sont effacés. Sauvegardez ceux propres à cet appareil avant le déverrouillage. La synchronisation inclut les services désactivés. En cas de perte des paramètres chiffrés, restaurez `data.json` depuis un appareil synchronisé. Les identifiants en clair sont refusés.

Sur le second appareil, choisissez **Vérifier la session** pour Douban ou **Vérifier la clé** pour WeRead si ce service est configuré. Cette requête en ligne vérifie l’accès sans importer de collections ni de passages. En cas de succès, aucun nouveau scan n’est nécessaire.

## Requêtes réseau et confidentialité

La capture, la recherche, la synchronisation, la connexion QR, la vérification et les modèles du jour peuvent contacter les services. La réparation facultative au démarrage peut télécharger des images. En cas d’échec, une couverture Douban distante peut être chargée à la lecture.

- **DeepSeek** reçoit la consigne définie par votre modèle.
- **Tencent IP**, la météo **Amap** et **`wttr.in`** reçoivent la requête de localisation correspondante.
- Les titres, prévisions météo et erreurs renvoyés par les services conservent leur langue d’origine.

En cas d’échec, vérifiez le type d’identifiant, l’accès réseau et les droits du compte. Voir [Dépannage](Troubleshooting-fr.md).

---

[← Modules](Modules-fr.md) · [Coffre exemple →](Sample-vault-fr.md)
