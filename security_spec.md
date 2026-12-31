# Spécification de sécurité Firestore — ONG Kouri (Étape b)

## 1. Invariants de données

1. **Isolation stricte des données personnelles (PII)** : les documents `candidatures` et `messages_contact` contiennent des noms, téléphones et e-mails. Ils ne sont **jamais** lisibles par un visiteur ou un compte non administrateur.
2. **Suivi anonyme sans énumération** : `suivi_candidatures/{trackingCode}` ne contient aucune donnée personnelle (seulement `trackingCode`, `status`, `type`, `offerTitle`, `createdAt`, `updatedAt`). La lecture directe (`get`) exige un code exact au format `KR-AAAA-XXXXXX`, et `list` est réservé à l'administrateur.
3. **Création atomique** : une candidature ne peut être créée que si son document `suivi_candidatures/{trackingCode}` correspondant est créé dans le même lot (`existsAfter`).
4. **Intégrité des champs et horodatages** : chaque création exige `status == 'recue'`, `consentement == true` (pour les candidatures), `read == false` (pour les messages de contact), et `createdAt == request.time`.
5. **Administrateur vérifié** : le rôle `isAdmin()` exige `request.auth.token.email_verified == true` avant de tester l'e-mail amorcé ou la présence dans `/admins/{uid}`.

## 2. Les 12 scénarios d'attaque (« Dirty Dozen ») à bloquer

1. **Lecture anonyme des candidatures** : `GET /candidatures/app-1` sans authentification → `PERMISSION_DENIED`.
2. **Énumération du suivi** : `LIST /suivi_candidatures` sans être admin → `PERMISSION_DENIED`.
3. **Usurpation d'e-mail admin non vérifié** : `GET /candidatures` avec `email: "youssoufmahamadou@gmail.com"` et `email_verified: false` → `PERMISSION_DENIED`.
4. **Candidature sans consentement** : `CREATE /candidatures/app-2` avec `consentement: false` → `PERMISSION_DENIED`.
5. **Auto-validation de candidature** : `CREATE /candidatures/app-3` avec `status: "retenue"` → `PERMISSION_DENIED`.
6. **Champ fantôme (« Shadow Field »)** : `CREATE /candidatures/app-4` avec champ supplémentaire `isVerified: true` → `PERMISSION_DENIED`.
7. **Candidature orpheline sans suivi** : `CREATE /candidatures/app-5` sans créer `suivi_candidatures/{code}` dans le même lot → `PERMISSION_DENIED`.
8. **Taille de fichier abusive (> 5 Mo)** : `CREATE /candidatures/app-6` avec `cvFileSize: 9000000` → `PERMISSION_DENIED`.
9. **ID empoisonné** : `CREATE /messages_contact/a..200caractères..` ou contenant des espaces → `PERMISSION_DENIED`.
10. **Falsification d'horodatage** : `CREATE /messages_contact/msg-1` avec `createdAt` antérieur à `request.time` → `PERMISSION_DENIED`.
11. **Lecture des offres inactives par un visiteur** : `GET /offres_emploi/offre-fermee` (`active: false`) → `PERMISSION_DENIED`.
12. **Auto-attribution du rôle admin** : `CREATE /admins/{uid}` par un utilisateur non admin → `PERMISSION_DENIED`.
