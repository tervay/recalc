import { cn } from 'cn';

import motorIcon from '~/assets/motor.svg';
import { useT } from '~/i18n/react';

interface LogoProps {
  color?: 'black' | 'white';
  alignment?: 'middle' | 'bottom';
}

export default function Logo({
  color = 'black',
  alignment = 'middle',
}: LogoProps) {
  const t = useT();

  return (
    <span className="inline-flex flex-col items-center">
      <div className="relative flex items-center gap-1">
        <img
          src={motorIcon}
          alt={t('ReCalc Logo')}
          className={cn(
            'h-12 w-12',
            color === 'white' ? 'svg-white' : 'svg-black',
          )}
          style={{ verticalAlign: alignment === 'bottom' ? 'sub' : 'middle' }}
        />
        <span
          className={cn(
            'relative text-3xl font-light',
            color === 'white' ? 'text-white' : 'text-black',
          )}
        >
          <span className="relative z-10 inline-block">ReCalc</span>
          {color === 'white' ? (
            <>
              {/* Shiny gradient overlay */}
              <span
                className="absolute inset-0 z-20 block overflow-hidden opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-safe:group-hover:animate-[shimmer_2s_infinite]"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(255, 255, 255, 0.4) 50%, transparent 100%)',
                  backgroundSize: '200% 100%',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                ReCalc
              </span>
            </>
          ) : (
            <>
              {/* Shiny gradient overlay for black text */}
              <span
                className="absolute inset-0 z-20 block overflow-hidden opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-safe:group-hover:animate-[shimmer_2s_infinite]"
                style={{
                  background:
                    'linear-gradient(90deg, transparent 0%, rgba(0, 0, 0, 0.3) 50%, transparent 100%)',
                  backgroundSize: '200% 100%',
                  WebkitBackgroundClip: 'text',
                  backgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                ReCalc
              </span>
            </>
          )}
        </span>
        {/* Animated underline spanning both SVG and text */}
        <span
          className={cn(
            'absolute inset-x-0 bottom-0 h-0.5 scale-x-0 group-hover:scale-x-100 motion-safe:transition-[scale] motion-safe:duration-500',
            color === 'white' ? 'bg-white' : 'bg-black',
          )}
        />
      </div>
      {/* <div
        className={cn(
          'text-center text-lg font-extralight max-md:hidden',
          color === 'white' ? 'text-white' : 'text-black',
        )}
      >
        A collaboration focused mechanical design calculator.
      </div> */}
    </span>
  );
}
