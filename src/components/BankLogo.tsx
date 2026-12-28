import React from 'react';

interface BankLogoProps {
  bankId: string;
  bankName?: string;
  color?: string;
  size?: number;
}

export const BankLogo: React.FC<BankLogoProps> = ({
  bankId,
  bankName = 'Банк',
  color = '#475569',
  size = 40,
}) => {
  const radius = Math.round(size * 0.27);

  const renderMark = () => {
    switch (bankId) {
      case 'tbank':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#FFDD2D" />
            <path
              d="M9 10h22v11c0 6.2-4.6 10.6-11 13-6.4-2.4-11-6.8-11-13V10z"
              fill="#FFFFFF"
              opacity="0.92"
            />
            <path d="M13 13.5h14v3.4h-5.1V27h-3.8V16.9H13v-3.4z" fill="#1F2937" />
          </svg>
        );

      case 'sber':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <defs>
              <linearGradient id="sberG" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#21A038" />
                <stop offset="55%" stopColor="#08A652" />
                <stop offset="100%" stopColor="#00C4F0" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="#123821" />
            <circle cx="20" cy="20" r="12" fill="none" stroke="url(#sberG)" strokeWidth="3.6" />
            <path
              d="M14.2 19.6l5.8 4 8.6-6.2"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        );

      case 'alfa':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#EF3124" />
            <path
              d="M20 9.5L13.5 26.5h3.3l1.3-3.6h3.8l1.3 3.6h3.3L20 9.5zm-1 10.6l1-3 1 3h-2z"
              fill="#FFFFFF"
            />
            <rect x="13.5" y="28.5" width="13" height="2.8" rx="1.4" fill="#FFFFFF" />
          </svg>
        );

      case 'vtb':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#0A2896" />
            <path d="M11 12.5h20l-1.5 3.6h-20L11 12.5z" fill="#00AAFF" />
            <path d="M9.5 18.2h20L28 21.8H8l1.5-3.6z" fill="#00AAFF" />
            <path d="M8 23.9h20l-1.5 3.6h-20L8 23.9z" fill="#FFFFFF" />
          </svg>
        );

      case 'ozon':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <defs>
              <linearGradient id="ozonG" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#005BFF" />
                <stop offset="100%" stopColor="#0039A6" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="url(#ozonG)" />
            <circle cx="20" cy="20" r="8.5" fill="none" stroke="#FFFFFF" strokeWidth="4.2" />
            <circle cx="29.5" cy="11.5" r="2.6" fill="#F91155" />
          </svg>
        );

      case 'yandex':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <defs>
              <linearGradient id="yaG" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#FF5238" />
                <stop offset="55%" stopColor="#C837AB" />
                <stop offset="100%" stopColor="#5B5BFF" />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="url(#yaG)" />
            <path
              d="M23 9.5h-4.4c-3.8 0-6.6 2.3-6.6 6.1 0 2.6 1.2 4.3 3.4 5.2L11.5 30h3.9l3.6-8.6H20.5V30H24V9.5h-1zm-2.5 9h-1.4c-2 0-3.3-1-3.3-2.9 0-1.9 1.2-3 3.2-3h1.5v5.9z"
              fill="#FFFFFF"
            />
          </svg>
        );

      case 'gpb':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#14237A" />
            <path
              d="M21.5 8.5c2.2 3.4 3.5 6.4 3.5 9.2 0 2.8-1.7 4.7-4.2 5.4v6.4h-3.4v-6.4c-2.5-.7-4.2-2.6-4.2-5.4 0-3.5 2.7-6.7 5.2-9.2l1.6-1.6 1.5 1.6z"
              fill="#38BDF8"
            />
            <rect x="13" y="29" width="14" height="2.8" rx="1.4" fill="#FFFFFF" />
          </svg>
        );

      case 'sovcom':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#FF3B4E" />
            <circle cx="20" cy="20" r="10.5" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
            <path
              d="M15.5 15.5l9 9m0-9l-9 9"
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        );

      case 'raif':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#FEE600" />
            <path
              d="M12.5 11.5l15 15m0-15l-15 15"
              stroke="#18181B"
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <circle cx="20" cy="20" r="3.2" fill="#FEE600" stroke="#18181B" strokeWidth="2.4" />
          </svg>
        );

      case 'mts':
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill="#E30613" />
            <path
              d="M20 9.5c4.5 0 8 5.2 8 11.2 0 5.3-3.4 9.3-8 9.3s-8-4-8-9.3c0-6 3.5-11.2 8-11.2z"
              fill="#FFFFFF"
            />
            <path
              d="M16 18.5h8m-4-4v8"
              stroke="#E30613"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </svg>
        );

      default:
        return (
          <svg viewBox="0 0 40 40" width={size} height={size}>
            <rect width="40" height="40" rx="11" fill={color} />
            <rect x="8" y="12" width="24" height="16" rx="3.5" fill="none" stroke="#FFFFFF" strokeWidth="2.4" />
            <rect x="8" y="16" width="24" height="3.2" fill="#FFFFFF" opacity="0.85" />
            <text
              x="29"
              y="25.5"
              textAnchor="end"
              fontSize="7"
              fontWeight="800"
              fill="#FFFFFF"
              fontFamily="system-ui, sans-serif"
            >
              {bankName.slice(0, 2).toUpperCase()}
            </text>
          </svg>
        );
    }
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: 'hidden',
        flexShrink: 0,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 8px rgba(0, 0, 0, 0.22)',
      }}
      aria-hidden="true"
    >
      {renderMark()}
    </div>
  );
};
