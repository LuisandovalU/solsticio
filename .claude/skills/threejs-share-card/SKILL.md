---
name: threejs-share-card
description: Optimiza la escena 3D del árbol (ediciones Gres, Cristal, Obsidiana) y la generación de la imagen vertical 9:16 para compartir en Instagram Stories y WhatsApp. Usar al tocar el canvas 3D, partículas/nieve, postprocesado, o la exportación de la historia (saveourdate-historia-solsticio).
---

# Three.js Share Card (Solsticio)

## Propósito

Mantener la escena 3D del árbol fluida en GPU móvil y producir una imagen vertical 9:16 nítida y legible para compartir en Instagram Stories y WhatsApp, respetando las tres ediciones: Gres, Cristal y Obsidiana.

## Reglas obligatorias

### 1. Rendimiento en GPU móvil

- Controlar `dpr` del renderer: máximo `Math.min(window.devicePixelRatio, 2)`; en móvil considerar `1.5` y bajar a `1` durante la exportación si hay riesgo de OOM.
- No aumentar el número de partículas, bokeh o postprocesado sin medir FPS en un dispositivo real. Mantener el presupuesto actual o reducirlo.
- Las partículas (nieve/luz) no deben tapar el árbol: tamaño y opacidad bajos, sin bloom agresivo ni sprites grandes delante de la cámara.
- Desactivar/limitar efectos costosos (bloom, DOF, caustics, sombras) mientras se genera la captura.
- Evitar re-renders innecesarios: el canvas de exportación no debe animar cuando ya se capturó el frame.

### 2. Vista/canvas de exportación (`saveourdate-historia-solsticio`)

- El contenedor de exportación es 9:16 (1080x1920 ideal). Eliminar **bordes rectangulares innecesarios** alrededor del canvas 3D: sin marcos, sin cajas con borde, sin `background` opaco que recorte el árbol; usar máscaras suaves/fade si hace falta.
- Suavizar las partículas blancas de nieve/luz: reducir tamaño y opacidad para que no cubran el árbol ni los textos; evitar partículas gigantes cerca de cámara.
- Asegurar nitidez y contraste de TODOS los textos:
  - Marca `SaveOurDate`.
  - Título del árbol (edición Gres/Cristal/Obsidiana).
  - Contador de regalos.
  - Frase.
  - URL `saveourdate.es/t/...`.
- Textos con contraste suficiente sobre el fondo (sombra/outline sutil si el fondo es claro), sin quedar tapados por partículas ni por el canvas 3D.
- La captura debe ser determinista: esperar a que el canvas esté listo (`onCreated`, primer frame renderizado) antes de exportar; no exportar un canvas en blanco.

### 3. Calidad de exportación

- Exportar a resolución 1080x1920 (o 2x del layout), formato PNG/JPEG de alta calidad.
- Verificar el resultado descargado/compartido en un dispositivo real: legibilidad de la URL y del contador, ausencia de marcos, árbol centrado y completo (sin recortes).
- Probar las tres ediciones (Gres, Cristal, Obsidiana) porque sus materiales cambian el contraste del texto.
- Validar en Safari iOS y Chrome Android: `canvas.toBlob`/`toDataURL` y Web Share API tienen limitaciones; ofrecer fallback de descarga si `navigator.share` no está disponible.
