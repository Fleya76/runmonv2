import { randomUUID } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { projectListResponseSchema, projectSchema } from '@runmon/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/common/database/prisma.service.js';
import { errorCode, signUp } from './helpers.js';
import { createTestApp } from './test-app.js';

type Client = Awaited<ReturnType<typeof signUp>>;

describe('Projets', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  async function createProject(client: Client, name: string, description?: string) {
    const res = await client
      .post('/api/v1/projects')
      .send({ name, ...(description !== undefined ? { description } : {}) })
      .expect(201);
    return projectSchema.parse(res.body);
  }

  describe('cycle de vie', () => {
    it('crée, consulte, modifie puis supprime un projet', async () => {
      const ada = await signUp(app);
      const created = await createProject(ada, '  Site vitrine ', 'Pour le client');
      expect(created).toMatchObject({
        name: 'Site vitrine',
        description: 'Pour le client',
        status: 'active',
      });

      const fetched = await ada.get(`/api/v1/projects/${created.id}`).expect(200);
      expect(projectSchema.parse(fetched.body)).toEqual(created);

      const updated = await ada
        .patch(`/api/v1/projects/${created.id}`)
        .send({ name: 'Site vitrine v2' })
        .expect(200);
      expect(projectSchema.parse(updated.body)).toMatchObject({
        name: 'Site vitrine v2',
        description: 'Pour le client',
      });

      await ada.delete(`/api/v1/projects/${created.id}`).expect(204);
      const gone = await ada.get(`/api/v1/projects/${created.id}`).expect(404);
      expect(errorCode(gone.body)).toBe('PROJECT_NOT_FOUND');
    });

    it('ne laisse modifier un projet archivé qu’en le désarchivant', async () => {
      const ada = await signUp(app);
      const project = await createProject(ada, 'Archivable');
      await ada.patch(`/api/v1/projects/${project.id}`).send({ status: 'archived' }).expect(200);

      const refused = await ada
        .patch(`/api/v1/projects/${project.id}`)
        .send({ name: 'Renommé' })
        .expect(409);
      expect(errorCode(refused.body)).toBe('PROJECT_ARCHIVED');

      const reopened = await ada
        .patch(`/api/v1/projects/${project.id}`)
        .send({ status: 'active', name: 'Renommé' })
        .expect(200);
      expect(projectSchema.parse(reopened.body)).toMatchObject({
        status: 'active',
        name: 'Renommé',
      });
    });
  });

  describe('validation', () => {
    it('refuse un nom vide et un identifiant mal formé', async () => {
      const ada = await signUp(app);
      const empty = await ada.post('/api/v1/projects').send({ name: '   ' }).expect(400);
      expect(errorCode(empty.body)).toBe('VALIDATION_FAILED');

      const badId = await ada.get('/api/v1/projects/pas-un-uuid').expect(400);
      expect(errorCode(badId.body)).toBe('VALIDATION_FAILED');
    });

    it('refuse une modification vide', async () => {
      const ada = await signUp(app);
      const project = await createProject(ada, 'Vide');
      await ada.patch(`/api/v1/projects/${project.id}`).send({}).expect(400);
    });

    it('ignore un propriétaire fourni par le client', async () => {
      const ada = await signUp(app);
      const bob = await signUp(app, 'Bob');
      const res = await ada
        .post('/api/v1/projects')
        .send({ name: 'Usurpation', ownerId: bob.user.id })
        .expect(201);
      const { id } = projectSchema.parse(res.body);

      await ada.get(`/api/v1/projects/${id}`).expect(200);
      await bob.get(`/api/v1/projects/${id}`).expect(404);
    });
  });

  describe('unicité du nom', () => {
    it('refuse deux projets du même nom pour un compte, casse ignorée', async () => {
      const ada = await signUp(app);
      await createProject(ada, 'Refonte');
      const res = await ada.post('/api/v1/projects').send({ name: 'REFONTE' }).expect(409);
      expect(errorCode(res.body)).toBe('PROJECT_NAME_TAKEN');
    });

    it('refuse aussi un renommage vers un nom déjà pris', async () => {
      const ada = await signUp(app);
      await createProject(ada, 'Premier');
      const second = await createProject(ada, 'Second');
      const res = await ada
        .patch(`/api/v1/projects/${second.id}`)
        .send({ name: 'premier' })
        .expect(409);
      expect(errorCode(res.body)).toBe('PROJECT_NAME_TAKEN');
    });

    it('autorise le même nom pour deux comptes différents', async () => {
      await createProject(await signUp(app), 'Commun');
      await createProject(await signUp(app, 'Bob'), 'Commun');
    });
  });

  describe('autorisation entre comptes', () => {
    it('cache entièrement les projets des autres comptes', async () => {
      const ada = await signUp(app);
      const eve = await signUp(app, 'Eve');
      const secret = await createProject(ada, 'Confidentiel');

      const attempts = [
        () => eve.get(`/api/v1/projects/${secret.id}`),
        () => eve.patch(`/api/v1/projects/${secret.id}`).send({ name: 'Piraté' }),
        () => eve.delete(`/api/v1/projects/${secret.id}`),
      ];
      for (const attempt of attempts) {
        const res = await attempt().expect(404);
        expect(errorCode(res.body)).toBe('PROJECT_NOT_FOUND');
      }

      const list = await eve.get('/api/v1/projects').expect(200);
      expect(projectListResponseSchema.parse(list.body).items).toEqual([]);

      // Le projet d'Ada est intact.
      const intact = await ada.get(`/api/v1/projects/${secret.id}`).expect(200);
      expect(projectSchema.parse(intact.body).name).toBe('Confidentiel');
    });

    it('répond pareil pour un projet inexistant et le projet d’un autre', async () => {
      const eve = await signUp(app, 'Eve');
      const res = await eve.get(`/api/v1/projects/${randomUUID()}`).expect(404);
      expect(errorCode(res.body)).toBe('PROJECT_NOT_FOUND');
    });

    it('exige une session', async () => {
      await request(app.getHttpServer()).get('/api/v1/projects').expect(401);
      await request(app.getHttpServer()).post('/api/v1/projects').send({ name: 'x' }).expect(401);
    });
  });

  describe('liste paginée', () => {
    it('parcourt toutes les pages dans un ordre stable, sans doublon ni oubli', async () => {
      const ada = await signUp(app);
      const names = ['P1', 'P2', 'P3', 'P4', 'P5'];
      for (const name of names) await createProject(ada, name);

      const seen: { id: string; name: string }[] = [];
      let cursor: string | null = null;
      let pages = 0;
      do {
        const url: string = `/api/v1/projects?limit=2${cursor ? `&cursor=${cursor}` : ''}`;
        const page = projectListResponseSchema.parse((await ada.get(url).expect(200)).body);
        seen.push(...page.items);
        cursor = page.nextCursor;
        pages++;
      } while (cursor);

      expect(pages).toBe(3);
      expect(seen.map((p) => p.name).sort()).toEqual(names);
      // Ordre garanti par le curseur : identifiants (UUID v7) strictement décroissants.
      const ids = seen.map((p) => p.id);
      expect(ids).toEqual([...ids].sort().reverse());
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('signale la fin quand la dernière page est exactement pleine', async () => {
      const ada = await signUp(app);
      await createProject(ada, 'A');
      await createProject(ada, 'B');
      const page = projectListResponseSchema.parse(
        (await ada.get('/api/v1/projects?limit=2').expect(200)).body,
      );
      expect(page.items).toHaveLength(2);
      expect(page.nextCursor).toBeNull();
    });

    it('filtre par statut', async () => {
      const ada = await signUp(app);
      await createProject(ada, 'Actif');
      const old = await createProject(ada, 'Ancien');
      await ada.patch(`/api/v1/projects/${old.id}`).send({ status: 'archived' }).expect(200);

      const archived = projectListResponseSchema.parse(
        (await ada.get('/api/v1/projects?status=archived').expect(200)).body,
      );
      expect(archived.items.map((p) => p.name)).toEqual(['Ancien']);
    });

    it('borne la taille des pages', async () => {
      const ada = await signUp(app);
      await ada.get('/api/v1/projects?limit=1000').expect(400);
    });
  });

  describe('intégrité garantie par la base', () => {
    it('supprime les projets avec le compte', async () => {
      const ada = await signUp(app);
      const project = await createProject(ada, 'Éphémère');
      const prisma = app.get(PrismaService);
      await prisma.user.delete({ where: { id: ada.user.id } });
      expect(await prisma.project.findUnique({ where: { id: project.id } })).toBeNull();
    });

    it('refuse un nom non nettoyé écrit sans passer par l’API', async () => {
      const ada = await signUp(app);
      await expect(
        app.get(PrismaService).project.create({ data: { ownerId: ada.user.id, name: ' x ' } }),
      ).rejects.toThrow();
    });
  });
});
