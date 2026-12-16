import { useState } from 'react';
import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useSolsticioStore } from '../../store/useSolsticioStore';
import { useSceneCapture } from '../../features/story/sceneCapture';
import { isConstrainedGpu, isMetaWebView } from '../../utils/webglRenderer';

export function PostProcessingRig() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const capturing = useSceneCapture();
  // Same mount-time decision as the Canvas DPR/shadow config (see
  // isConstrainedGpu): no resize listener, so rotating/resizing never
  // recreates the composer or re-renders this rig. Meta WebViews (Instagram /
  // Facebook) always take this lightweight path too — no N8AO at boot, so the
  // first frame paints fast even where the host GPU/desktop specs look fine.
  const [isMobileGpu] = useState(() => isConstrainedGpu() || isMetaWebView());

  const vignetteDarkness =
    atmosphere === 'marfil' ? 0.22 : atmosphere === 'ocaso' ? 0.42 : 0.56;

  // Bloom por luminancia: el marfil de galería queda por debajo del umbral
  // y solo haloan estrella, focos cálidos y chispas (HDR > 1).
  // In capture mode keep only 40% bloom so highlights (star, garland, gifts)
  // stop blowing out and the tree keeps its detail in the 9:16 export.
  const bloomIntensity =
    (atmosphere === 'marfil' ? 0.34 : atmosphere === 'ocaso' ? 0.62 : 0.98) *
    (edition === 'cristal' ? 1.12 : 1) *
    (capturing ? 0.4 : 1);
  const bloomThreshold = atmosphere === 'marfil' ? 1.08 : atmosphere === 'ocaso' ? 0.98 : 0.86;

  // On mobile WebGL (especially iOS Safari), N8AO's multi-pass DepthNormal FBO alongside
  // MeshTransmissionMaterial can cause blank frames; skip N8AO on mobile while keeping Bloom & ACES!
  if (isMobileGpu) {
    return (
      <EffectComposer multisampling={0}>
        <Bloom
          mipmapBlur
          luminanceThreshold={bloomThreshold}
          luminanceSmoothing={0.28}
          radius={0.55}
          intensity={bloomIntensity}
        />
        <Vignette eskil={false} offset={0.24} darkness={vignetteDarkness} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    );
  }

  return (
    <EffectComposer multisampling={0}>
      <N8AO
        halfRes
        aoRadius={0.48}
        intensity={atmosphere === 'marfil' ? 1.15 : 1.35}
        distanceFalloff={1.25}
        color="#12110e"
      />
      <Bloom
        mipmapBlur
        luminanceThreshold={bloomThreshold}
        luminanceSmoothing={0.28}
        radius={0.62}
        intensity={bloomIntensity}
      />
      <Vignette eskil={false} offset={0.24} darkness={vignetteDarkness} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
