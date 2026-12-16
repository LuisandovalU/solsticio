import { Check, Link2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStoryShare } from '../../hooks/useStoryShare';

interface ShareLinkPillProps {
  /** Opens the 9:16 story sheet (Compartir Historia). */
  onOpenStory?: () => void;
  /** Light (Marfil) surface instead of the dark glass surface. */
  light?: boolean;
  /** Larger touch target for the floating mobile pill. */
  mobile?: boolean;
  className?: string;
}

/**
 * One-tap copy pill for the public tree link (`saveourdate.es/t/<slug>`)
 * with a direct shortcut to the 9:16 story sheet.
 */
export function ShareLinkPill({
  onOpenStory,
  light = false,
  mobile = false,
  className = '',
}: ShareLinkPillProps) {
  const { shareUrl, displayUrl, copied, copyLink } = useStoryShare();

  const surface = light
    ? 'border-[#191917]/12 bg-[#f8f7f3]/82 text-[#191917] shadow-[0_8px_30px_rgba(24,23,20,0.08)]'
    : 'border-white/12 bg-[#121620]/72 text-[#f3efe7] shadow-[0_12px_36px_rgba(0,0,0,0.38)]';
  const divider = light ? 'bg-[#191917]/12' : 'bg-white/14';
  const hover = light ? 'hover:bg-[#191917]/6' : 'hover:bg-white/10';

  const handleCopy = async () => {
    const ok = await copyLink();
    if (!ok) {
      toast.error('No se pudo copiar el enlace', { description: shareUrl });
    }
  };

  return (
    <div
      className={`flex items-center overflow-hidden rounded-full border backdrop-blur-xl transition-colors duration-500 ${surface} ${className}`}
    >
      <button
        type="button"
        onClick={() => void handleCopy()}
        title={shareUrl}
        aria-label={copied ? '¡Enlace copiado!' : `Copiar enlace ${displayUrl}`}
        aria-live="polite"
        className={`flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 pr-2 pl-3.5 transition-colors ${hover} ${
          mobile ? 'min-h-11 py-2' : 'h-9 py-1'
        }`}
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" strokeWidth={2} />
        ) : (
          <Link2 className="h-3.5 w-3.5 shrink-0 opacity-70" strokeWidth={1.8} />
        )}
        <span className="max-w-44 truncate text-[11px] font-medium tracking-wide sm:max-w-56">
          {copied ? '¡Enlace copiado!' : displayUrl}
        </span>
      </button>

      {onOpenStory && (
        <>
          <span aria-hidden="true" className={`h-5 w-px shrink-0 ${divider}`} />
          <button
            type="button"
            onClick={onOpenStory}
            title="Compartir Historia 9:16"
            aria-label="Compartir Historia"
            className={`flex shrink-0 cursor-pointer items-center gap-1.5 pr-3.5 pl-2.5 transition-colors ${hover} ${
              mobile ? 'min-h-11 py-2' : 'h-9 py-1'
            }`}
          >
            <Share2 className="h-3.5 w-3.5 opacity-80" strokeWidth={1.8} />
            <span className="text-[11px] font-medium tracking-wider uppercase">Historia</span>
          </button>
        </>
      )}
    </div>
  );
}
