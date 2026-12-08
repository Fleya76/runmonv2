# Backlog de la factory

Tâches que la factory peut prendre, de la plus prioritaire à la moins prioritaire. Tirées de la
checklist « Avant la bêta » ([stratégie § 6](../strategie/strategie-de-lancement.md)).

- `prête` : le worker peut la prendre si une directive validée la vise.
- `sans risque` : le worker peut la prendre même sans validation du jour.
- `humain` : la factory ne peut pas la faire (appareil, démarche, compte externe) ; le PM la rappelle
  seulement.

La PR qui termine une tâche passe son état à `faite` dans ce fichier.

| ID    | Tâche                                                                                                                                                                                        | Type        | État     |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------- |
| F-010 | Événements fins en interne (onboarding, sortie démarrée/terminée, tracé perdu, combat, mission, duel), avec le même consentement que l'ADR 0031 et sans outil tiers : ADR, puis API + mobile | prête       | à faire  |
| F-001 | Feature flag pour limiter territoires et équipes à la ville pilote (API + mobile, tests compris)                                                                                             | prête       | à faire  |
| F-002 | Onboarding de 60 secondes jusqu'à la première récompense : audit du parcours actuel, puis spec (`write-spec`) à valider                                                                      | prête       | à faire  |
| F-003 | Suppression de compte depuis l'app et brouillon de politique de confidentialité (mentionne ADR 0031)                                                                                         | prête       | à faire  |
| F-004 | Vrais identifiants d'app à la place de `com.example.runmon` : liste des fichiers à changer et plan, sans rien publier                                                                        | prête       | à faire  |
| F-005 | Couverture de tests : trouver les règles de `game-core` sans test et en ajouter                                                                                                              | sans risque | faite    |
| F-006 | Relire les ADR et la doc d'exploitation, signaler ce qui ne correspond plus au code (PR de doc)                                                                                              | sans risque | à faire  |
| F-007 | Valider sur appareils le suivi GPS écran verrouillé, l'import Santé et la sauvegarde de sortie (10 sorties réelles)                                                                          | humain      | à faire  |
| F-008 | Marque « RunMon » (INPI, EUIPO, stores), réponse écrite de Strava, structure juridique, statut DSA                                                                                           | humain      | à faire  |
| F-009 | Sprites manquants (objectif 40 créatures illustrées) : passe par PixelLab, lancée par toi                                                                                                    | humain      | en cours |
