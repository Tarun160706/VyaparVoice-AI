export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    mic: (
      <>
        <rect x="8" y="2" width="8" height="13" rx="4" />
        <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
      </>
    ),
    book: (
      <>
        <path d="M4 3h14a2 2 0 0 1 2 2v16H6a2 2 0 0 1-2-2zM4 17h16M8 3v14" />
      </>
    ),
    store: (
      <>
        <path d="m3 9 2-6h14l2 6M4 11v10h16V11M9 21v-6h6v6" />
        <path d="M3 9q2 5 5 0 2 5 4 0 3 5 5 0 2 5 4 0" />
      </>
    ),
    wave: <path d="M2 10v4m4-8v12m4-16v20m4-17v14m4-12v10m4-7v4" />,
    sale: <path d="m4 16 6-6 4 4 7-9m-7 0h7v7" />,
    expense: <path d="m4 7 6 6 4-4 7 9m-7 0h7v-7" />,
    net: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="3" />
        <path d="M15 10h6v5h-6zM4 5l13-3" />
      </>
    ),
    keyboard: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="3" />
        <path d="M5 10h2m2 0h2m2 0h2m2 0h2M7 15h10" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
  }
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  )
}
export function Shop() {
  return (
    <svg className="shop" viewBox="0 0 260 165" fill="none" aria-hidden="true">
      <g stroke="#f2dbab" strokeWidth="1.3" strokeLinejoin="round">
        <circle cx="179" cy="40" r="19" fill="#ebbc6e" stroke="none" />
        <path d="M10 147h236M26 152h193M45 143V64h157v79" fill="#32634c" />
        <path d="M54 68h137v63H54z" fill="#164837" />
        <path d="M56 82h36v34H56zm8 0v34m12-34v34m9-34v34M56 99h36" />
        <path d="M105 70v52m50-52v52M97 110h80m-76-12h74" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <g key={i}>
            <path
              d={'M' + (108 + i * 11) + ' 96v-9h6v9zm0 12v-7h6v7z'}
              fill="#c8c394"
            />
          </g>
        ))}
        <path d="M42 38h159l11 25H32z" fill="#e9be78" />
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            d={'M' + (43 + i * 32) + ' 38h15l-4 25H' + (32 + i * 35) + 'z'}
            fill="#638768"
          />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <path
            key={i}
            d={'M' + (32 + i * 18) + ' 63h18v5q-9 10-18 0z'}
            fill={i % 2 ? '#ebc888' : '#719375'}
          />
        ))}
        <path d="M49 35h144v-7H49zM40 124h166v18H40z" fill="#719375" />
        <path
          d="M46 129h152m-152 7h152M30 143h42v-15H30zm-4-16h39v-14H26z"
          fill="#9f8051"
        />
        <path d="m32 117 26 6m-24 10 29 6" />
        <path d="M199 143q-9-15 0-27 8-11 9-20 9 18-6 31m1 11q1-14 17-17-3 9-17 17" />
        <path d="M194 138h17l-3 11h-10z" fill="#c8a570" />
      </g>
    </svg>
  )
}
