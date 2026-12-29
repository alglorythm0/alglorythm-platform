import './globals.css'
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
          <defs>
            <filter id="brand-ink" colorInterpolationFilters="sRGB">
              <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -2.6 0 1.72 0" />
            </filter>
          </defs>
        </svg>
        {children}
      </body>
    </html>
  )
}
