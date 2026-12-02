import { randomUUID } from 'node:crypto';
import { expect, type Page, test } from '@playwright/test';

async function signUp(page: Page, displayName: string) {
  await page.goto('/register');
  await page.getByLabel('Nom affiché').fill(displayName);
  await page.getByLabel('E-mail').fill(`e2e-${randomUUID()}@example.com`);
  await page.getByLabel('Mot de passe').fill('correct horse battery staple');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('heading', { name: `Bonjour ${displayName}` })).toBeVisible();
}

test('un visiteur non connecté est renvoyé vers la connexion', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login\?next=%2Fprojects$/);
});

test('cycle de vie complet d’un projet', async ({ page }) => {
  await signUp(page, 'Ada');

  // Liste vide
  await page.getByRole('link', { name: 'Projets', exact: true }).click();
  await expect(page.getByText('Aucun projet pour le moment.')).toBeVisible();

  // Création
  await page.getByRole('link', { name: 'Nouveau projet' }).click();
  await page.getByLabel('Nom').fill('Site vitrine');
  await page.getByLabel('Description').fill('Pour le client');
  await page.getByRole('button', { name: 'Créer le projet' }).click();
  await expect(page.getByRole('heading', { name: 'Site vitrine' })).toBeVisible();

  // Erreur métier affichée sur le formulaire : nom déjà utilisé
  await page.goto('/projects/new');
  await page.getByLabel('Nom').fill('SITE VITRINE');
  await page.getByRole('button', { name: 'Créer le projet' }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'déjà un projet portant ce nom' }),
  ).toBeVisible();

  // Modification
  await page.goto('/projects');
  await page.getByRole('link', { name: 'Site vitrine' }).click();
  await page.getByRole('button', { name: 'Modifier' }).click();
  await page.getByLabel('Nom').fill('Site vitrine v2');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Site vitrine v2' })).toBeVisible();

  // Archivage : le projet passe dans le filtre « Archivés »
  await page.getByRole('button', { name: 'Archiver' }).click();
  await expect(page.getByRole('button', { name: 'Désarchiver' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Modifier' })).toBeHidden();
  await page.goto('/projects?status=archived');
  await expect(page.getByRole('link', { name: 'Site vitrine v2' })).toBeVisible();

  // Suppression
  await page.getByRole('link', { name: 'Site vitrine v2' }).click();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Supprimer définitivement' })
    .click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByText('Aucun projet pour le moment.')).toBeVisible();
});

test('un compte ne voit pas les projets d’un autre', async ({ browser }) => {
  const adaPage = await (await browser.newContext()).newPage();
  await signUp(adaPage, 'Ada');
  await adaPage.goto('/projects/new');
  await adaPage.getByLabel('Nom').fill('Confidentiel');
  await adaPage.getByRole('button', { name: 'Créer le projet' }).click();
  await expect(adaPage.getByRole('heading', { name: 'Confidentiel' })).toBeVisible();
  const projectUrl = adaPage.url();

  const evePage = await (await browser.newContext()).newPage();
  await signUp(evePage, 'Eve');
  await evePage.goto(projectUrl);
  await expect(
    evePage.getByRole('alert').filter({ hasText: 'n’existe pas ou vous n’y avez pas accès' }),
  ).toBeVisible();
});

test('la déconnexion ferme l’espace connecté', async ({ page }) => {
  await signUp(page, 'Ada');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login\?next=%2Fprojects$/);
});
