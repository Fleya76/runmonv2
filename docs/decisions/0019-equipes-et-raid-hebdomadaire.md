# 0019 — Équipes de joueurs et raid hebdomadaire

**Statut** : acceptée — 2026-11-14. Étape 3 de l’audit de gameplay (social).

## Contexte

Le jeu n’avait aucune dimension collective : pas de rivalité identifiable, pas d’objectif
commun, et rien qui relie les joueurs qui courent à ceux qui jouent surtout depuis chez eux.
L’audit de gameplay désigne le social comme le meilleur levier de rétention longue.

## Décision

### Équipes

- Une **équipe** (« crew ») a un nom, un sigle de 2 à 4 caractères, et 30 membres au plus.
- Un joueur n’appartient qu’à **une** équipe. L’entrée est libre tant qu’il reste de la place.
- Le créateur est responsable. S’il part, le membre le plus ancien le remplace ; une équipe
  vide est supprimée.
- Deux équipes ne portent pas le même nom, sans tenir compte de la casse (index unique sur
  `lower(name)`).
- Un verrou par équipe sérialise les entrées et les sorties : deux joueurs ne prennent pas la
  dernière place en même temps.

### Raid hebdomadaire

- Chaque semaine (du lundi, UTC), l’équipe affronte un **boss** dont le type tourne.
- Ses PV sont proportionnels à l’effectif : 50 par membre, 100 au minimum. L’effort demandé à
  chacun est donc le même dans une petite ou une grande équipe.
- Chaque membre l’entame à sa façon : **10 points par km couru**, **5 par duel ou assaut
  gagné**. Les deux profils de joueurs contribuent au même objectif.
- Boss vaincu : chaque membre prend, une fois par semaine, 150 Foulées et 20 Essences du type
  du boss.
- **Rien n’est compté ni planifié** : les points se calculent à la lecture, à partir des
  sorties, duels et assauts de la semaine. La récompense est un mouvement du registre à clé
  (`raid:<semaine>`).

### Carte

- **Pas de siège ni d’assaut entre alliés.** Une sortie qui traverse la zone d’un membre de
  son équipe ne la touche pas.
- Les cellules portent le sigle de l’équipe de leur propriétaire (`crewTag`) et un indicateur
  `ally`. Le joueur lui-même reste anonyme : seule son équipe est visible.
  - `owner` reste `rival` pour une cellule alliée : une ancienne version de l’app continue
    de fonctionner.

## Conséquences

- **Vie privée.** Le sigle d’une équipe sur la carte révèle que le propriétaire d’une cellule
  en fait partie. C’est un choix du joueur, qui a rejoint l’équipe ; son nom n’apparaît
  qu’aux membres.
- **Modération.** Les noms sont limités à des lettres, chiffres, espaces et tirets, mais ne
  sont pas filtrés. Il faudra un signalement et un filtre avant une ouverture au public.
- **Changer d’équipe en cours de semaine** ne donne pas deux récompenses : la clé du registre
  est par joueur et par semaine. Les points d’un membre suivent en revanche le membre, pas
  l’équipe.
- **Pas encore faits** : quartiers (cellules H3 plus grandes) tenus par équipe, bataille de
  quartier du week-end, discussion d’équipe, exclusion d’un membre par le responsable.
