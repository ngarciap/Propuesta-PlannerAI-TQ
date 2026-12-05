// Replica los tokens `@theme --color-*` de src/index.css: un cambio de color se hace en ambos.

export const PRIMARY       = '#2559BF';
export const PRIMARY_SOFT  = '#DAE2FF';
export const PRIMARY_PALE  = '#F5F7FF';
export const PRIMARY_FORE  = '#0E2443';
export const PRIMARY_DEEP  = '#00388B';

export const SECONDARY      = '#193A73';
export const SECONDARY_SOFT = '#D2E2F7';
export const SECONDARY_PALE = '#F2F6FD';
export const SECONDARY_FORE = '#081A3A';
export const SECONDARY_DEEP = '#153160';

export const ACCENT      = '#147AA0';
export const ACCENT_SOFT = '#C6E7FE';
export const ACCENT_PALE = '#E2F3FE';
export const ACCENT_FORE = '#093246';
export const ACCENT_DEEP = '#00658C';

export const GRAY      = '#5C5E67';
export const GRAY_SOFT = '#EDEFF7';
export const GRAY_PALE = '#FAFAFD';
export const GRAY_FORE = '#3A3B42';
export const GRAY_DEEP = '#50525D';

export const LITE    = '#C9CBD1';
export const DEFAULT = '#3A3B42';

export const BLUE        = '#009FDA';
export const BLUE_SOFT   = '#F2FAFD';
export const PURPLE      = '#6800A9';
export const PURPLE_SOFT = '#F7F2FB';
export const TEAL        = '#16AFB5';
export const TEAL_SOFT   = '#F3FBFB';
export const LIME        = '#A8B400';
export const LIME_SOFT   = '#FBFBF2';
export const GOLD        = '#E4BE00';
export const GOLD_SOFT   = '#FEFCF2';
export const COBALT      = '#2559BF';
export const COBALT_SOFT = '#F4F6FC';
export const SLATE       = '#5C5E67';
export const SLATE_SOFT  = '#F7F7F7';
export const BERRY       = '#A90061';
export const BERRY_SOFT  = '#FBF2F7';

export const SUCCESS      = '#2E7D32';
export const SUCCESS_SOFT = '#EEFCE2';
export const SUCCESS_FORE = '#002201';
export const WARNING      = '#C76B00';
export const WARNING_SOFT = '#FFEBDB';
export const WARNING_FORE = '#2E1500';
export const ERROR_SOFT   = '#FFDAD7';
export const ERROR_FORE   = '#410004';
export const RED          = '#EF4444';

export const INFO_SOFT = '#F4F2FE';
export const INFO_FORE = '#150362';

export const CHART_PALETTE: string[] = [
  PRIMARY,
  ACCENT,
  BLUE,
  TEAL,
  LIME,
  GOLD,
  PURPLE,
  BERRY,
  SLATE,
  SECONDARY,
  PRIMARY_DEEP,
  PRIMARY_FORE,
];

export const SEMANTIC = {
  primary:   PRIMARY,
  secondary: SECONDARY,
  accent:    ACCENT,
  success:   SUCCESS,
  warning:   WARNING,
  error:     RED,
  neutral:   GRAY,
  info:      INFO_FORE,
} as const;

export const ALERT_COLORS = {
  green:  { bg: SUCCESS_SOFT, fg: SUCCESS_FORE },
  yellow: { bg: WARNING_SOFT, fg: WARNING_FORE },
  red:    { bg: ERROR_SOFT,   fg: ERROR_FORE   },
} as const;

export const AREA_COLORS = {
  primarySoft:   PRIMARY_SOFT,
  secondarySoft: SECONDARY_SOFT,
  accentSoft:    ACCENT_SOFT,
  successSoft:   SUCCESS_SOFT,
  warningSoft:   WARNING_SOFT,
  errorSoft:     ERROR_SOFT,
  infoSoft:      INFO_SOFT,
} as const;
