import Markdown from 'react-markdown'

// Raw HTML and embedded third-party content are never mounted. Markdown stays on the server.
export function Prose({ text }: { text: string }) {
  return (
    <div className="prose">
      <Markdown
        skipHtml
        allowedElements={[
          'p',
          'h1',
          'h2',
          'h3',
          'h4',
          'h5',
          'h6',
          'ul',
          'ol',
          'li',
          'em',
          'strong',
          'a',
          'blockquote',
          'code',
          'pre',
          'hr',
          'br',
        ]}
        components={{
          h1: ({ children }) => <h2>{children}</h2>,
          a: ({ href, children }) =>
            href && /^(https?:\/\/|mailto:|#|\/(?![\/\\]))/i.test(href) ? (
              <a href={href} rel="noreferrer">
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
        }}
      >
        {text}
      </Markdown>
    </div>
  )
}
