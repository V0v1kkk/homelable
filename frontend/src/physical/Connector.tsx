import type { Kind } from './model'

function Jack({ kind }: { kind: Kind }) {
  switch (kind) {
    case 'RJ45':
      return (
        <>
          <path d="M5 5H39V23H29V28H15V23H5Z" />
          <path d="M11 6v6m3-6v6m3-6v6m3-6v6m3-6v6m3-6v6m3-6v6m3-6v6" stroke="#eec573" />
          <path d="M5 26h6m22 0h6" strokeWidth="3" stroke="#91b3a5" />
        </>
      )
    case 'SFP':
    case 'SFP+':
      return (
        <>
          <path d="M3 6H41V26H3Z" />
          <path d="M7 10h30v10H7Z" stroke="#526778" />
          <path d="M16 23h12v3H16Z" fill="#8496a7" />
          {kind === 'SFP+' && <path d="M19 15h6m-3-3v6" />}
        </>
      )
    case 'USB-A':
      return (
        <>
          <rect x="4" y="8" width="36" height="16" rx="1" />
          <path d="M8 14h28" strokeWidth="5" stroke="#409cfa" />
        </>
      )
    case 'USB-B':
      return (
        <>
          <path d="M10 26V11L16 5H28L34 11V26Z" />
          <rect x="16" y="13" width="12" height="7" fill="#b7c8d4" />
        </>
      )
    case 'USB-C':
      return (
        <>
          <rect x="7" y="10" width="30" height="12" rx="6" />
          <path d="M13 16h18" strokeWidth="2.5" />
        </>
      )
    case 'DP':
      return (
        <>
          <path d="M4 8H40V24H11L4 17Z" />
          <path d="M10 15h24" strokeWidth="3" />
        </>
      )
    case 'HDMI':
      return (
        <>
          <path d="M4 9H40V17L34 23H10L4 17Z" />
          <path d="M10 15h24" strokeWidth="3" stroke="#c2a778" />
        </>
      )
    case 'C13':
    case 'C14':
      return (
        <>
          <path d="M5 28V12L12 4H32L39 12V28Z" />
          <path
            d="M13 16v8m9-16v8m9 0v8"
            strokeWidth={kind === 'C14' ? 3 : 5}
            stroke={kind === 'C14' ? '#e2e8f0' : '#435568'}
          />
        </>
      )
    case 'Type E':
      return (
        <>
          <circle cx="22" cy="16" r="15" fill="#dbe5ea" stroke="#718691" />
          <circle cx="15" cy="18" r="3.1" />
          <circle cx="29" cy="18" r="3.1" />
          <circle cx="22" cy="8" r="3" fill="#cfad61" stroke="#68583a" />
        </>
      )
    case 'Coax F':
      return (
        <>
          <path d="M7 16 15 3H29L37 16 29 29H15Z" fill="#55697d" />
          <circle cx="22" cy="16" r="10" strokeWidth="3" />
          <circle cx="22" cy="16" r="3" stroke="#e9b766" />
        </>
      )
    case 'Micro USB':
      return (
        <>
          <path d="M8 11H36L39 21H5Z" />
          <path d="M13 16H31" strokeWidth="3" />
        </>
      )
    case 'DC':
      return (
        <>
          <circle cx="22" cy="16" r="13" />
          <circle cx="22" cy="16" r="5" fill="#ecbd6c" />
        </>
      )
    case 'Other':
      return (
        <>
          <circle cx="22" cy="16" r="11" />
          <circle cx="22" cy="16" r="4" />
        </>
      )
  }
}

export function Connector({ kind, angle = 0 }: { kind: Kind; angle?: number }) {
  return (
    <svg
      viewBox="0 0 44 32"
      width="44"
      height="32"
      aria-hidden="true"
      style={{ transform: 'rotate(' + angle + 'deg)' }}
      stroke="#c0ccda"
      strokeWidth="1.6"
      fill="#080d13"
    >
      <Jack kind={kind} />
    </svg>
  )
}
