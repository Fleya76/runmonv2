import { type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { AppError } from '../errors/app-error.js';

/**
 * Valide une entrée HTTP (body, query, params) avec un schéma du paquet
 * `@runmon/contracts` et renvoie la valeur typée, débarrassée des champs inconnus.
 *
 * Usage : `@Body(new ZodValidationPipe(createProjectRequestSchema)) body: CreateProjectRequest`
 */
export class ZodValidationPipe<TSchema extends z.ZodType> implements PipeTransform<
  unknown,
  z.output<TSchema>
> {
  constructor(private readonly schema: TSchema) {}

  transform(value: unknown): z.output<TSchema> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw AppError.validation(
        result.error.issues.map((issue) => ({
          path: issue.path.map(String).join('.'),
          message: issue.message,
        })),
      );
    }
    return result.data;
  }
}
