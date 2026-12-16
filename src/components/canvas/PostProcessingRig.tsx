import { useEffect, useState } from 'react';
import {
  Bloom,
  EffectComposer,
  N8AO,
  ToneMapping,
  Vignette,
} from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { useSolsticioStore } from '../../store/useSolsticioStore';

export function PostProcessingRig() {
  const atmosphere = useSolsticioStore((s) => s.atmosphere);
  const edition = useSolsticioStore((s) => s.edition);
  const [isMobileGpu, setIsMobileGpu] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
      : false
  );

  useEffect(() => {
    const update = () =>
      setIsMobileGpu(
        window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
      );
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const vignetteDarkness =
    atmosphere === 'marfil' ? 0.22 : atmosphere === 'ocaso' ? 0.42 : 0.56;

  // Bloom por luminancia: el marfil de galería queda por debajo del umbral
  // y solo haloan estrella, focos cálidos y chispas (HDR > 1).
  const bloomIntensity =
    (atmosphere === 'marfil' ? 0.34 : atmosphere === 'ocaso' ? 0.62 : 0.98) *
    (edition === 'cristal' ? 1.12 : 1);
  const bloomThreshold = atmosphere === 'marfil' ? 1.08 : atmosphere === 'ocaso' ? 0.98 : 0.86;

  // On mobile WebGL (especially iOS Safari), N8AO's multi-pass DepthNormal FBO alongside
  // MeshTransmissionMaterial can cause blank frames; skip N8AO on mobile while keeping Bloom & ACES!
  if (isMobileGpu) {
    return (
      <EffectComposer key={`mobile-${atmosphere}-${edition}`} multisampling={0}>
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
    <EffectComposer key={`${atmosphere}-${edition}`} multisampling={0}>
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
