import { Injectable } from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';

/**
 * Hachage des mots de passe avec argon2id (paramètres par défaut de la
 * bibliothèque, conformes aux recommandations OWASP). Les paramètres sont
 * inclus dans chaque hash : les changer plus tard reste compatible.
 */
@Injectable()
export class PasswordHasher {
  // Hash d'un mot de passe quelconque, calculé une fois : sert à dépenser le
  // même temps de calcul quand le compte n'existe pas.
  private readonly dummyHash = hash('mot-de-passe-factice-pour-egaliser-les-temps');

  hash(password: string): Promise<string> {
    return hash(password);
  }

  async verify(passwordHash: string, password: string): Promise<boolean> {
    try {
      return await verify(passwordHash, password);
    } catch {
      // Hash illisible : on refuse, sans faire échouer la requête en 500.
      return false;
    }
  }

  /** Vérification sans compte, pour ne pas révéler par le temps de réponse si l'e-mail existe. */
  async verifyAgainstDummy(password: string): Promise<false> {
    await this.verify(await this.dummyHash, password);
    return false;
  }
}
