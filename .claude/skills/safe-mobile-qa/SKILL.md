---
name: safe-mobile-qa
description: Garantiza cambios seguros y pruebas en móvil antes de producción. Usar siempre que se toque autenticación por correo, rutas/redirecciones con saveourdate.es, generación de tarjetas para compartir, o cualquier pantalla/modales/formularios que deban funcionar en Safari iOS, Chrome Android y WebViews de Instagram/WhatsApp.
---

# Safe Mobile QA

## Propósito

Garantizar cambios seguros y pruebas en móvil antes de llegar a producción. Ningún cambio se publica sin haber validado el flujo completo de autenticación, rutas y UI táctil en viewport móvil.

## Reglas obligatorias

### 1. Ramas

- **Nunca** trabajar directo sobre `main`.
- Antes de cualquier cambio, crear o verificar la rama `fix/mobile-auth-and-share`:
  ```bash
  git checkout main && git pull origin main
  git checkout -b fix/mobile-auth-and-share  # o `git checkout fix/mobile-auth-and-share` si ya existe
  git branch --show-current  # debe imprimir fix/mobile-auth-and-share
  ```
- Hacer commits pequeños y atómicos; no mezclar cambios de auth con cambios visuales en el mismo commit.

### 2. Rastrear el flujo de autenticación completo ANTES de editar código

- Mapear el flujo de autenticación por correo: **magic link / OTP / OAuth (Google) / cookies / `localStorage` / `sessionStorage`**.
- Localizar y documentar: cliente de Supabase (`src/lib/supabase.ts`), hook de sync (`src/hooks/useSupabaseSync.ts`), botones de login (`GoogleAuthButton.tsx`, `CreateTreeModal.tsx`), detección de sesión en `App.tsx`, y manejo del callback (`/auth/callback`, `detectSessionInUrl`, `onAuthStateChange`).
- Verificar la integración de rutas/redirecciones con `saveourdate.es`: `emailRedirectTo`, `redirectTo`, `Site URL` y `Additional Redirect URLs` en Supabase, y las rewrites de SPA en Amplify (`amplify.yml`).
- Revisar que las rutas profundas (`/t/:slug`) sobrevivan al refresh (SPA fallback) y que el link mágico vuelva a la ruta correcta (no a `/` perdiendo el contexto).

### 3. Compatibilidad con navegadores móviles y WebViews

- Validar en **Safari iOS**, **Chrome Android** y **WebViews integrados de Instagram y WhatsApp** (in-app browsers).
- Revisar explícitamente:
  - `SameSite` de cookies (`Lax`/`None`; `None` exige `Secure`).
  - `Secure` en cookies y HTTPS end-to-end.
  - `CORS` en Supabase y en el backend/edge.
  - `redirect_uri` permitido y con el dominio correcto (`https://saveourdate.es/...`).
  - Variables de entorno requeridas (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_SITE_URL`, etc.) presentes en el build de producción.
- Los WebViews de IG/WhatsApp pueden bloquear cookies de terceros y popups: preferir magic link/OTP sobre OAuth con popup; si se usa OAuth, usar redirect completo y detectar `navigator.userAgent` para mostrar aviso de "abrir en navegador".

### 4. Viewport móvil y UI táctil

- Verificar TODAS las pantallas, modales y formularios en viewport `390x844` (iPhone 12/13/14) y también `360x800` (Android común):
  - Sin scroll horizontal ni desbordamientos (`overflow-x`), textos y botones dentro del viewport.
  - Modales con `max-height` y scroll interno; botón de cerrar siempre accesible con el pulgar.
  - Áreas táctiles mínimas de 44x44 px.
- Comprobar que el canvas 3D no bloquee interacción: el canvas/lienzo debe tener `pointer-events: none` cuando haya UI encima, o la UI debe tener `pointer-events: auto` y `z-index` superior. Verificar modales abiertos sobre el canvas y que los botones respondan al tap (no solo hover).
- Probar con teclado abierto (inputs de email) que el layout no se rompa y el botón de envío siga visible.

### 5. Build obligatorio

- Al finalizar cada cambio ejecutar el build del proyecto:
  ```bash
  npm run build   # tsc -b && vite build
  ```
- No hacer `push` con errores de TypeScript o bundling. 0 errores, 0 warnings críticos.
- Probar el build de producción localmente con `npm run preview` y repetir las pruebas móviles (no confiar solo en `npm run dev`).

### 6. Checklist antes de push

- [ ] Rama `fix/mobile-auth-and-share` activa.
- [ ] Flujo de auth rastreado y probado: magic link/OTP y OAuth en móvil.
- [ ] Env vars de producción verificadas.
- [ ] Redirect URLs de Supabase/Amplify verificadas para `saveourdate.es`.
- [ ] Viewport `390x844` sin desbordes ni bloqueos táctiles.
- [ ] `npm run build` en verde.
- [ ] Prueba en `npm run preview` con device emulation.
