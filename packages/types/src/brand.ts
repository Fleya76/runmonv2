/**
 * Type nominal : empêche de passer un `ProjectId` là où un `UserId` est attendu,
 * alors que les deux sont des `string` à l'exécution.
 */
export type Brand<T, B extends string> = T & { readonly __brand: B };
