import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './app.js';
import { AppModule } from './app.module.js';
import { ENV, type Env } from './config/env.js';

// En développement uniquement : en staging et production, les variables
// viennent de l'environnement d'exécution, jamais d'un fichier déployé.
if (existsSync('.env')) process.loadEnvFile('.env');

const app = configureApp(
  await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true }),
);
await app.listen(app.get<Env>(ENV).PORT);
