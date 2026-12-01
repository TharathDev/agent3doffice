import React from 'react';

export const BrandMark: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 256 256"
    fill="none"
    aria-hidden="true"
    className="brand-mark-svg"
  >
    <rect width="256" height="256" rx="56" fill="#17191f" />
    <rect x="4" y="4" width="248" height="248" rx="52" stroke="#2f3440" strokeWidth="5" />
    <path d="M128 48L204 92L128 136L52 92L128 48Z" fill="#ebe4d3" />
    <path d="M52 92L128 136V208L52 164V92Z" fill="#e07a5f" />
    <path d="M204 92L128 136V208L204 164V92Z" fill="#14b8a6" />
    <path d="M128 76L164 97L128 118L92 97L128 76Z" fill="#3b82f6" fillOpacity="0.24" />
    <path d="M128 86L150 99L128 112L106 99L128 86Z" fill="#3b82f6" />
    <path d="M156 154L180 140V178L156 192V154Z" fill="#17191f" fillOpacity="0.55" />
    <path
      d="M128 48L204 92V164L128 208L52 164V92L128 48Z"
      stroke="#0f1116"
      strokeWidth="5"
      strokeLinejoin="round"
    />
    <path
      d="M52 92L128 136L204 92M128 136V208"
      stroke="#0f1116"
      strokeWidth="5"
      strokeLinejoin="round"
    />
  </svg>
);
