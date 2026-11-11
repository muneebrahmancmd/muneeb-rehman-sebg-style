// Astro ClientRouter–compatible navigation for the React clone.
//
// The original site's motion (GSAP timelines, dither reveals, the mascot, the
// circular "flood" page transition, the cover morph) is driven by Astro's
// view-transition lifecycle events. Rather than approximating that motion, the
// clone emits the same events with the same payload shape, so the original
// behaviour modules (vendored in public/_astro) run unmodified:
//
//   astro:before-preparation → loader() → astro:after-preparation
//   → document.startViewTransition( astro:before-swap → swap → astro:after-swap )
//   → (update callback done) → load route scripts → astro:page-load
import { flushSync } from 'react-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import meta from '../generated/meta.json'
import { routes } from '../generated/routes.js'

const loadedScripts = new Set()
let setPathState = null
let currentIndex = 0
let navigating = false
// The URL currently rendered. On popstate `location` has already moved, so
// Astro-style `from` must come from here, not from location.
let currentURL = new URL(location.href)

export const resolveRoute = (pathname) => {
  const clean = pathname.replace(/\/+$/, '') || '/'
  return routes[clean] ? clean : '/404'
}

export const bindRouter = (setPath) => {
  setPathState = setPath
}

// Original pages load these module scripts (in document order). Astro only
// executes a page's hoisted scripts the first time a page containing them is
// shown, then relies on their global listeners — mirror that exactly.
async function runRouteScripts(route) {
  for (const src of meta[route]?.scripts ?? []) {
    if (loadedScripts.has(src)) continue
    loadedScripts.add(src)
    // Injected as real <script type=module> tags (not import()) so Vite serves
    // the vendored files from public/ untouched, exactly as the original did.
    await new Promise((resolve, reject) => {
      const el = Object.assign(document.createElement('script'), { type: 'module', src })
      el.onload = resolve
      el.onerror = reject
      document.body.append(el)
    })
  }
}

function applyHead(route) {
  const m = meta[route]
  if (!m) return
  document.title = m.title
  for (const tag of m.meta) {
    const key = tag.name ? 'name' : 'property'
    let el = document.head.querySelector(`meta[${key}="${CSS.escape(tag[key])}"]`)
    if (!el) {
      el = document.createElement('meta')
      document.head.append(el)
    }
    for (const [k, v] of Object.entries(tag)) el.setAttribute(k, v)
  }
}

// Astro's `newDocument`: a parsed, detached copy of the destination page that
// listeners may inspect and mutate before the swap.
function buildNewDocument(route) {
  const m = meta[route]
  const main = renderToStaticMarkup(createElement(routes[route]))
  const doc = new DOMParser().parseFromString(
    `<!doctype html><html lang="en" class="${m.htmlClass}"><head><title></title></head>` +
      `<body class="${m.bodyClass}" style="${m.bodyStyle}">${main}</body></html>`,
    'text/html',
  )
  // Remember each element's pristine style so mutations made by listeners
  // (e.g. view-transition-name on the cover) can be replayed on the live DOM.
  doc.querySelectorAll('main [style], main *').forEach((el) => {
    el.__origStyle = el.getAttribute('style')
  })
  return doc
}

const pathTo = (root, el) => {
  const path = []
  while (el && el !== root) {
    path.unshift([...el.parentElement.children].indexOf(el))
    el = el.parentElement
  }
  return path
}
const atPath = (root, path) => path.reduce((el, i) => el?.children[i], root)

// Copy inline-style mutations made on newDocument's <main> onto the live <main>.
function syncMutatedStyles(newDoc) {
  const srcMain = newDoc.querySelector('main')
  const liveMain = document.querySelector('main')
  if (!srcMain || !liveMain) return
  srcMain.querySelectorAll('*').forEach((el) => {
    const now = el.getAttribute('style')
    if (now === el.__origStyle && !el.__synced) return
    const live = atPath(liveMain, pathTo(srcMain, el))
    if (!live) return
    el.__synced = true
    if (now === null) live.removeAttribute('style')
    else live.setAttribute('style', now)
  })
}

function swapRootAttributes(newDoc) {
  const html = document.documentElement
  const keep = new Set(['data-astro-transition'])
  for (const { name } of [...html.attributes]) if (!keep.has(name)) html.removeAttribute(name)
  for (const { name, value } of [...newDoc.documentElement.attributes]) html.setAttribute(name, value)
  const body = document.body
  for (const { name } of [...body.attributes]) body.removeAttribute(name)
  for (const { name, value } of [...newDoc.body.attributes]) body.setAttribute(name, value)
}

function saveScroll() {
  if (navigating) return
  history.replaceState({ ...history.state, index: currentIndex, scrollX, scrollY }, '')
}

export async function navigate(href, opts = {}) {
  if (navigating) return
  try {
    await transition(href, opts)
  } catch (err) {
    // Astro falls back to a full page load when a client navigation fails.
    console.error('[router] client navigation failed, reloading', err)
    location.href = href
  } finally {
    navigating = false
  }
}

async function transition(href, { navigationType = 'push', direction = 'forward', sourceElement, state } = {}) {
  const from = currentURL
  const to = new URL(href, location.href)
  const route = resolveRoute(to.pathname)
  if (navigationType === 'push') saveScroll()
  navigating = true

  const prep = new Event('astro:before-preparation', { cancelable: true })
  Object.assign(prep, {
    from, to, direction, navigationType, sourceElement, info: undefined, formData: undefined,
    signal: new AbortController().signal,
    newDocument: document.implementation.createHTMLDocument(''),
    loader: async () => {
      prep.newDocument = buildNewDocument(route)
    },
  })
  document.dispatchEvent(prep)
  if (prep.defaultPrevented) return
  await prep.loader()
  document.dispatchEvent(Object.assign(new Event('astro:after-preparation'), { from, to, direction, navigationType, sourceElement, newDocument: prep.newDocument }))

  if (navigationType === 'push') {
    currentIndex += 1
    history.pushState({ index: currentIndex, scrollX: 0, scrollY: 0 }, '', to.href)
  }

  const newDocument = prep.newDocument
  const html = document.documentElement
  html.setAttribute('data-astro-transition', direction)

  const update = async () => {
    const swapEvent = new Event('astro:before-swap')
    Object.assign(swapEvent, {
      from, to, direction, navigationType, sourceElement, newDocument, viewTransition: vt,
      swap: () => {
        currentURL = to
        swapRootAttributes(newDocument)
        applyHead(route)
        flushSync(() => setPathState(route))
        syncMutatedStyles(newDocument)
      },
    })
    document.dispatchEvent(swapEvent)
    swapEvent.swap()
    if (navigationType === 'traverse' && state) scrollTo({ left: state.scrollX ?? 0, top: state.scrollY ?? 0, behavior: 'instant' })
    else if (to.hash) document.getElementById(decodeURIComponent(to.hash.slice(1)))?.scrollIntoView()
    else scrollTo({ left: 0, top: 0, behavior: 'instant' })
    document.dispatchEvent(new Event('astro:after-swap'))
  }

  let vt
  if (document.startViewTransition) {
    vt = document.startViewTransition(update)
  } else {
    // Astro's "animate" fallback: run the update without a transition.
    const done = update()
    vt = { updateCallbackDone: done, ready: done, finished: done, skipTransition() {} }
  }
  // Like Astro, a skipped/aborted transition is not an error: the update still runs.
  vt.ready.catch(() => {})
  vt.finished
    .catch(() => {})
    .finally(() => {
      html.removeAttribute('data-astro-transition')
      // Listeners clean up newDocument in their own `viewTransition.finished.finally`
      // (e.g. Layout removes the cover's view-transition-name). Those handlers were
      // registered after this one, so mirror their result on the next task, not now;
      // otherwise a stale `cover` name survives and the next transition aborts with
      // two elements sharing it.
      setTimeout(() => syncMutatedStyles(newDocument), 0)
    })
  await vt.updateCallbackDone
  navigating = false
  await runRouteScripts(route)
  document.dispatchEvent(new Event('astro:page-load'))
}

const isNavigableLink = (e, a) => {
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false
  if (a.target && a.target !== '_self') return false
  if (a.hasAttribute('download') || a.dataset.astroReload !== undefined) return false
  const url = new URL(a.href, location.href)
  if (url.origin !== location.origin) return false
  // Same-page hash links scroll natively.
  if (url.pathname === location.pathname && url.search === location.search && url.hash) return false
  return true
}

export async function startRouter() {
  history.scrollRestoration = 'manual'
  currentIndex = history.state?.index ?? 0
  history.replaceState({ ...history.state, index: currentIndex, scrollX, scrollY }, '')

  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href]')
    if (!isNavigableLink(e, a)) return
    e.preventDefault()
    navigate(a.href, { sourceElement: a })
  })
  addEventListener('popstate', (e) => {
    if (!e.state) return // hash-only change
    const nextIndex = e.state.index ?? 0
    const direction = nextIndex < currentIndex ? 'back' : 'forward'
    const prevIndex = currentIndex
    currentIndex = nextIndex
    navigate(location.href, { navigationType: 'traverse', direction, state: e.state }).catch(() => {
      currentIndex = prevIndex
    })
  })
  addEventListener('scroll', () => {
    clearTimeout(startRouter._t)
    startRouter._t = setTimeout(saveScroll, 100)
  }, { passive: true })

  const route = resolveRoute(location.pathname)
  const m = meta[route]
  document.documentElement.className = m.htmlClass
  document.body.className = m.bodyClass
  document.body.setAttribute('style', m.bodyStyle)
  applyHead(route)
  await runRouteScripts(route)
  // Astro fires the first page-load once the document and its scripts are ready.
  document.dispatchEvent(new Event('astro:page-load'))
}
