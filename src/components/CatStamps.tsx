export type CatStampMode = 'paw' | 'face';

interface StampPalette {
  nameVi: string;
  ink: string;
  soft: string;
}

const STAMP_PALETTES: StampPalette[] = [
  { nameVi: 'mực hoa hồng', ink: '#E11D48', soft: '#FFE4E6' },
  { nameVi: 'mực anh đào', ink: '#DB2777', soft: '#FCE7F3' },
  { nameVi: 'mực đào ngọt', ink: '#EA580C', soft: '#FFEDD5' },
  { nameVi: 'mực tử đinh hương', ink: '#9333EA', soft: '#F3E8FF' },
  { nameVi: 'mực dâu chín', ink: '#BE123C', soft: '#FFE4E6' },
  { nameVi: 'mực san hô', ink: '#F43F5E', soft: '#FFF1F2' },
];

const PAW_PAD_NAMES = [
  'đệm trái tim',
  'đệm đậu tròn',
  'đệm đám mây',
  'đệm cánh hoa',
  'đệm béo ú',
];

const PAW_TOE_NAMES = ['ngón tròn', 'ngón bầu dục', 'ngón tim nhỏ', 'ngón giọt sương'];

const FACE_EXPRESSION_NAMES = [
  'mèo cười tít mắt',
  'mèo nháy mắt',
  'mèo ngủ gật',
  'mèo mắt sao',
  'mèo tròn xoe',
  'mèo ngạc nhiên',
];

const FACE_MARKING_NAMES = [
  'vằn trán mướp',
  'đốm tam thể',
  'trái tim trán',
  'ngôi sao nhỏ',
  'má hồng xinh',
];

const TILT_ANGLES = [-16, -9, -4, 4, 10, 16];

/** Deterministic 32-bit FNV-1a hash so every date gets its own consistent cat stamp */
export function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick(seed: number, salt: number, mod: number): number {
  const mixed = Math.imul(seed ^ (salt * 2654435761), 2246822519) >>> 0;
  return mixed % mod;
}

export function describeCatStamp(
  seed: string,
  mode: CatStampMode = 'paw'
): { stampNumber: number; labelVi: string; kind: 'paw' | 'face' } {
  const h = hashSeed(seed);
  const stampNumber = (h % 999) + 1;
  const kind: 'paw' | 'face' = mode === 'face' ? 'face' : 'paw';
  const palette = STAMP_PALETTES[pick(h, 2, STAMP_PALETTES.length)];

  if (kind === 'paw') {
    const padName = PAW_PAD_NAMES[pick(h, 3, PAW_PAD_NAMES.length)];
    const toeName = PAW_TOE_NAMES[pick(h, 4, PAW_TOE_NAMES.length)];
    return {
      stampNumber,
      kind,
      labelVi: `Chân mèo ${padName}, ${toeName} (${palette.nameVi})`,
    };
  }

  const exprName = FACE_EXPRESSION_NAMES[pick(h, 5, FACE_EXPRESSION_NAMES.length)];
  const markName = FACE_MARKING_NAMES[pick(h, 6, FACE_MARKING_NAMES.length)];
  return {
    stampNumber,
    kind,
    labelVi: `${exprName} · ${markName} (${palette.nameVi})`,
  };
}

interface CatCalendarStampProps {
  seed: string;
  mode?: CatStampMode;
  isGoalMet?: boolean;
  className?: string;
}

/**
 * Generates 1,800+ unique Cat Paw stamps and 2,700+ unique Cat Face stamps
 * deterministically from any date seed (YYYY-MM-DD).
 */
export function CatCalendarStamp({
  seed,
  mode = 'paw',
  isGoalMet = true,
  className = 'w-6 h-6',
}: CatCalendarStampProps) {
  const h = hashSeed(seed);
  const kind: 'paw' | 'face' = mode === 'face' ? 'face' : 'paw';

  const palette = STAMP_PALETTES[pick(h, 2, STAMP_PALETTES.length)];
  const tilt = TILT_ANGLES[pick(h, 7, TILT_ANGLES.length)];
  const frameType = pick(h, 8, 3); // 0 = clean, 1 = dashed stamp circle, 2 = corner sparkles
  const opacity = isGoalMet ? 0.96 : 0.72;

  if (kind === 'paw') {
    const padType = pick(h, 3, 5);
    const toeType = pick(h, 4, 4);
    return (
      <svg
        viewBox="0 0 48 48"
        fill="none"
        className={className}
        style={{ color: palette.ink, opacity }}
        aria-hidden="true"
      >
        {frameType === 1 && (
          <circle
            cx="24"
            cy="24"
            r="21.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeDasharray="3.2 2.4"
            opacity="0.55"
          />
        )}
        {frameType === 2 && (
          <g fill="currentColor" opacity="0.65">
            <path d="M40.5 7l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z" />
            <circle cx="8" cy="39" r="1.4" />
          </g>
        )}

        <g transform={`rotate(${tilt} 24 24)`} fill="currentColor">
          {/* 4 Toe beans */}
          {toeType === 0 && (
            <>
              <circle cx="11.5" cy="21" r="4" />
              <circle cx="19" cy="14" r="4.2" />
              <circle cx="29" cy="14" r="4.2" />
              <circle cx="36.5" cy="21" r="4" />
            </>
          )}
          {toeType === 1 && (
            <>
              <ellipse cx="11.5" cy="21.5" rx="3.4" ry="4.8" transform="rotate(-18 11.5 21.5)" />
              <ellipse cx="19.2" cy="14.2" rx="3.5" ry="5" transform="rotate(-6 19.2 14.2)" />
              <ellipse cx="28.8" cy="14.2" rx="3.5" ry="5" transform="rotate(6 28.8 14.2)" />
              <ellipse cx="36.5" cy="21.5" rx="3.4" ry="4.8" transform="rotate(18 36.5 21.5)" />
            </>
          )}
          {toeType === 2 && (
            <>
              {/* Mini heart toes */}
              {[
                { x: 11.5, y: 21, r: -16 },
                { x: 19, y: 14, r: -5 },
                { x: 29, y: 14, r: 5 },
                { x: 36.5, y: 21, r: 16 },
              ].map((t, i) => (
                <path
                  key={i}
                  d="M0 3.2C-2.8 1.2-4.2-.6-3.8-2.2c.3-1.3 1.7-1.9 2.8-1.1.4.3.7.7 1 1.2.3-.5.6-.9 1-1.2 1.1-.8 2.5-.2 2.8 1.1.4 1.6-1 3.4-3.8 5.4z"
                  transform={`translate(${t.x} ${t.y}) rotate(${t.r}) scale(1.05)`}
                />
              ))}
            </>
          )}
          {toeType === 3 && (
            <>
              {/* Teardrop / petal toes */}
              {[
                { x: 11.5, y: 21, r: -22 },
                { x: 19, y: 14, r: -8 },
                { x: 29, y: 14, r: 8 },
                { x: 36.5, y: 21, r: 22 },
              ].map((t, i) => (
                <path
                  key={i}
                  d="M0 -4.8C2.4 -2 3.4 1.1 2.8 2.9 2.2 4.3-2.2 4.3-2.8 2.9-3.4 1.1-2.4-2 0-4.8z"
                  transform={`translate(${t.x} ${t.y}) rotate(${t.r})`}
                />
              ))}
            </>
          )}

          {/* Main Paw Pad */}
          {padType === 0 && (
            <path d="M24 38.5c-5.8-3.8-11-7.4-10.2-12.5.6-3.8 4.4-5.7 7.6-4.2 1.1.5 2 1.4 2.6 2.4.6-1 1.5-1.9 2.6-2.4 3.2-1.5 7 .4 7.6 4.2.8 5.1-4.4 8.7-10.2 12.5z" />
          )}
          {padType === 1 && (
            <path d="M24 22.5c5.8 0 11 4.5 11 9.5 0 3.7-2.6 6.2-6 6.2-1.9 0-3.4-.7-5-.7s-3.1.7-5 .7c-3.4 0-6-2.5-6-6.2 0-5 5.2-9.5 11-9.5z" />
          )}
          {padType === 2 && (
            <path d="M15.8 36.2c-2.6-.7-4.1-3.3-3.1-6.1.7-2 2.4-3.1 4.1-3.4.8-2.8 3.6-4.6 7.2-4.6s6.4 1.8 7.2 4.6c1.7.3 3.4 1.4 4.1 3.4 1 2.8-.5 5.4-3.1 6.1-2.2.6-4.4-.2-8.2-.2s-6 .8-8.2.2z" />
          )}
          {padType === 3 && (
            <path d="M24 22c3.5 0 5.5 2.4 7.8 4.8 2.3 2.4 3.2 5.4 1.7 8.1-1.3 2.4-4.2 3.1-6.5 2.1-1.1-.5-2-.8-3-.8s-1.9.3-3 .8c-2.3 1-5.2.3-6.5-2.1-1.5-2.7-.6-5.7 1.7-8.1C18.5 24.4 20.5 22 24 22z" />
          )}
          {padType === 4 && (
            <ellipse cx="24" cy="31" rx="10.2" ry="7.6" />
          )}

          {/* Tiny white inner shine for crispness */}
          <ellipse cx="21" cy="29.5" rx="2" ry="1.2" fill="#FFFFFF" opacity="0.35" />
        </g>
      </svg>
    );
  }

  // Cat Face Stamp Generator
  const earType = pick(h, 9, 5);
  const exprType = pick(h, 5, 6);
  const markType = pick(h, 6, 5);

  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={className}
      style={{ color: palette.ink, opacity }}
      aria-hidden="true"
    >
      {frameType === 1 && (
        <circle
          cx="24"
          cy="24"
          r="21.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray="2.8 2.4"
          opacity="0.55"
        />
      )}
      {frameType === 2 && (
        <path
          d="M40.5 8l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9.9-2z"
          fill="currentColor"
          opacity="0.7"
        />
      )}

      <g transform={`rotate(${Math.round(tilt * 0.6)} 24 24)`}>
        {/* Cat Head & Ears */}
        {earType === 0 && (
          <path
            d="M11 20L12.5 9.5l8 5.2c1.1-.3 2.3-.4 3.5-.4s2.4.1 3.5.4l8-5.2L37 20c1.4 2.1 2.2 4.5 2.2 7.1C39.2 34.4 32.5 39.5 24 39.5S8.8 34.4 8.8 27.1c0-2.6.8-5 2.2-7.1z"
            fill={palette.soft}
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}
        {earType === 1 && (
          /* Folded Scottish-fold ears */
          <path
            d="M10.5 21.5c-1.8-3.8-.5-8.4 3.4-9.2 2.4-.5 4.8.8 6.4 2.4 1.2-.2 2.4-.4 3.7-.4s2.5.2 3.7.4c1.6-1.6 4-2.9 6.4-2.4 3.9.8 5.2 5.4 3.4 9.2 1.1 1.7 1.7 3.7 1.7 5.8 0 7.1-6.7 12.2-15.2 12.2S8.8 34.4 8.8 27.3c0-2.1.6-4.1 1.7-5.8z"
            fill={palette.soft}
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}
        {earType === 2 && (
          /* Fluffy cheek tufts */
          <path
            d="M11 19.5L13 10l7.5 5c1.1-.3 2.3-.4 3.5-.4s2.4.1 3.5.4l7.5-5 2 9.5 3.4 4.2-2.6 2.6 1.6 3.5-3.4 2.5C33.4 36.8 29 39.5 24 39.5s-9.4-2.7-12-7.2l-3.4-2.5 1.6-3.5-2.6-2.6L11 19.5z"
            fill={palette.soft}
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
        )}
        {earType === 3 && (
          /* Pointy ears + tiny ribbon bow on left ear */
          <>
            <path
              d="M11 20L12.5 9.5l8 5.2c1.1-.3 2.3-.4 3.5-.4s2.4.1 3.5.4l8-5.2L37 20c1.4 2.1 2.2 4.5 2.2 7.1C39.2 34.4 32.5 39.5 24 39.5S8.8 34.4 8.8 27.1c0-2.6.8-5 2.2-7.1z"
              fill={palette.soft}
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M15 11.5l-3.5-2.2v4.4l3.5-2.2zm0 0l3.5-2.2v4.4l-3.5-2.2z" fill="currentColor" />
          </>
        )}
        {earType === 4 && (
          /* Round mochi cat head with small perky ears */
          <path
            d="M12.5 17.5L14 11l5.6 3.5c1.4-.4 2.9-.6 4.4-.6s3 .2 4.4.6L34 11l1.5 6.5c2.6 2.4 4.1 5.6 4.1 9.1 0 7.2-6.9 12.9-15.6 12.9S8.4 33.8 8.4 26.6c0-3.5 1.5-6.7 4.1-9.1z"
            fill={palette.soft}
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}

        {/* Forehead / Cheek Markings */}
        {markType === 0 && (
          <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.75">
            <path d="M24 15.5v3.5" />
            <path d="M20.8 16.2l.8 2.8" />
            <path d="M27.2 16.2l-.8 2.8" />
          </g>
        )}
        {markType === 1 && (
          <path d="M28.5 14.8c4 1 6.8 3.6 7.6 6.8-3.5.4-6.4-1.2-7.6-6.8z" fill="currentColor" opacity="0.28" />
        )}
        {markType === 2 && (
          <path
            d="M24 20.6c-1.5-1.1-2.5-2-2.2-3 .2-.8 1.1-1.1 1.7-.6.2.2.4.4.5.7.1-.3.3-.5.5-.7.6-.5 1.5-.2 1.7.6.3 1-.7 1.9-2.2 3z"
            fill="currentColor"
            opacity="0.8"
          />
        )}
        {markType === 3 && (
          <path d="M24 15.8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7.7-1.6z" fill="currentColor" opacity="0.8" />
        )}
        {markType === 4 && (
          <>
            <ellipse cx="14.8" cy="29.5" rx="2.7" ry="1.5" fill="currentColor" opacity="0.28" />
            <ellipse cx="33.2" cy="29.5" rx="2.7" ry="1.5" fill="currentColor" opacity="0.28" />
          </>
        )}

        {/* Eyes */}
        {exprType === 0 && (
          /* Happy ^ ^ */
          <g stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15.5 26.8c1-2.2 3-2.2 4 0" />
            <path d="M28.5 26.8c1-2.2 3-2.2 4 0" />
          </g>
        )}
        {exprType === 1 && (
          /* Wink • ^ */
          <>
            <circle cx="17.5" cy="26" r="2.1" fill="currentColor" />
            <path
              d="M28.5 26.5c1-2.2 3-2.2 4 0"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </>
        )}
        {exprType === 2 && (
          /* Cozy sleepy u u */
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M15.5 25.5c1 2 3 2 4 0" />
            <path d="M28.5 25.5c1 2 3 2 4 0" />
          </g>
        )}
        {exprType === 3 && (
          /* Starry eyes */
          <g fill="currentColor">
            <path d="M17.5 23.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9z" />
            <path d="M30.5 23.2l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8.8-1.9z" />
          </g>
        )}
        {exprType === 4 && (
          /* Cute round eyes with shine */
          <>
            <circle cx="17.5" cy="26" r="2.2" fill="currentColor" />
            <circle cx="30.5" cy="26" r="2.2" fill="currentColor" />
            <circle cx="16.8" cy="25.2" r="0.7" fill="#FFFFFF" />
            <circle cx="29.8" cy="25.2" r="0.7" fill="#FFFFFF" />
          </>
        )}
        {exprType === 5 && (
          /* Surprised o o */
          <g stroke="currentColor" strokeWidth="2">
            <circle cx="17.5" cy="25.8" r="2.1" />
            <circle cx="30.5" cy="25.8" r="2.1" />
          </g>
        )}

        {/* Cute Cat Mouth :3 */}
        <path
          d="M21 30.8c.9 1.4 2.2 1.4 3 0 .8 1.4 2.1 1.4 3 0"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="29.1" r="1.1" fill="currentColor" />

        {/* Whiskers */}
        <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" opacity="0.65">
          <path d="M7.5 26.5l4 .6" />
          <path d="M7.8 30l3.8-.5" />
          <path d="M40.5 26.5l-4 .6" />
          <path d="M40.2 30l-3.8-.5" />
        </g>
      </g>
    </svg>
  );
}
