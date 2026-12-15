// Icon set — inline SVGs (stroke style), no external dependency.
import * as React from 'react';

type IconProps = { className?: string };

function base(props: IconProps, children: React.ReactNode) {
  return (
    <svg
      className={props.className || 'w-5 h-5'}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={props.className?.includes('w-4') ? 2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const Icons = {
  Chat: (p: IconProps = {}) => base(p, <path d="M8 12h.01M12 12h.01M16 12h.01M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9Z" />),
  Settings: (p: IconProps = {}) => base(p, <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></>),
  User: (p: IconProps = {}) => base(p, <><path d="M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" /><path d="M12 14a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7Z" /></>),
  Menu: (p: IconProps = {}) => base(p, <path d="M4 6h16M4 12h16M4 18h16" />),
  Moon: (p: IconProps = {}) => base(p, <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />),
  Sun: (p: IconProps = {}) => base(p, <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></>),
  Plus: (p: IconProps = {}) => base(p, <path d="M12 5v14M5 12h14" />),
  Send: (p: IconProps = {}) => base(p, <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>),
  Attach: (p: IconProps = {}) => base(p, <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />),
  Trash: (p: IconProps = {}) => base(p, <><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>),
  Edit: (p: IconProps = {}) => base(p, <><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /><path d="m15 5 4 4" /></>),
  Download: (p: IconProps = {}) => base(p, <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>),
  Copy: (p: IconProps = {}) => base(p, <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>),
  Check: (p: IconProps = {}) => base(p, <path d="M20 6 9 17l-5-5" />),
  X: (p: IconProps = {}) => base(p, <path d="M18 6 6 18M6 6l12 12" />),
  AlertCircle: (p: IconProps = {}) => base(p, <><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></>),
  Info: (p: IconProps = {}) => base(p, <><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>),
  File: (p: IconProps = {}) => base(p, <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /></>),
  Code: (p: IconProps = {}) => base(p, <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />),
  Terminal: (p: IconProps = {}) => base(p, <><path d="m4 17 6-6-6-6" /><path d="M12 19h8" /></>),
  Spark: (p: IconProps = {}) => base(p, <path d="M13 10V3L4 14h7v7l9-11h-7Z" />),
  Hammer: (p: IconProps = {}) => base(p, <><path d="m15 12-8.5 8.5a2.12 2.12 0 1 1-3-3L12 9" /><path d="M17.64 15 22 10.64" /><path d="m20.91 11.7-1.25-1.44c-.6-.7-.96-1.66-1.07-2.66l-.15-1.25a2.7 2.7 0 0 0-.7-1.62L16.5 3.5" /><path d="m17.64 15-1.5 1.5" /></>),
  List: (p: IconProps = {}) => base(p, <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>),
  Chevron: (p: IconProps = {}) => base(p, <path d="m9 18 6-6-6-6" />),
  ChevronDown: (p: IconProps = {}) => base(p, <path d="m6 9 6 6 6-6" />),
  Search: (p: IconProps = {}) => base(p, <><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>),
  Globe: (p: IconProps = {}) => base(p, <><circle cx="12" cy="12" r="10" /><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" /></>),
  Shield: (p: IconProps = {}) => base(p, <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>),
  Lock: (p: IconProps = {}) => base(p, <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>),
  Clock: (p: IconProps = {}) => base(p, <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>),
  Image: (p: IconProps = {}) => base(p, <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21" /></>),
  Mic: (p: IconProps = {}) => base(p, <><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><path d="M12 19v3" /></>),
  Square: (p: IconProps = {}) => base(p, <rect x="3" y="3" width="18" height="18" rx="2" />),
  ArrowRight: (p: IconProps = {}) => base(p, <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>),
  ArrowLeft: (p: IconProps = {}) => base(p, <><path d="M19 12H5" /><path d="m12 19-7-7 7-7" /></>),
  ArrowUp: (p: IconProps = {}) => base(p, <><path d="M12 19V5" /><path d="m5 12 7-7 7 7" /></>),
  Logout: (p: IconProps = {}) => base(p, <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>),
  Document: (p: IconProps = {}) => base(p, <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8M16 13H8M16 17H8" /></>),
  Folder: (p: IconProps = {}) => base(p, <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />),
  Refresh: (p: IconProps = {}) => base(p, <><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" /><path d="M8 16H3v5" /></>),
  ThumbsUp: (p: IconProps = {}) => base(p, <><path d="M7 10v12" /><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" /></>),
  ThumbsDown: (p: IconProps = {}) => base(p, <><path d="M17 14V2" /><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z" /></>),
  Share: (p: IconProps = {}) => base(p, <><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></>),
  Archive: (p: IconProps = {}) => base(p, <><rect x="2" y="3" width="20" height="5" rx="1" /><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" /><path d="M10 12h4" /></>),
  Pin: (p: IconProps = {}) => base(p, <><path d="M12 17v5" /><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1z" /></>),
  PanelLeft: (p: IconProps = {}) => base(p, <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18" /></>),
  PanelLeftClose: (p: IconProps = {}) => base(p, <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M15 9l-3 3 3 3" /><path d="M9 3v18" /></>),
  PanelLeftOpen: (p: IconProps = {}) => base(p, <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M10 9l3 3-3 3" /><path d="M9 3v18" /></>),
  Bookmark: (p: IconProps = {}) => base(p, <path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />),
  Blocks: (p: IconProps = {}) => base(p, <><path d="M10 10h4" /><path d="M19 7V4a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z" /><path d="M19 21v-3a1 1 0 0 0-1-1h-2a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z" /><path d="M9 21v-3a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z" /><path d="M14 3v3a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1z" /><path d="M10 8.5v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1z" /></>),
  Wrench: (p: IconProps = {}) => base(p, <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />),
  Eye: (p: IconProps = {}) => base(p, <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>),
};