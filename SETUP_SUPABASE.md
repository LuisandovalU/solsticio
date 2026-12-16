# Guía Rápida de Despliegue — SOLSTICIO + Supabase + AWS (< 5 minutos)

Esta guía activa la experiencia multiusuario en vivo con **Google OAuth en 1 toque**, **escudo anti-trolls con IA (`omni-moderation-latest`)**, **cápsula de tiempo sellada hasta el 25 de diciembre** y **caída física 3D en tiempo real**.

> **Modo Demo Automático:** Si aún no creas `.env`, la app funciona al 100% en modo demo local simulando anfitrión, invitado, bandeja sin spoilers, filtro anti-spam y enlaces VIP.

---

## 1. Base de Datos, RLS y Realtime (1 min)

1. Crea un proyecto gratis en [supabase.com](https://supabase.com).
2. En el menú lateral abre **SQL Editor → New query**.
3. Pega todo el contenido de [`supabase/schema.sql`](./supabase/schema.sql) y haz clic en **Run**.
   - Esto crea `trees`, `gifts`, `vip_invites`, la vista sellada `public_gifts` (que devuelve `message: null` antes de `unlock_at`), bloquea `INSERT` directos desde el navegador y activa **Supabase Realtime** sobre `public.gifts`.

---

## 2. Activar Login con Google en 1 Toque (1.5 min)

1. Entra a [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Haz clic en **Create Credentials → OAuth client ID** (tipo *Web application*).
3. En **Authorized redirect URIs**, pega la URL de Callback de tu proyecto Supabase (la encuentras en Supabase → **Authentication → Providers → Google**, tiene la forma `https://<PROJECT_REF>.supabase.co/auth/v1/callback`).
4. Copia el **Client ID** y **Client Secret** de Google, pégalos en **Supabase → Authentication → Providers → Google**, activa **Enable Sign in with Google** y guarda.
5. En **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5173` (cámbialo a tu dominio `.vercel.app` al subir a producción).
   - **Redirect URLs**: añade `http://localhost:5173/**` y `https://tu-dominio.vercel.app/**`.

---

## 3. Desplegar la Edge Function `submit-gift` + Moderación IA (1 min)

La función [`supabase/functions/submit-gift/index.ts`](./supabase/functions/submit-gift/index.ts) actúa como cadenero en el servidor y usa el endpoint gratuito `omni-moderation-latest` de OpenAI.

```bash
# 1. Inicia sesión y enlaza tu proyecto Supabase (reemplaza <PROJECT_REF>)
npx supabase login
npx supabase link --project-ref <PROJECT_REF>

# 2. Guarda tu API Key de OpenAI en los secretos del servidor (el endpoint moderations es gratuito)
npx supabase secrets set OPENAI_API_KEY=sk-proj-tu-llave

# 3. Despliega la Edge Function (la función valida internamente el JWT de Google OAuth)
npx supabase functions deploy submit-gift --no-verify-jwt
```

---

## 4. Variables locales (30 s)

1. Copia `.env.example` a `.env` y pega los valores de **Supabase → Project Settings → API**:
   ```env
   VITE_SUPABASE_URL=https://<PROJECT_REF>.supabase.co
   VITE_SUPABASE_ANON_KEY=<TU_ANON_PUBLIC_KEY>
   ```
2. Prueba en local:
   ```bash
   npm run dev
   ```

La Edge Function **no** se sube a AWS. Sigue en Supabase (`submit-gift`) porque ahí valida el JWT de Google, escribe con `service_role` y respeta el RLS. AWS solo hospeda el sitio estático.

## 5. Subir el sitio a AWS Amplify (1 min)

1. Sube el repositorio a GitHub.
2. En [AWS Amplify Console](https://console.aws.amazon.com/amplify/home) elige **Create new app → Host web app** y conecta el repositorio.
3. Build settings (Vite). Amplify suele detectarlas; si no, pega esto:

   ```yaml
   version: 1
   frontend:
     phases:
       preBuild:
         commands:
           - npm ci
       build:
         commands:
           - npm run build
     artifacts:
       baseDirectory: dist
       files:
         - '**/*'
     cache:
       paths:
         - node_modules/**/*
   ```

4. En **Environment variables** agrega `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. No subas `OPENAI_API_KEY` ni la `service_role`.
5. En **Rewrites and redirects** añade una regla SPA (tipo **200 Rewrite**) para que cualquier ruta sin archivo caiga en `/index.html`. Source:

   ```text
   </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp)$)([^.]+$)/>
   ```

   Target: `/index.html`. Sin esta regla, recargar la página en Amplify devuelve 404.

6. Deploy. Copia la URL `https://<rama>.<app-id>.amplifyapp.com`.
7. En **Supabase → Authentication → URL Configuration**:
   - **Site URL**: esa URL de Amplify.
   - **Redirect URLs**: `https://<rama>.<app-id>.amplifyapp.com/**` y `http://localhost:5173/**`.

Sin eso, Google OAuth vuelve a localhost y el login en el celular falla.
