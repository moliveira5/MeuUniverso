# Configuração das contas

Use suas contas **pessoais**, não as da empresa. Siga na ordem: cada parte usa algo da anterior.
Os nomes dos botões podem mudar um pouco com o tempo.

Nos endereços abaixo, troque `SEU-USUARIO` pelo seu usuário do GitHub, em minúsculas.

## 1. Supabase: banco de dados

1. Entre em <https://supabase.com> e crie um projeto no plano **Free**, na região São Paulo. Guarde a senha do banco em um gerenciador de senhas. O app não usa essa senha.
2. Abra **SQL Editor**, cole todo o conteúdo de `supabase/tudo.sql` (inclui o cronômetro, `0007_cronometro.sql`, e os convites, `0008_convites.sql`) e execute. Ele reúne os arquivos de `supabase/migrations` e pode ser executado mais de uma vez.
3. Ainda no SQL Editor, autorize o seu Gmail, em minúsculas. Não salve este comando no repositório:

   ```sql
   insert into public.allowed_users (email, is_admin) values ('seu-email@gmail.com', true);
   ```

   Quem tem `is_admin = true` vê a seção **Convites** em Ajustes e autoriza outras pessoas por lá, sem mexer no banco. Cada convidado também precisa ser incluído como usuário de teste no Google, enquanto o app estiver em modo de teste.

4. Em **Project Settings**, copie a **URL do projeto** (`https://xxxx.supabase.co`) e a chave **publishable** (ou `anon`).
5. Cole os dois valores em `src/config.ts`.

> Nunca use nem envie a ninguém a chave `secret` / `service_role`: ela ignora todas as proteções.

## 2. Google: login

1. Entre em <https://console.cloud.google.com> e crie um projeto chamado `MeuUniverso`. Não é preciso ativar faturamento.
2. Abra **Google Auth Platform** e preencha nome do app e e-mail. Em **Público-alvo**, escolha **Externo**.
3. Em **Público-alvo**, adicione o seu Gmail como usuário de teste.
4. Em **Clientes**, crie um cliente do tipo **Aplicativo da Web**:
   - **Origens JavaScript autorizadas:** `https://SEU-USUARIO.github.io` e `http://localhost:5173`
   - **URI de redirecionamento autorizado:** `https://xxxx.supabase.co/auth/v1/callback` (com a URL do seu projeto)
5. Copie o **ID do cliente** e a **chave secreta**. Eles vão somente no painel do Supabase, nunca no código.

## 3. Supabase: ligar o login do Google

1. Em **Authentication > Sign In / Providers**, ative **Google** e cole o ID e a chave secreta.
2. Na mesma tela, desative o provedor **Email**. Assim, só é possível entrar pelo Google.
3. Em **Authentication > URL Configuration**:
   - **Site URL:** `https://SEU-USUARIO.github.io/MeuUniverso/`
   - **Redirect URLs:** `https://SEU-USUARIO.github.io/MeuUniverso/` e `http://localhost:5173/`

Teste com `npm run dev` antes de publicar.

## 4. GitHub: publicar

1. Crie um repositório **público** e vazio chamado `MeuUniverso`.
2. No repositório, abra **Settings > Pages** e, em **Source**, escolha **GitHub Actions**.
3. Em <https://github.com/settings/emails>, ative a opção de manter o e-mail privado e copie o endereço `...@users.noreply.github.com`.
4. Na pasta do projeto, configure a autoria **só deste projeto**. Sem isso, o e-mail configurado no computador aparece no histórico público:

   ```
   git config user.name "Seu nome"
   git config user.email "SEU-NOREPLY@users.noreply.github.com"
   ```

5. Envie o projeto:

   ```
   git add .
   git commit -m "Etapa 1: base do MeuUniverso"
   git remote add origin https://github.com/SEU-USUARIO/MeuUniverso.git
   git push -u origin main
   ```

6. Acompanhe na aba **Actions**. O app ficará em `https://SEU-USUARIO.github.io/MeuUniverso/`.

## Arquivos no Google Drive

Os arquivos de cada estudo ficam no Google Drive de quem os enviou, numa pasta chamada MeuUniverso. O app só enxerga o que ele mesmo enviou (acesso `drive.file`). No banco ficam só o nome, o tamanho e o endereço do arquivo.

1. Rode `supabase/migrations/0006_arquivos.sql` no SQL Editor (já está incluído em `supabase/tudo.sql`).
2. No Google Cloud, em **APIs e serviços > Biblioteca**, ative a **Google Drive API** do mesmo projeto do login.
3. Em **Google Auth Platform > Acesso a dados**, adicione o escopo `https://www.googleapis.com/auth/drive.file`.
4. O ID do cliente OAuth (público) está em `GOOGLE_CLIENT_ID`, no arquivo `src/config.ts`. As **origens JavaScript autorizadas** do cliente precisam incluir o endereço do app (as mesmas do login).
5. Enquanto o app estiver em modo "Testando", cada pessoa precisa estar na lista de usuários de teste do Google.

Na primeira vez, a aba **Arquivos** pede para **Conectar ao Google Drive**. A permissão vale por 1 hora e é renovada com um novo clique quando expira. Remover um arquivo no app o envia para a lixeira do Drive.

## 5. Instalar no celular

- **Android (Chrome):** menu > **Instalar app** ou **Adicionar à tela inicial**.
- **iPhone/iPad (Safari):** compartilhar > **Adicionar à Tela de Início**.

## Se algo der errado

| O que aparece | O que verificar |
|---|---|
| "A conta … não tem acesso" | O e-mail em `allowed_users` precisa ser o mesmo do login, em minúsculas |
| "Não foi possível verificar seu acesso" | O SQL do passo 1.2 foi executado? O projeto do Supabase está pausado? |
| `redirect_uri_mismatch` | O URI do passo 2.4 precisa ser idêntico ao do Supabase |
| O login volta para o endereço errado | Confira as URLs do passo 3.3, inclusive a barra final |
