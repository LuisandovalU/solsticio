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
   # Origen canónico de los enlaces compartibles (/t/<slug>) y del retorno de auth.
   # Déjalo vacío en local si no aplicas; en producción usa tu dominio público.
   VITE_PUBLIC_SITE_URL=https://saveourdate.es
   ```
2. Prueba en local:
   ```bash
   npm run dev
   ```

La Edge Function **no** se sube a AWS. Sigue en Supabase (`submit-gift`) porque ahí valida el JWT de Google, escribe con `service_role` y respeta el RLS. AWS solo hospeda el sitio estático.

## 5. Subir a GitHub y Desplegar en AWS Amplify en Producción (2 min)

El repositorio ya incluye [`amplify.yml`](./amplify.yml) en la raíz para que AWS Amplify detecte automáticamente el build de Vite y el caché de assets.

1. **Sube el código a GitHub**:
   ```bash
   git add .
   git commit -m "feat: Solsticio 3D production ready for AWS Amplify + Supabase"
   git branch -M main
   git remote add origin https://github.com/<TU_USUARIO>/<TU_REPO>.git
   git push -u origin main
   ```
2. En [AWS Amplify Console](https://console.aws.amazon.com/amplify/home) elige **Create new app → GitHub**, selecciona tu repositorio y la rama `main`.
3. Amplify detectará automáticamente [`amplify.yml`](./amplify.yml) (`npm ci` → `npm run build` → `dist`).
4. En **Environment variables** (antes de lanzar el deploy) agrega estas 3 variables públicas:
   - `VITE_SUPABASE_URL` = `https://<PROJECT_REF>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `<TU_ANON_PUBLIC_KEY>`
   - `VITE_PUBLIC_SITE_URL` = `https://saveourdate.es` (origen canónico de los enlaces `/t/<slug>` que se copian/comparten y de las redirecciones de autenticación; si se omite, la app usa `https://saveourdate.es` en producción y el origen local en desarrollo)
   *(Jamás pongas `OPENAI_API_KEY` ni `SUPABASE_SERVICE_ROLE_KEY` en Amplify; esas viven seguras en los secretos de Supabase Edge Functions).*
5. Una vez desplegada la app, abre en Amplify el menú lateral **Hosting → Rewrites and redirects → Manage redirects** y añade **una regla SPA (tipo `200 (Rewrite)`)** para que los enlaces únicos `/t/tu-nombre` funcionen al compartirlos por WhatsApp:
   - **Source address**:
     ```text
     </^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|wasm)$)([^.]+$)/>
     ```
   - **Target address**: `/index.html`
   - **Type**: `200 (Rewrite)`
6. Copia tu dominio de producción de Amplify (ej. `https://main.<app-id>.amplifyapp.com` o tu dominio propio en **Custom domains**) y configúralo en **Supabase → Authentication → URL Configuration**:
   - **Site URL**: `https://main.<app-id>.amplifyapp.com`
   - **Redirect URLs**:
     - `https://main.<app-id>.amplifyapp.com/**`
     - `http://localhost:5173/**`

¡Listo! Cada usuario podrá iniciar sesión con Google en 1 toque, personalizar esmalte, remate, luces y esferas de su árbol, y compartir su enlace único `/t/su-nombre` en producción.
