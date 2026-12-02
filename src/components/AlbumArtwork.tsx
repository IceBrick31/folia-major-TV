import { useState } from 'react';
import { Disc3 } from 'lucide-react';

interface AlbumArtworkProps {
  src: string;
  alt: string;
  className?: string;
  palette?: [string, string, string];
}

export function AlbumArtwork({ src, alt, className = '', palette }: AlbumArtworkProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center overflow-hidden border border-white/10 ${className}`}
        style={{
          background: palette
            ? `linear-gradient(145deg, ${palette[0]} 0%, ${palette[1]} 60%, ${palette[2]} 100%)`
            : 'linear-gradient(145deg, #272B3A 0%, #12141C 100%)',
        }}
      >
        <Disc3 className="w-1/3 h-1/3 text-white/60" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <div className={`overflow-hidden ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover select-none scale-[1.05]"
      />
    </div>
  );
}
