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

/**
 * ID do cliente OAuth do Google (Google Cloud > Google Auth Platform > Clientes).
 * É público, como a chave do Supabase: o segredo do cliente NÃO é usado aqui e não deve ser colocado no código.
 * Serve para pedir acesso ao Google Drive de quem está usando o app. Vazio = envio de arquivos desligado.
 */
export const GOOGLE_CLIENT_ID: string = '570522271422-6k56q0oj311fnpvvgqk7sib6211h1hd7.apps.googleusercontent.com'
