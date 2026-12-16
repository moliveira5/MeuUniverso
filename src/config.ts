/**
 * Dados do projeto Supabase (Project Settings > API Keys).
 *
 * Os dois valores são públicos por natureza: vão para o navegador de quem abre o site.
 * Quem protege os dados são as regras de acesso em supabase/migrations.
 * Use SOMENTE a chave "publishable" (ou "anon"). NUNCA a "secret" / "service_role".
 *
 * Enquanto estiverem vazios, o app abre em modo demonstração (dados só neste navegador).
 */
export const SUPABASE_URL: string = 'https://vkalmavzpxxbylmlarjf.supabase.co'
export const SUPABASE_PUBLIC_KEY: string = 'sb_publishable_GZ_ub31u0z3b4lbq4nHMEA_E-j0Hm6w'
