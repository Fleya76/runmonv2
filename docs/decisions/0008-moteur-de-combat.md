# 0008 — Moteur de combat dans `@runmon/game-core`, écarts d'équilibrage aux specs

**Statut** : acceptée — 2026-11-13

## Contexte

Les specs (section 4) décrivent un combat au tour par tour arbitré par le serveur. Il doit être
déterministe à partir d'une graine, et respecter deux propriétés vérifiées en simulation :

- à puissance égale, chaque camp gagne entre 45 et 55 % des combats ;
- aucun type ni aucune capacité ne dépasse 55 % de victoires.

Plusieurs points des specs se contredisent ou manquent de précision. Les premières simulations,
avec les valeurs des specs telles quelles, donnaient Normal et Plante à 63–67 % de victoires et
Ténèbres à 67 %.

## Décision

Le moteur est du TypeScript pur, dans `packages/game-core/src/battle`. Le serveur et l'app
partagent le même code. Il expose :

- `startBattle(teams, seed, rulesVersion)` ;
- `applyTurn(state, actionA, actionB)`, qui renvoie `{ state, events }` ;
- `chooseAiAction(state, side, profile)` ;
- `runQuickBattle` (l'IA joue des deux côtés) et `replayBattle`.

L'état d'un combat est du JSON qui contient l'état du générateur aléatoire. Un combat peut donc
être stocké entre deux tours, puis repris ou rejoué à l'identique.

Choix faits là où les specs se contredisent ou ne disent rien :

- **Capacité de type.** La section 4.3 donne « puissance 70, recharge 3 tours », la 4.5 « 75,
  coût 2 Souffle ». On retient la 4.5, avec le Souffle et sans recharge.
- **Remplacement d'une créature K.O.** Il se fait entre deux tours et ne coûte pas de tour. Le
  moteur attend alors seulement le remplacement (`expecting: 'replace'`).
- **Attaque de base (« Élan »).** Elle prend le type de la créature qui l'utilise, pour que la
  table des types compte dès le niveau 1.
- **Facteur de niveau dans les dégâts.** Les dégâts sont multipliés par
  `1 + 0,04 × (niveau − 1)`, la même croissance que les PV. La formule des specs, qui ne dépend
  que du rapport ATQ / (ATQ + DEF), ferait durer un combat de niveau 50 trois fois plus longtemps
  qu'au niveau 1.
- **Esquive.** « VIT / 10 » est lu en points de pourcentage : 50 de VIT d'écart donnent +5 %.
- **Souffle.** Seule la créature en jeu récupère du Souffle.
- **Statuts.** Ils restent quand la créature quitte le terrain ; les crans sont remis à zéro.
- **Capacités signature.** Les specs ne les détaillent pas : il y en a une par type, dans
  `moves.ts`. Un légendaire, qui n'évolue pas, l'a dès sa capture.
- **Soutien Eau.** La condition « 3 sorties sous la pluie » devient 5 km sous la pluie, car seule
  la distance sous la pluie est suivie.

Écarts d'équilibrage, mesurés à stats et Souffle égaux, 1 contre 1, niveaux 5, 20 et 40 :

| Capacité     | Specs          | Retenu             | Raison                                                                 |
| ------------ | -------------- | ------------------ | ---------------------------------------------------------------------- |
| Ronces       | VIT −1 cran    | VIT −1 cran à 30 % | Agir en premier décide des combats courts : Plante était à 60 %        |
| Averse       | 75             | 80                 | « Trempé » ne sert qu'aux attaques Électrique : effet presque nul seul |
| Éboulis      | 75, sans effet | 90                 | Compense l'absence d'effet secondaire                                  |
| Charge       | 75, sans effet | 80                 | Idem ; 85 rendait Normal dominant                                      |
| Récupération | +3 Souffle     | +2 Souffle         | Normal à 65 % avec +3                                                  |

Résultat : tous les types sont entre 43 et 55 %. Le test `balance.test.ts` vérifie les deux
propriétés à chaque exécution.

Les taux de victoire par capacité ne peuvent pas être mesurés séparément en combat libre. Un soin,
par exemple, est surtout utilisé par le camp qui perd. Comme chaque type a ses propres capacités, le
test par type, à stats égales, couvre aussi les capacités.

## Conséquences

- Toute modification d'une valeur de combat qui change un résultat incrémente `RULES_VERSION`.
  `startBattle` refuse une autre version que la version courante : rejouer un combat d'une
  version antérieure demandera de garder les anciennes règles.
- Le Souffle max dépend des PV de base de l'espèce : 4 ou 5 en pratique. Une espèce forte en PV a
  donc un coup fort de plus. C'est l'intention des specs, et c'est un levier d'équilibrage
  important.
- Ténèbres reste en haut de la fourchette (≈ 54 %), à cause de la table des types : il est fort
  contre deux types et faible contre un seul.
