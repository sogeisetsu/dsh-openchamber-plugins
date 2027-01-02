#!/usr/bin/env node
/**
 * Exercise the reusable preview surface and its viewers with a minimal fake
 * DOM and no dependencies: diagram and image opening, wheel zoom, drag state,
 * right-click menu dispatch, copy-to-clipboard, and every close path.
 *
 * Loads the shipped client.js in a VM, instruments the factory to expose its
 * internal builders, then drives the real handlers through synthetic events.
 *
 * Usage: node plugins/dsh-mermaid/scripts/check-preview.mjs [client.js]
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const sourcePath = process.argv[2] === undefined
  ? path.resolve(here, '..', 'client.js')
  : path.resolve(process.argv[2])
const source = readFileSync(sourcePath, 'utf8')
const anchor = "return {\n  inject: ['slots', 'locale'],"
if (!source.includes(anchor)) {
  console.error('check-preview: cannot locate the factory return')
  process.exit(1)
}
const instrumented = source.replace(
  anchor,
  "globalThis.__mermaidPreviewCheck = { createPreviewComponent, createSvgViewer, createImageViewer, createPreviewAugmenter, previewImageFor, renderInto, STYLES, ui };\n" + anchor,
)
if (instrumented === source) {
  console.error('check-preview: failed to instrument the factory')
  process.exit(1)
}

let WINDOW = null
let DOCUMENT = null

function parseOptions(options) {
  if (typeof options === 'boolean') return { capture: options, once: false }
  return { capture: options?.capture === true, once: options?.once === true }
}

class FakeEvent {
  constructor(type, init = {}) {
    this.type = type
    this.bubbles = init.bubbles ?? true
    this.cancelable = init.cancelable ?? true
    this.target = init.target ?? null
    this.currentTarget = null
    this.clientX = init.clientX ?? 0
    this.clientY = init.clientY ?? 0
    this.button = init.button ?? 0
    this.pointerId = init.pointerId ?? 1
    this.deltaY = init.deltaY ?? 0
    this.key = init.key ?? ''
    this.defaultPrevented = false
    this.propagationStopped = false
    this.immediateStopped = false
  }
  preventDefault() { this.defaultPrevented = true }
  stopPropagation() { this.propagationStopped = true }
  stopImmediatePropagation() {
    this.propagationStopped = true
    this.immediateStopped = true
  }
}

class FakeEventTarget {
  constructor() {
    this.listeners = new Map()
  }
  addEventListener(type, listener, options) {
    const { capture, once } = parseOptions(options)
    const list = this.listeners.get(type) ?? []
    list.push({ listener, capture, once })
    this.listeners.set(type, list)
  }
  removeEventListener(type, listener, options) {
    const { capture } = parseOptions(options)
    const list = this.listeners.get(type)
    if (list === undefined) return
    const index = list.findIndex(entry => entry.listener === listener && entry.capture === capture)
    if (index >= 0) list.splice(index, 1)
  }
  callListeners(type, event, capturePhase, atTarget) {
    const list = this.listeners.get(type)
    if (list === undefined) return
    for (const entry of [...list]) {
      if (!atTarget && entry.capture !== capturePhase) continue
      if (entry.once) this.removeEventListener(type, entry.listener, { capture: entry.capture })
      event.currentTarget = this
      entry.listener.call(this, event)
      if (event.immediateStopped) return
    }
  }
  dispatchEvent(event) {
    if (event.target === null) event.target = this
    const chain = [this]
    if (this instanceof FakeNode) {
      let node = this.parentNode
      while (node !== null && node !== undefined) {
        chain.push(node)
        node = node.parentNode
      }
      if (chain[chain.length - 1] !== DOCUMENT) chain.push(DOCUMENT)
      chain.push(WINDOW)
    } else if (this === DOCUMENT) {
      chain.push(WINDOW)
    }
    // Capture: window first, down to the target's parent.
    for (let index = chain.length - 1; index >= 1; index -= 1) {
      chain[index].callListeners(event.type, event, true, false)
      if (event.propagationStopped) {
        event.currentTarget = null
        return !event.defaultPrevented
      }
    }
    this.callListeners(event.type, event, true, true)
    if (!event.propagationStopped && event.bubbles) {
      for (let index = 1; index < chain.length; index += 1) {
        chain[index].callListeners(event.type, event, false, false)
        if (event.propagationStopped) break
      }
    }
    event.currentTarget = null
    return !event.defaultPrevented
  }
}

class FakeNode extends FakeEventTarget {
  constructor(tagName) {
    super()
    this.tagName = tagName === undefined ? '' : String(tagName).toUpperCase()
    this.parentNode = null
    this.childNodes = []
    this.attributes = new Map()
    this._textContent = ''
  }
  get textContent() { return this._textContent }
  set textContent(value) {
    this.childNodes = []
    this._textContent = value === null || value === undefined ? '' : String(value)
  }
  appendChild(child) {
    if (child.parentNode !== null) child.remove()
    this.childNodes.push(child)
    child.parentNode = this
    return child
  }
  remove() {
    if (this.parentNode === null) return
    const list = this.parentNode.childNodes
    const index = list.indexOf(this)
    if (index >= 0) list.splice(index, 1)
    this.parentNode = null
  }
  contains(node) {
    let current = node
    while (current !== null && current !== undefined) {
      if (current === this) return true
      current = current.parentNode
    }
    return false
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value))
    if (name === 'class') this.className = String(value)
  }
  getAttribute(name) {
    if (name === 'class') {
      if (this.className !== undefined) return this.className
    }
    return this.attributes.has(name) ? this.attributes.get(name) : null
  }
  hasAttribute(name) { return this.attributes.has(name) }
  removeAttribute(name) { this.attributes.delete(name) }
}

class FakeElement extends FakeNode {
  constructor(tagName) {
    super(tagName)
    this.className = ''
    this.style = {}
    this.hidden = false
    this.scrollLeft = 0
    this.scrollTop = 0
    this.scrollWidth = 0
    this.scrollHeight = 0
    this.clientWidth = 100
    this.clientHeight = 100
    this._rect = { left: 0, top: 0, width: 0, height: 0 }
    this.classList = {
      add: (...names) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean))
        for (const name of names) set.add(name)
        this.className = [...set].join(' ')
      },
      remove: (...names) => {
        const set = new Set(this.className.split(/\s+/).filter(Boolean))
        for (const name of names) set.delete(name)
        this.className = [...set].join(' ')
      },
      toggle: (name, force) => {
        const has = this.classList.contains(name)
        const next = force === undefined ? !has : force
        if (next) this.classList.add(name)
        else this.classList.remove(name)
        return next
      },
      contains: name => this.className.split(/\s+/).filter(Boolean).includes(name),
    }
  }
  setAttribute(name, value) {
    super.setAttribute(name, value)
    if (name === 'width') this._rect.width = Number(value) || 0
    if (name === 'height') this._rect.height = Number(value) || 0
  }
  closest(selector) {
    let current = this
    while (current !== null && current !== undefined && current.classList !== undefined) {
      if (matchesSelector(current, selector)) return current
      current = current.parentNode
    }
    return null
  }
  getBoundingClientRect() {
    let width = this._rect.width
    let height = this._rect.height
    if (typeof this.style.width === 'string' && this.style.width.endsWith('px')) {
      width = parseFloat(this.style.width)
    } else if (this.attributes.has('width')) {
      width = Number(this.attributes.get('width')) || width
    }
    if (typeof this.style.height === 'string' && this.style.height.endsWith('px')) {
      height = parseFloat(this.style.height)
    } else if (this.attributes.has('height')) {
      height = Number(this.attributes.get('height')) || height
    }
    return {
      left: this._rect.left,
      top: this._rect.top,
      width,
      height,
      right: this._rect.left + width,
      bottom: this._rect.top + height,
    }
  }
  cloneNode(deep) {
    const copy = new FakeElement(this.tagName)
    copy.className = this.className
    copy.attributes = new Map(this.attributes)
    copy.style = { ...this.style }
    copy._rect = { ...this._rect }
    copy._textContent = this._textContent
    if (deep) {
      for (const child of this.childNodes) copy.appendChild(child.cloneNode(true))
    }
    return copy
  }
  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture() { return false }
  click() {
    this.dispatchEvent(new FakeEvent('click', { bubbles: true }))
  }
}

class FakeBlob {
  constructor(type) { this.type = type ?? '' }
}

class FakeCanvas extends FakeElement {
  constructor() {
    super('canvas')
    this.context = {
      fillStyle: '',
      fillRect() {},
      drawImage() {},
    }
  }
  getContext() { return this.context }
  toBlob(callback, type) {
    callback(new FakeBlob(type ?? 'image/png'))
  }
}

class FakeDocument extends FakeEventTarget {
  constructor() {
    super()
    this.parentNode = null
    this.body = new FakeElement('body')
    this.body.parentNode = this
  }
  createElement(tagName) {
    return tagName === 'canvas' ? new FakeCanvas() : new FakeElement(tagName)
  }
  getElementById() { return null }
  querySelectorAll() { return [] }
}

function matchesSelector(node, selector) {
  if (selector.startsWith('.')) return node.classList.contains(selector.slice(1))
  const attribute = selector.match(/^([a-zA-Z]*)\[([\w-]+)(?:="([^"]*)")?\]$/)
  if (attribute !== null) {
    const [, tag, name, value] = attribute
    if (tag !== '' && node.tagName !== tag.toUpperCase()) return false
    if (value !== undefined) return node.getAttribute(name) === value
    return node.hasAttribute(name)
  }
  if (/^[a-zA-Z]+$/.test(selector)) return node.tagName === selector.toUpperCase()
  return false
}

class FakeMutationObserver {
  constructor(callback) { this.callback = callback }
  observe() {}
  disconnect() {}
}

class FakeWindow extends FakeEventTarget {
  constructor() {
    super()
    this.innerWidth = 1000
    this.innerHeight = 800
    this.navigator = { clipboard: null }
  }
}

class FakeLoadImage {
  constructor() {
    this.onload = null
    this.onerror = null
    this.naturalWidth = 10
    this.naturalHeight = 10
  }
  set src(value) {
    this._src = value
    if (this.onload !== null) this.onload()
  }
  get src() { return this._src ?? '' }
}

class FakeClipboardItem {
  constructor(data) {
    this.data = data
    this.types = Object.keys(data)
  }
}

WINDOW = new FakeWindow()
DOCUMENT = new FakeDocument()
const clipboardWrites = []
const clipboard = {
  mode: 'resolve',
  write(items) {
    clipboardWrites.push(items)
    if (this.mode === 'reject') return Promise.reject(new Error('clipboard denied'))
    return Promise.resolve()
  },
}
WINDOW.navigator.clipboard = clipboard
const warnings = []

const loader = { definition: null, load(definition) { this.definition = definition } }
WINDOW.__ModuleLoader__ = loader
const sandbox = {
  window: WINDOW,
  document: DOCUMENT,
  __loadMermaid: () => {},
  Node: FakeNode,
  Element: FakeElement,
  navigator: WINDOW.navigator,
  console: { ...console, warn: (...args) => { warnings.push(args) } },
  setTimeout,
  clearTimeout,
  TextEncoder,
  btoa: globalThis.btoa,
  XMLSerializer: class FakeXMLSerializer {
    serializeToString() { return '<svg xmlns="http://www.w3.org/2000/svg"></svg>' }
  },
  Image: FakeLoadImage,
  ClipboardItem: FakeClipboardItem,
  MutationObserver: FakeMutationObserver,
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  URL: {
    createObjectURL: () => 'blob:fake-object-url',
    revokeObjectURL: () => {},
  },
  fetch: () => Promise.reject(new Error('fetch is not expected in this check')),
}
vm.createContext(sandbox)
vm.runInContext(instrumented, sandbox, { filename: sourcePath })
loader.definition.factory(name => {
  if (name === 'react') return {}
  throw new Error(`unexpected require: ${name}`)
})
const { ui, previewImageFor, createPreviewAugmenter, renderInto, STYLES } = sandbox.__mermaidPreviewCheck

const failures = []
let checks = 0
function expect(label, actual, wanted) {
  checks += 1
  if (actual !== wanted) failures.push(`${label}: expected ${JSON.stringify(wanted)}, got ${JSON.stringify(actual)}`)
}
function wait() {
  return new Promise(resolve => setTimeout(resolve, 0))
}
function walk(node, out = []) {
  for (const child of node.childNodes ?? []) {
    out.push(child)
    walk(child, out)
  }
  return out
}
function byClass(name) {
  return walk(DOCUMENT.body).find(node => node.classList?.contains(name))
}
function labels(menuRoot) {
  return menuRoot.childNodes.map(button => button.textContent)
}
function contextMenu(target, x = 300, y = 220) {
  return new FakeEvent('contextmenu', { target, clientX: x, clientY: y })
}
function wheel(target, y = -100, x = 200, cy = 150) {
  return new FakeEvent('wheel', { target, clientX: x, clientY: cy, deltaY: y })
}
function makeSvg() {
  const svg = DOCUMENT.createElement('svg')
  svg.viewBox = { baseVal: { width: 400, height: 200 } }
  svg._rect = { left: 100, top: 100, width: 400, height: 200 }
  return svg
}

ui.ready()
const overlayRoot = byClass('dsh-mermaid-overlay')
const stage = byClass('dsh-mermaid-overlay-stage')
const menuRoot = byClass('dsh-mermaid-menu')
const toast = byClass('dsh-mermaid-toast')

// --- Opened diagram: wheel zoom, right-click menu, and their coexistence ---
const svg = makeSvg()
ui.zoomSvg(svg)
expect('diagram overlay opens', overlayRoot.hidden, false)
const shown = stage.childNodes[0]
expect('diagram is mounted as a clone', shown !== svg && shown.tagName === 'SVG', true)
expect('diagram fits at its natural size', `${shown.getAttribute('width')}x${shown.getAttribute('height')}`, '400x200')

const wheelEvent = wheel(shown)
shown.dispatchEvent(wheelEvent)
expect('wheel zooms the opened diagram', shown.getAttribute('width'), '460')
expect('wheel zoom prevents page scrolling', wheelEvent.defaultPrevented, true)

const openedMenuEvent = contextMenu(shown)
shown.dispatchEvent(openedMenuEvent)
expect('right-click on the opened diagram is handled', openedMenuEvent.defaultPrevented, true)
expect('right-click opens the opened-diagram menu', menuRoot.hidden, false)
expect('opened diagram actions', labels(menuRoot).join('|'), 'Copy image|Save as SVG|Save as PNG')

// Wheel while the pointer is over the menu must still zoom, and the menu must
// survive the stage scrolling that zoom produces.
const wheelOverMenuEvent = wheel(menuRoot.childNodes[0], -100, 300, 220)
menuRoot.childNodes[0].dispatchEvent(wheelOverMenuEvent)
expect('wheel over the menu zooms the diagram', shown.getAttribute('width'), '529')
expect('wheel over the menu prevents page scrolling', wheelOverMenuEvent.defaultPrevented, true)
expect('wheel zoom keeps the menu open', menuRoot.hidden, false)
stage.dispatchEvent(new FakeEvent('scroll', { target: stage, bubbles: false }))
expect('stage scroll from zoom does not dismiss the menu', menuRoot.hidden, false)
DOCUMENT.dispatchEvent(new FakeEvent('scroll', { target: DOCUMENT, bubbles: false }))
expect('document scroll dismisses the menu', menuRoot.hidden, true)

// Right-button pointerdown must never start a drag, and left dragging must
// dismiss the menu first.
const rightDown = new FakeEvent('pointerdown', { target: shown, button: 2, clientX: 300, clientY: 220 })
shown.dispatchEvent(rightDown)
expect('right-button pointerdown does not start dragging', stage.classList.contains('is-dragging'), false)
shown.dispatchEvent(contextMenu(shown))
expect('context menu reopens after right-click', menuRoot.hidden, false)
const leftDown = new FakeEvent('pointerdown', { target: shown, button: 0, clientX: 200, clientY: 150 })
shown.dispatchEvent(leftDown)
expect('left pointerdown dismisses the menu', menuRoot.hidden, true)
expect('left pointerdown starts dragging', stage.classList.contains('is-dragging'), true)
shown.dispatchEvent(new FakeEvent('pointerup', { target: shown, button: 0 }))
expect('pointerup ends dragging', stage.classList.contains('is-dragging'), false)

// Copy from the opened diagram menu.
shown.dispatchEvent(contextMenu(shown))
menuRoot.childNodes[0].click()
await wait()
await wait()
expect('opened diagram copy writes the clipboard', clipboardWrites.length, 1)
const diagramItems = clipboardWrites[0]
expect('opened diagram clipboard type', diagramItems[0].types.join(','), 'image/png')
const diagramBlob = await diagramItems[0].data['image/png']
expect('opened diagram clipboard blob', diagramBlob.type, 'image/png')
expect('diagram copy success toast', toast.textContent, 'Image copied to clipboard')
expect('diagram copy toast is visible', toast.hidden, false)
expect('diagram copy toast is not a failure', toast.hasAttribute('data-failed'), false)

// Copy failure path.
clipboard.mode = 'reject'
shown.dispatchEvent(contextMenu(shown))
menuRoot.childNodes[0].click()
await wait()
await wait()
expect('copy failure shows an error toast', toast.textContent, 'Could not copy the image')
expect('copy failure marks the toast', toast.hasAttribute('data-failed'), true)
expect('copy failure is logged', warnings.length >= 1, true)
clipboard.mode = 'resolve'

// --- Opened image viewer (same preview component) ---
ui.overlay.close()
expect('overlay closes before image preview', overlayRoot.hidden, true)
ui.zoomImage('blob:image-1', 'sample alt')
expect('image overlay opens', overlayRoot.hidden, false)
const image = stage.childNodes[0]
expect('image viewer mounts an img', image.tagName, 'IMG')
expect('image viewer keeps the source', image.src, 'blob:image-1')
expect('image viewer keeps the alt text', image.alt, 'sample alt')
image.complete = true
image.naturalWidth = 800
image.naturalHeight = 600
image.dispatchEvent(new FakeEvent('load', { target: image, bubbles: false }))
expect('image fits after load', `${image.style.width}x${image.style.height}`, '800pxx600px')
const imageWheel = wheel(image, -100, 400, 300)
image.dispatchEvent(imageWheel)
expect('wheel zooms the opened image', image.style.width, '920px')
expect('image wheel zoom prevents page scrolling', imageWheel.defaultPrevented, true)

const imageMenuEvent = contextMenu(image, 400, 300)
image.dispatchEvent(imageMenuEvent)
expect('right-click on the opened image is handled', imageMenuEvent.defaultPrevented, true)
expect('opened image actions', labels(menuRoot).join('|'), 'Copy image|Save image as PNG')
menuRoot.childNodes[0].dispatchEvent(wheel(menuRoot.childNodes[0], -100, 400, 300))
expect('wheel over the image menu keeps zooming', image.style.width, '1058px')
expect('image menu stays open while zooming', menuRoot.hidden, false)
const writesBeforeImageCopy = clipboardWrites.length
menuRoot.childNodes[0].click()
await wait()
await wait()
expect('opened image copy writes the clipboard', clipboardWrites.length, writesBeforeImageCopy + 1)
const imageItems = clipboardWrites[clipboardWrites.length - 1]
expect('opened image clipboard type', imageItems[0].types.join(','), 'image/png')
const imageBlob = await imageItems[0].data['image/png']
expect('opened image clipboard blob', imageBlob.type, 'image/png')
expect('image copy success toast', toast.textContent, 'Image copied to clipboard')

// --- Close paths: close button, backdrop, Escape ---
byClass('dsh-mermaid-overlay-close').click()
expect('close button closes the overlay', overlayRoot.hidden, true)
expect('close button empties the stage', stage.childNodes.length, 0)

ui.zoomSvg(svg)
overlayRoot.dispatchEvent(new FakeEvent('mousedown', { target: overlayRoot, bubbles: true }))
expect('backdrop mousedown closes the overlay', overlayRoot.hidden, true)

ui.zoomSvg(svg)
DOCUMENT.dispatchEvent(new FakeEvent('keydown', { target: DOCUMENT, key: 'Escape' }))
expect('Escape closes the overlay', overlayRoot.hidden, true)

// --- Unopened diagram context menu keeps working and gains copy ---
ui.menuFor(contextMenu(svg, 50, 50), svg)
expect('unopened diagram menu opens', menuRoot.hidden, false)
expect('unopened diagram actions', labels(menuRoot).join('|'), 'Copy image|Enlarge|Save as SVG|Save as PNG')
const writesBeforeClosedCopy = clipboardWrites.length
menuRoot.childNodes[0].click()
await wait()
await wait()
expect('unopened diagram copy still writes the clipboard', clipboardWrites.length, writesBeforeClosedCopy + 1)
ui.menuFor(contextMenu(svg, 50, 50), svg)
menuRoot.childNodes[1].click()
await wait()
expect('Enlarge from the menu opens the overlay', overlayRoot.hidden, false)
expect('Enlarge opened the diagram clone', stage.childNodes[0].tagName, 'SVG')
ui.overlay.close()

// --- External image URL close via backdrop ---
ui.zoomImage('blob:image-2', '')
expect('second image opens', overlayRoot.hidden, false)
overlayRoot.dispatchEvent(new FakeEvent('mousedown', { target: overlayRoot, bubbles: true }))
expect('image overlay closes via backdrop', overlayRoot.hidden, true)

// --- Images use the plain presentation; diagrams keep the card ---
ui.zoomImage('blob:plain-1', 'plain')
expect('image viewer uses plain presentation', overlayRoot.classList.contains('is-plain'), true)
ui.overlay.close()
expect('plain presentation clears on close', overlayRoot.classList.contains('is-plain'), false)
ui.zoomSvg(svg)
expect('diagram viewer keeps the card presentation', overlayRoot.classList.contains('is-plain'), false)
ui.overlay.close()

// --- Unopened image context menu ---
function fakeImage(src = 'blob:test-image') {
  const image = DOCUMENT.createElement('img')
  image.src = src
  image.alt = 'x'
  image.complete = true
  image.naturalWidth = 100
  image.naturalHeight = 80
  return image
}
const previewImg = fakeImage('blob:preview-image')
ui.menuForImage(contextMenu(previewImg, 40, 40), previewImg)
expect('unopened image menu opens', menuRoot.hidden, false)
expect('unopened image actions', labels(menuRoot).join('|'), 'Copy image|Enlarge|Save image as PNG')
const writesBeforeImageMenuCopy = clipboardWrites.length
menuRoot.childNodes[0].click()
await wait()
await wait()
expect('unopened image copy writes the clipboard', clipboardWrites.length, writesBeforeImageMenuCopy + 1)
ui.menuForImage(contextMenu(previewImg, 40, 40), previewImg)
menuRoot.childNodes[1].click()
await wait()
expect('Enlarge from the image menu opens a plain overlay', overlayRoot.hidden === false && overlayRoot.classList.contains('is-plain'), true)
ui.overlay.close()

// --- Which images the plugin takes over ---
const sidebar = DOCUMENT.createElement('div')
sidebar.setAttribute('data-document-markdown', '')
const sideImg = fakeImage()
sidebar.appendChild(sideImg)
expect('previewImageFor accepts a sidebar preview image', previewImageFor(sideImg)?.source, 'blob:test-image')

const link = DOCUMENT.createElement('a')
const linkImg = fakeImage('blob:link-image')
link.appendChild(linkImg)
expect('previewImageFor ignores images inside links', previewImageFor(linkImg), null)

const host = DOCUMENT.createElement('div')
host.setAttribute('data-dsh-mermaid', '')
const hostImg = fakeImage('blob:host-image')
host.appendChild(hostImg)
expect('previewImageFor ignores images inside Mermaid hosts', previewImageFor(hostImg), null)

const markdownRoot = DOCUMENT.createElement('div')
markdownRoot.className = 'Abc_markdown'
const chatButton = DOCUMENT.createElement('button')
chatButton.className = 'Abc_imageButton'
const chatImg = fakeImage('blob:chat-image')
chatButton.appendChild(chatImg)
markdownRoot.appendChild(chatButton)
DOCUMENT.body.appendChild(markdownRoot)
expect('previewImageFor accepts a conversation Markdown image', previewImageFor(chatImg)?.source, 'blob:chat-image')

const gallery = DOCUMENT.createElement('div')
gallery.className = 'Xyz_gallery'
const frameButton = DOCUMENT.createElement('button')
frameButton.setAttribute('data-variant', 'single')
const attachmentImg = fakeImage('blob:attachment-image')
frameButton.appendChild(attachmentImg)
gallery.appendChild(frameButton)
DOCUMENT.body.appendChild(gallery)
expect('previewImageFor accepts an attachment gallery image', previewImageFor(attachmentImg)?.source, 'blob:attachment-image')

const rail = DOCUMENT.createElement('div')
rail.className = 'YtDIAG_rail'
rail.setAttribute('role', 'group')
const composerItem = DOCUMENT.createElement('div')
composerItem.className = 'YtDIAG_item'
const imageItem = DOCUMENT.createElement('div')
imageItem.className = 'Onur9G_imageItem'
const thumbButton = DOCUMENT.createElement('button')
thumbButton.className = 'Onur9G_thumbnail'
const composerImg = fakeImage('blob:composer-image')
thumbButton.appendChild(composerImg)
imageItem.appendChild(thumbButton)
composerItem.appendChild(imageItem)
rail.appendChild(composerItem)
DOCUMENT.body.appendChild(rail)
expect('previewImageFor accepts a composer draft thumbnail', previewImageFor(composerImg)?.source, 'blob:composer-image')

const failedButton = DOCUMENT.createElement('button')
failedButton.className = 'Onur9G_thumbnail Onur9G_thumbnailFailed'
const failedImg = fakeImage('blob:failed-image')
failedButton.appendChild(failedImg)
imageItem.appendChild(failedButton)
expect('previewImageFor ignores a failed composer thumbnail', previewImageFor(failedImg), null)

const refusedButton = DOCUMENT.createElement('button')
refusedButton.className = 'Onur9G_thumbnail Onur9G_thumbnailRefused'
const refusedImg = fakeImage('blob:refused-image')
refusedButton.appendChild(refusedImg)
imageItem.appendChild(refusedButton)
expect('previewImageFor ignores a refused composer thumbnail', previewImageFor(refusedImg), null)

const otherButton = DOCUMENT.createElement('button')
const otherImg = fakeImage('blob:other-image')
otherButton.appendChild(otherImg)
DOCUMENT.body.appendChild(otherButton)
expect('previewImageFor ignores unrelated button images', previewImageFor(otherImg), null)

const overlayImg = fakeImage('blob:overlay-image')
overlayRoot.appendChild(overlayImg)
expect('previewImageFor ignores images inside the overlay', previewImageFor(overlayImg), null)
overlayImg.remove()

// --- Document-level interception: conversation Markdown and attachments ---
const augmenter = createPreviewAugmenter(key => key)
chatImg.dispatchEvent(new FakeEvent('dragstart', { target: chatImg, bubbles: true }))
chatImg.click()
expect('click after dragging an image does not open the overlay', overlayRoot.hidden, true)
DOCUMENT.body.dispatchEvent(new FakeEvent('pointerdown', { target: DOCUMENT.body, bubbles: true }))
chatImg.click()
expect('clicking a conversation image opens the plugin overlay', overlayRoot.hidden, false)
expect('conversation image opens in the plain presentation', overlayRoot.classList.contains('is-plain'), true)
expect('conversation image mounts its own img', stage.childNodes[0]?.src, 'blob:chat-image')
ui.overlay.close()

chatImg.dispatchEvent(contextMenu(chatImg, 100, 100))
expect('conversation image right-click opens the plugin menu', menuRoot.hidden, false)
expect('conversation image context actions', labels(menuRoot).join('|'), 'Copy image|Enlarge|Save image as PNG')
ui.menu.close()

attachmentImg.click()
expect('clicking an attachment image opens the plugin overlay', overlayRoot.hidden, false)
expect('attachment image mounts its own img', stage.childNodes[0]?.src, 'blob:attachment-image')
ui.overlay.close()

composerImg.click()
expect('clicking a composer thumbnail opens the plugin overlay', overlayRoot.hidden, false)
const openedComposer = stage.childNodes[0]
expect('composer thumbnail mounts its own img', openedComposer?.src, 'blob:composer-image')
openedComposer.complete = true
openedComposer.naturalWidth = 800
openedComposer.naturalHeight = 600
openedComposer.dispatchEvent(new FakeEvent('load', { target: openedComposer, bubbles: false }))
expect('composer image fits after load', `${openedComposer.style.width}x${openedComposer.style.height}`, '800pxx600px')
const composerWheel = wheel(openedComposer, -100, 400, 300)
openedComposer.dispatchEvent(composerWheel)
expect('wheel zooms the opened composer image', openedComposer.style.width, '920px')
expect('composer image wheel zoom prevents page scrolling', composerWheel.defaultPrevented, true)
ui.overlay.close()

failedImg.click()
expect('clicking a failed composer thumbnail is not intercepted', overlayRoot.hidden, true)

linkImg.click()
expect('clicking an image inside a link is not intercepted', overlayRoot.hidden, true)

augmenter.dispose()
chatImg.click()
expect('disposing the augmenter removes document image listeners', overlayRoot.hidden, true)

ui.dispose()
expect('dispose removes the overlay', byClass('dsh-mermaid-overlay'), undefined)
expect('dispose removes the menu', byClass('dsh-mermaid-menu'), undefined)
expect('dispose removes the toast', byClass('dsh-mermaid-toast'), undefined)

// --- Render state drives the zoom button's availability ---
const fenceWrap = DOCUMENT.createElement('div')
fenceWrap.className = 'dsh-mermaid-wrap'
const fenceBlock = DOCUMENT.createElement('div')
fenceBlock.className = 'dsh-mermaid-block'
const fenceToolbar = DOCUMENT.createElement('div')
fenceToolbar.className = 'dsh-mermaid-toolbar'
const sourceToggle = DOCUMENT.createElement('button')
sourceToggle.className = 'dsh-mermaid-toggle'
const zoomToggle = DOCUMENT.createElement('button')
zoomToggle.className = 'dsh-mermaid-toggle dsh-mermaid-zoom'
fenceToolbar.appendChild(sourceToggle)
fenceToolbar.appendChild(zoomToggle)
fenceWrap.appendChild(fenceBlock)
fenceWrap.appendChild(fenceToolbar)
DOCUMENT.body.appendChild(fenceWrap)

sandbox.mermaid = {
  initialize() {},
  async render() { throw new Error('parse error on line 5') },
}
await renderInto(fenceBlock, 'bad', 'failed')
expect('failed render marks the block', fenceBlock.getAttribute('data-state'), 'error')
expect('failed render disables the zoom button', zoomToggle.disabled, true)
expect('failed render leaves the source toggle enabled', Boolean(sourceToggle.disabled), false)

sandbox.mermaid.render = async () => ({ svg: '<svg></svg>' })
await renderInto(fenceBlock, 'good', 'failed')
expect('successful render marks the block', fenceBlock.getAttribute('data-state'), 'ready')
expect('successful render enables the zoom button', zoomToggle.disabled, false)
expect('zoom button uses a lighter label token than the source toggle',
  /\.dsh-mermaid-zoom\s*\{[^}]*--dsw-alias-label-tertiary/.test(STYLES), true)
expect('disabled zoom button uses the caption token',
  /\.dsh-mermaid-zoom:disabled[^{]*\{[^}]*--dsw-alias-label-caption/.test(STYLES), true)

if (failures.length > 0) {
  for (const failure of failures) console.error(`check-preview: ${failure}`)
  console.error(`check-preview: ${failures.length} of ${checks} checks failed`)
  process.exit(1)
}
console.log(`check-preview: ${checks} checks passed`)
