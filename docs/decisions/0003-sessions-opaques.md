# 0003 — Sessions opaques en base, cookie web et Bearer mobile

**Statut** : acceptée — 2026-10-14

## Contexte

Il faut authentifier un navigateur et une application mobile, pouvoir révoquer une session
(déconnexion, changement de mot de passe) et ne pas réinventer de cryptographie.

## Décision

- Jeton aléatoire de 256 bits ; la base ne stocke que son empreinte SHA-256. Chaque requête
  authentifiée lit la session en base (index unique sur l'empreinte).
- Web : cookie `httpOnly`, `SameSite=Lax`, `Secure` hors développement. Protection CSRF : une écriture
  authentifiée par cookie doit porter une en-tête `Origin` présente dans `CORS_ORIGINS`.
- Mobile : `transport: "token"` à la connexion ; le jeton est rangé dans SecureStore et envoyé en Bearer.
- Mots de passe : argon2id (`@node-rs/argon2`, binaires précompilés).

## Alternatives écartées

- JWT : révocation impossible sans liste noire, donc sans état de toute façon ; rotation et durée de
  vie à gérer pour un gain nul à cette échelle.
- Jeton dans `localStorage` côté web : lisible par tout script injecté.

## Conséquences

- Une lecture en base par requête authentifiée : acceptable ; à mettre en cache si cela devient un
  goulot d'étranglement mesuré.
- Web et API doivent partager un site (même domaine parent) pour que le cookie circule ; sinon,
  `COOKIE_DOMAIN` ou un proxy sur le domaine du web.
