# 0018 — Rôles de combat, spécialités, et rejeu des anciennes versions de règles

**Statut** : acceptée — 2026-11-14. Étape 3 de l’audit de gameplay (créatures).

## Contexte

- **Créatures interchangeables.** L’audit relève que deux créatures d’un même type ont le même
  kit de capacités et se jouent pareil : la composition d’équipe ne compte pas.
- **Entraînement invisible.** Les points d’entraînement (PV, ATQ, VIT, DEF) gagnés selon le
  profil des sorties modifient les stats, mais le joueur ne le voit nulle part.
- **Défaut découvert en chemin.** `startBattle` refusait toute version de règles autre que la
  courante. Depuis le passage en v2 puis v3 (ADR 0013 et 0014), un combat créé plus tôt ne
  pouvait donc plus être rouvert.

## Décision

Les règles passent en **version 4**.

### Rôles

- Chaque ligne a un **rôle**, déduit de sa stat forte, avec un passif :

  | Stat forte | Rôle      | Passif                                                    |
  | ---------- | --------- | --------------------------------------------------------- |
  | ATQ        | Frappeur  | +10 % de dégâts tant que ses PV dépassent la moitié       |
  | PV         | Rempart   | −10 % de dégâts reçus quand ses PV passent sous la moitié |
  | VIT        | Éclaireur | +15 % de dégâts le tour où il entre en jeu                |
  | DEF        | Gardien   | −15 % de dégâts reçus le tour où il entre en jeu          |

- Les passifs s’appliquent dans la formule de dégâts (`expectedDamage`), **sans aléa** : le
  moteur et l’IA lisent la même valeur, et un combat se rejoue à l’identique.
- Éclaireur et Gardien récompensent les changements de créature : les duels à trois gagnent
  une vraie décision tactique.
- Aucune donnée nouvelle : le rôle se calcule à partir du Bestiaire existant.

### Spécialités

- La **spécialité** d’une créature est la stat la plus entraînée, si elle domine : au moins 10
  points d’entraînement au total, dont 40 % sur cette stat.
  - Endurant (longues distances), Grimpeur (dénivelé), Sprinteur (allures rapides),
    Régulier (régularité des sorties).
- C’est un **affichage** de ce que les points d’entraînement font déjà aux stats : pas de
  bonus en plus, donc pas d’inflation. La créature raconte comment son joueur court.

### Versions de règles

- `startBattle` accepte **toute version de 1 à la version courante**.
- Une règle de combat ajoutée est conditionnée à `rulesVersion` : les passifs de rôle ne
  s’appliquent qu’à partir de la v4. Un combat stocké se rejoue donc avec les règles de son
  époque.
- Un test rejoue un combat sous chaque version passée ; un test d’intégration rouvre un
  combat marqué v1.

## Conséquences

- **À retenir pour la suite** : toute modification du moteur de combat doit être conditionnée
  à une version de règles, sous peine de fausser le rejeu des combats stockés.
- Les versions 1 à 3 partagent le même moteur : les changements des ADR 0013 et 0014 ne
  touchaient pas au combat.
- **Rétrocompatibilité** : `role` et `specialty` sont ajoutés aux créatures.
- **Pas fait** : le choix de capacités parmi un catalogue élargi par type. Il demande de
  concevoir et d’équilibrer de nouvelles capacités, ce qui est un travail de contenu à part.
