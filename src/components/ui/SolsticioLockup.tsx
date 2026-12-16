import { motion } from 'framer-motion';
import { Lock } from 'lucide-react';

interface SolsticioLockupProps {
  light: boolean;
  countLabel: string;
  timeLocked: boolean;
  showerActive: boolean;
  onSecret: () => void;
}

function Flourish({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 72 28"
      className={`solsticio-flourish ${flip ? '-scale-x-100' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M4 14 C14 14 16 6 26 8 C34 9.5 34 18 28 18 C24 18 24 12 30 11 C40 9 44 18 54 14 C60 11.5 64 14 68 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <path
        d="M26 8 C22 3 14 4 16 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
      <circle cx="36" cy="14" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function SolsticioLockup({
  light,
  countLabel,
  timeLocked,
  showerActive,
  onSecret,
}: SolsticioLockupProps) {
  return (
    <div className={`solsticio-lockup ${light ? 'is-light' : 'is-night'}`}>
      <h1 className="solsticio-wordmark" onDoubleClick={onSecret} title="Doble clic para invocar una lluvia secreta de regalos">
        <span className="sr-only">saveourdate.es</span>
        <span aria-hidden="true">saveourdate.es</span>
        <span className="solsticio-star" style={{ left: '18%', top: '8%' }} aria-hidden="true" />
        <span className="solsticio-star" style={{ left: '61%', top: '4%', animationDelay: '1.1s' }} aria-hidden="true" />
        <span className="solsticio-star" style={{ left: '86%', top: '22%', animationDelay: '0.5s' }} aria-hidden="true" />
      </h1>

      <div className="solsticio-plaque-row">
        <Flourish />
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          animate={showerActive ? { y: [0, -2, 0] } : { y: 0 }}
          onClick={onSecret}
          title="Lluvia de regalos (o tecla L)"
          aria-label={`Lluvia de regalos (${countLabel})`}
          className="solsticio-plaque"
        >
          <span>{countLabel}</span>
        </motion.button>
        <Flourish flip />
        {timeLocked && (
          <span className="solsticio-seal" title="Las dedicatorias están selladas hasta el 25 de diciembre">
            <Lock className="h-2.5 w-2.5" />
            25 Dic
          </span>
        )}
      </div>

      <p className="solsticio-tagline">Donde tu gente ilumina tu invierno</p>
    </div>
  );
}
