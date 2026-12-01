import React from 'react';

export const BrandMark: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 256 256"
    fill="none"
    aria-hidden="true"
    className="brand-mark-svg"
  >
    <rect width="256" height="256" rx="52" fill="#17191f" />
    <rect x="3" y="3" width="250" height="250" rx="49" stroke="#2f3440" strokeWidth="4" />
    <path d="M128 16L234 77L128 138L22 77L128 16Z" fill="#ebe4d3" />
    <path d="M22 77L128 138V240L22 179V77Z" fill="#e07a5f" />
    <path d="M234 77L128 138V240L234 179V77Z" fill="#14b8a6" />
    <path d="M128 54L178 83L128 112L78 83L128 54Z" fill="#3b82f6" fillOpacity="0.24" />
    <path d="M128 68L158 85.5L128 103L98 85.5L128 68Z" fill="#3b82f6" />
    <path d="M168 163L202 143V197L168 217V163Z" fill="#17191f" fillOpacity="0.58" />
    <path
      d="M128 16L234 77V179L128 240L22 179V77L128 16Z"
      stroke="#0f1116"
      strokeWidth="6"
      strokeLinejoin="round"
    />
    <path
      d="M22 77L128 138L234 77M128 138V240"
      stroke="#0f1116"
      strokeWidth="6"
      strokeLinejoin="round"
    />
  </svg>
);
