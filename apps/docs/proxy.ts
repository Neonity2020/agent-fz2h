import { NextFetchEvent, NextRequest, NextResponse } from 'next/server';
import { createI18nMiddleware } from 'fumadocs-core/i18n/middleware';
import { i18n } from './lib/i18n';
import { isMarkdownPreferred } from 'fumadocs-core/negotiation';

const i18nMiddleware = createI18nMiddleware(i18n);

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const pathname = request.nextUrl.pathname;

  // Match optional locale: /en/docs/path or /cn/docs/path or /docs/path
  const match = pathname.match(/^\/(?:(en|cn)\/)?docs(?:\/(.+))?$/);
  if (match) {
    const lang = match[1] || 'en'; // default to en if no prefix
    const docPath = match[2] || '';

    // Case 1: suffix .md, e.g. /docs/foo.md or /en/docs/foo.md
    if (docPath.endsWith('.md')) {
      const cleanPath = docPath.slice(0, -3); // remove .md
      return NextResponse.rewrite(
        new URL(`/llms.mdx/${lang}/docs/${cleanPath}/content.md`, request.nextUrl),
      );
    }

    // Case 2: Accept: text/markdown preferred
    if (isMarkdownPreferred(request)) {
      return NextResponse.rewrite(
        new URL(`/llms.mdx/${lang}/docs/${docPath}/content.md`, request.nextUrl),
      );
    }
  }

  // Otherwise run standard Fumadocs i18n redirection middleware
  return i18nMiddleware(request, event);
}

// Support both named and default exports for maximum compatibility
export default proxy;

export const config = {
  // Matcher ignoring Next.js internals, static assets, APIs, and favicon
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
