# Solsticio

Árbol de invierno en el navegador. Creas el tuyo, compartes el enlace y tu gente deja regalos con un mensaje. Las cartas se abren el 25 de diciembre.

No hay descarga. Funciona en el celular.

## Modelo

El mismo circuito que hizo viral a los árboles de regalos, con más oficio visual:

1. Entras y creas tu árbol con Google.
2. Compartes tu enlace por WhatsApp.
3. Cada amigo deja un regalo. El mensaje permanece sellado hasta el 25 de diciembre.
4. Quien recibe el enlace puede crear el suyo.

Crear el árbol, compartirlo y dejar un regalo es gratis. No hay muro de donación.

## Desarrollo

```bash
npm install
npm run dev
```

Sin `.env`, la app corre en modo demo local. Para el modo multiusuario, copia `.env.example` y sigue `SETUP_SUPABASE.md`.

## Publicar

El sitio estático se construye con `npm run build` y la carpeta `dist`. La guía de Supabase y AWS Amplify está en `SETUP_SUPABASE.md`.
