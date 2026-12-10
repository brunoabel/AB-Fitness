/** Tabela que ainda não existe na BD (migration por aplicar): Postgres 42P01 ou cache de schema do PostgREST PGRST205. */
export const isMissingTableError = (error) => ['42P01', 'PGRST205'].includes(String(error?.code || ''));

/**
 * Leitura que falhou: devolve o valor vazio e o erro real, para quem chama decidir o que mostrar.
 * Só "tabela ainda não existe" conta como vazio sem erro.
 */
export const readFailure = (empty, error) =>
  isMissingTableError(error)
    ? { data: empty, error: null }
    : { data: empty, error: error?.message || String(error) };
