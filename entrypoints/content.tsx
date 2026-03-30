import { createRoot } from 'react-dom/client';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';

import { OverlayPanel } from '@/src/components/OverlayPanel';
import type {
  BackgroundMessage,
  BackgroundRequestEnvelope,
  ContentMessage,
  OverlayPayload,
  StatusResponse,
  TranslationResponse,
} from '@/src/lib/messages';
import { DEFAULT_TRANSLATION_CONCURRENCY } from '@/src/lib/messages';

const BLOCK_SELECTOR = 'p, li, blockquote, pre, td, th, h1, h2, h3, h4, h5, h6';
const INLINE_TRANSLATION_ATTR = 'data-translate-extension-inline';
const SKIP_CONTAINER_SELECTOR =
  'nav, header, footer, aside, form, [role="navigation"], [role="complementary"]';
const DOM_SCAN_DEBOUNCE_MS = 150;
const MIRRORED_TEXT_STYLE_PROPERTIES = [
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-stretch',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-transform',
  'text-decoration',
  'text-indent',
  'text-align',
  'direction',
  'writing-mode',
  'color',
  'white-space',
  'word-break',
  'overflow-wrap',
  'tab-size',
] as const;
const MIRRORED_LAYOUT_STYLE_PROPERTIES = [
  'width',
  'min-width',
  'max-width',
  'box-sizing',
  'margin-left',
  'margin-right',
  'margin-bottom',
] as const;
const MIRRORED_SURFACE_STYLE_PROPERTIES = [
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'border-radius',
  'background',
  'box-shadow',
  'overflow-x',
  'overflow-y',
] as const;

interface PageTranslationTarget {
  element: HTMLElement;
  text: string;
}

interface BackgroundRequest<TResponse> {
  requestId: string;
  promise: Promise<TResponse>;
}

interface ActiveTranslationRun {
  cancelled: boolean;
  activeRequestIds: Set<string>;
  activeElements: Set<HTMLElement>;
  cache: Map<string, BackgroundRequest<TranslationResponse>>;
  queue: PageTranslationTarget[];
  waiters: Array<(target: PageTranslationTarget | null) => void>;
  pendingScanRoots: Set<HTMLElement>;
  scheduledScanId: number | null;
  observer: MutationObserver | null;
  processedTextByElement: WeakMap<HTMLElement, string>;
  translationHosts: WeakMap<HTMLElement, HTMLElement>;
  discoveredCount: number;
  completedCount: number;
  insertedCount: number;
  skippedCount: number;
  concurrency: number;
  failure: Error | null;
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  cssInjectionMode: 'ui',
  async main(ctx) {
    let requestIdCounter = 0;

    let overlayState = createOverlayState({
      providerId: 'openai',
      targetLanguage: 'zh-CN',
      apiBaseUrl: 'https://api.openai.com/v1',
      modelName: 'gpt-4.1-mini',
      tokenState: 'missing',
      translationConcurrency: DEFAULT_TRANSLATION_CONCURRENCY,
    });
    let overlayRoot: HTMLElement | null = null;
    let activeTranslationRun: ActiveTranslationRun | null = null;

    const ui = await createShadowRootUi(ctx, {
      name: 'translate-extension-overlay',
      position: 'modal',
      anchor: 'body',
      append: 'last',
      zIndex: 2147483647,
      css: `
        html,
        body {
          margin: 0;
          width: 100vw;
          height: 100vh;
        }

        body {
          display: flex;
          justify-content: flex-end;
          align-items: flex-start;
          padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) 16px 16px;
          pointer-events: none;
          background: transparent;
        }
      `,
      onMount(uiContainer) {
        const app = document.createElement('div');
        app.className = 'overlay-root';
        uiContainer.append(app);
        overlayRoot = app;
        const root = createRoot(app);

        root.render(
          <OverlayPanel
            providerId={overlayState.providerId}
            targetLanguage={overlayState.targetLanguage}
            apiBaseUrl={overlayState.apiBaseUrl}
            modelName={overlayState.modelName}
            translationConcurrency={overlayState.translationConcurrency}
            tokenState={overlayState.tokenState}
            pageTitle={overlayState.pageTitle}
            pageUrl={overlayState.pageUrl}
            status={overlayState.status}
            translating={overlayState.translating}
            onClose={() => ui.remove()}
            onOpenSettings={openOptionsPage}
            onTranslatePage={translatePageInline}
            onStopTranslation={stopTranslation}
          />,
        );

        return { root };
      },
      onRemove(mounted) {
        overlayRoot = null;
        mounted?.root.unmount();
      },
    });

    const render = () => {
      if (!ui.mounted) {
        return;
      }

      ui.mounted.root.render(
        <OverlayPanel
          providerId={overlayState.providerId}
          targetLanguage={overlayState.targetLanguage}
          apiBaseUrl={overlayState.apiBaseUrl}
          modelName={overlayState.modelName}
          translationConcurrency={overlayState.translationConcurrency}
          tokenState={overlayState.tokenState}
          pageTitle={overlayState.pageTitle}
          pageUrl={overlayState.pageUrl}
          status={overlayState.status}
          translating={overlayState.translating}
          onClose={() => ui.remove()}
          onOpenSettings={openOptionsPage}
          onTranslatePage={translatePageInline}
          onStopTranslation={stopTranslation}
        />,
      );
    };

    const closeOverlay = () => {
      ui.remove();
    };

    const createBackgroundRequest = <TResponse,>(
      message: BackgroundMessage,
    ): BackgroundRequest<TResponse> => {
      const requestId = `req-${Date.now()}-${requestIdCounter++}`;
      const promise = browser.runtime
        .sendMessage({
          requestId,
          message,
        } satisfies BackgroundRequestEnvelope)
        .catch((error: unknown) => {
          throw toBackgroundRequestError(error);
        }) as Promise<TResponse>;

      return {
        requestId,
        promise,
      };
    };

    const sendBackgroundRequest = <TResponse,>(
      message: BackgroundMessage,
    ): Promise<TResponse> =>
      browser.runtime.sendMessage(message).catch((error: unknown) => {
        throw toBackgroundRequestError(error);
      }) as Promise<TResponse>;

    const disconnectTranslationRun = (translationRun: ActiveTranslationRun) => {
      translationRun.observer?.disconnect();
      translationRun.observer = null;

      if (translationRun.scheduledScanId !== null) {
        window.clearTimeout(translationRun.scheduledScanId);
        translationRun.scheduledScanId = null;
      }

      translationRun.pendingScanRoots.clear();
    };

    const flushTranslationRunWaiters = (translationRun: ActiveTranslationRun) => {
      if (translationRun.failure || translationRun.cancelled) {
        while (translationRun.waiters.length > 0) {
          translationRun.waiters.shift()?.(null);
        }
        return;
      }

      while (translationRun.waiters.length > 0 && translationRun.queue.length > 0) {
        translationRun.waiters.shift()?.(translationRun.queue.shift() ?? null);
      }
    };

    const renderTranslationRunStatus = (translationRun: ActiveTranslationRun) => {
      const waitingForMore =
        translationRun.queue.length === 0 && translationRun.activeRequestIds.size === 0;

      overlayState = {
        ...overlayState,
        status:
          translationRun.discoveredCount === 0
            ? '当前还没发现可翻译的正文，正在等待新加载内容...'
            : waitingForMore
              ? `已完成 ${translationRun.completedCount}/${translationRun.discoveredCount} 段，插入 ${translationRun.insertedCount} 条译文，跳过 ${translationRun.skippedCount} 条。正在等待滚动加载的新内容...`
              : `正在以 ${translationRun.concurrency} 并发翻译，已发现 ${translationRun.discoveredCount} 段，完成 ${translationRun.completedCount} 段，插入 ${translationRun.insertedCount} 条译文，跳过 ${translationRun.skippedCount} 条。`,
      };
      render();
    };

    const queueTargetsForRun = (
      translationRun: ActiveTranslationRun,
      targets: PageTranslationTarget[],
    ) => {
      let queuedCount = 0;

      for (const target of targets) {
        if (translationRun.cancelled || translationRun.failure) {
          break;
        }

        if (translationRun.activeElements.has(target.element)) {
          continue;
        }

        translationRun.activeElements.add(target.element);
        translationRun.queue.push(target);
        translationRun.discoveredCount += 1;
        queuedCount += 1;
      }

      flushTranslationRunWaiters(translationRun);

      if (queuedCount > 0) {
        renderTranslationRunStatus(translationRun);
      }
    };

    const flushPendingScanRoots = (translationRun: ActiveTranslationRun) => {
      if (translationRun.cancelled || translationRun.failure) {
        return;
      }

      const scanRoots = Array.from(translationRun.pendingScanRoots);
      translationRun.pendingScanRoots.clear();

      for (const root of scanRoots) {
        if (!root.isConnected) {
          continue;
        }

        queueTargetsForRun(translationRun, collectPageTargets(root, translationRun));
      }
    };

    const scheduleTranslationRunScan = (
      translationRun: ActiveTranslationRun,
      node: Node | null,
    ) => {
      if (translationRun.cancelled || translationRun.failure) {
        return;
      }

      const scanRoot = getScanRootElement(node);
      if (!scanRoot) {
        return;
      }

      translationRun.pendingScanRoots.add(scanRoot);

      if (translationRun.scheduledScanId !== null) {
        return;
      }

      translationRun.scheduledScanId = window.setTimeout(() => {
        translationRun.scheduledScanId = null;
        flushPendingScanRoots(translationRun);
      }, DOM_SCAN_DEBOUNCE_MS);
    };

    const waitForNextTarget = (
      translationRun: ActiveTranslationRun,
    ): Promise<PageTranslationTarget | null> => {
      if (translationRun.queue.length > 0) {
        return Promise.resolve(translationRun.queue.shift() ?? null);
      }

      if (translationRun.cancelled || translationRun.failure) {
        return Promise.resolve(null);
      }

      return new Promise((resolve) => {
        translationRun.waiters.push(resolve);
      });
    };

    const abortRunRequests = async (translationRun: ActiveTranslationRun) => {
      if (translationRun.activeRequestIds.size === 0) {
        return;
      }

      try {
        await sendBackgroundRequest<StatusResponse>({
          type: 'translation:abort',
          payload: {
            targetRequestIds: Array.from(translationRun.activeRequestIds),
          },
        });
      } catch {
        overlayState = {
          ...overlayState,
          status: '停止请求已发出，但部分进行中的调用可能仍会自行结束。',
        };
        render();
      }
    };

    const runTarget = async (
      translationRun: ActiveTranslationRun,
      target: PageTranslationTarget,
    ) => {
      if (translationRun.cancelled || translationRun.failure) {
        translationRun.activeElements.delete(target.element);
        return;
      }

      let request = translationRun.cache.get(target.text);
      if (!request) {
        request = createBackgroundRequest<TranslationResponse>({
          type: 'translation:run',
          payload: {
            text: target.text,
          },
        });
        translationRun.cache.set(target.text, request);
      }

      translationRun.activeRequestIds.add(request.requestId);
      renderTranslationRunStatus(translationRun);

      let shouldRescanElement = false;

      try {
        const response = assertTranslationResponse(await request.promise);
        if (!response.ok) {
          if (translationRun.cancelled && isAbortErrorMessage(response.error)) {
            return;
          }

          throw new Error(response.error);
        }

        if (translationRun.cancelled) {
          return;
        }

        const latestText = extractBlockText(target.element);
        if (!target.element.isConnected || latestText !== target.text) {
          shouldRescanElement =
            target.element.isConnected && shouldProcessBlockText(latestText);
          return;
        }

        translationRun.processedTextByElement.set(target.element, target.text);

        if (response.skipped) {
          removeInlineTranslation(target.element, translationRun);
          translationRun.skippedCount += 1;
        } else {
          upsertInlineTranslation(target.element, response.translatedText, translationRun);
          translationRun.insertedCount += 1;
        }

        translationRun.completedCount += 1;
      } finally {
        translationRun.activeRequestIds.delete(request.requestId);
        translationRun.activeElements.delete(target.element);

        if (shouldRescanElement && !translationRun.cancelled && !translationRun.failure) {
          queueTargetsForRun(
            translationRun,
            collectPageTargets(target.element, translationRun),
          );
        }

        renderTranslationRunStatus(translationRun);
      }
    };

    const translatePageInline = async () => {
      if (overlayState.translating) {
        return;
      }

      if (overlayState.tokenState === 'missing') {
        overlayState = {
          ...overlayState,
          status: '当前 provider 还没有配置 Token Key。先去设置页补齐认证信息。',
          translating: false,
        };
        render();
        return;
      }

      const translationRun: ActiveTranslationRun = {
        cancelled: false,
        activeRequestIds: new Set<string>(),
        activeElements: new Set<HTMLElement>(),
        cache: new Map<string, BackgroundRequest<TranslationResponse>>(),
        queue: [],
        waiters: [],
        pendingScanRoots: new Set<HTMLElement>(),
        scheduledScanId: null,
        observer: null,
        processedTextByElement: new WeakMap<HTMLElement, string>(),
        translationHosts: new WeakMap<HTMLElement, HTMLElement>(),
        discoveredCount: 0,
        completedCount: 0,
        insertedCount: 0,
        skippedCount: 0,
        concurrency: Math.max(1, overlayState.translationConcurrency),
        failure: null,
      };
      activeTranslationRun = translationRun;

      overlayState = {
        ...overlayState,
        translating: true,
        status: '正在准备整页翻译...',
      };
      render();

      clearInlineTranslationLabels();

      try {
        queueTargetsForRun(translationRun, collectPageTargets(document, translationRun));

        translationRun.observer = new MutationObserver((mutations) => {
          for (const mutation of mutations) {
            scheduleTranslationRunScan(translationRun, mutation.target);

            if (mutation.type === 'childList') {
              mutation.addedNodes.forEach((node) => {
                scheduleTranslationRunScan(translationRun, node);
              });
            }
          }
        });

        translationRun.observer.observe(document.body, {
          childList: true,
          subtree: true,
          characterData: true,
        });

        renderTranslationRunStatus(translationRun);

        await Promise.all(
          Array.from({ length: translationRun.concurrency }, async () => {
            while (true) {
              const target = await waitForNextTarget(translationRun);
              if (!target) {
                return;
              }

              try {
                await runTarget(translationRun, target);
              } catch (error) {
                if (translationRun.cancelled && isAbortError(error)) {
                  return;
                }

                if (!translationRun.failure) {
                  translationRun.failure =
                    error instanceof Error ? error : new Error('并发翻译任务执行失败。');
                  disconnectTranslationRun(translationRun);
                  void abortRunRequests(translationRun);
                }

                flushTranslationRunWaiters(translationRun);
                return;
              }
            }
          }),
        );

        if (translationRun.failure) {
          throw translationRun.failure;
        }

        overlayState = {
          ...overlayState,
          translating: false,
          status: `翻译已停止。已发现 ${translationRun.discoveredCount} 段，完成 ${translationRun.completedCount} 段，插入 ${translationRun.insertedCount} 条译文，跳过 ${translationRun.skippedCount} 条。`,
        };
      } catch (error) {
        overlayState = {
          ...overlayState,
          translating: false,
          status:
            translationRun.cancelled && isAbortError(error)
              ? '翻译已停止。'
              : error instanceof Error
                ? error.message
                : '翻译失败。',
        };
      } finally {
        disconnectTranslationRun(translationRun);
        flushTranslationRunWaiters(translationRun);

        if (activeTranslationRun === translationRun) {
          activeTranslationRun = null;
        }
      }

      render();
    };

    const stopTranslation = async () => {
      const translationRun = activeTranslationRun;
      if (!translationRun || translationRun.cancelled) {
        return;
      }

      translationRun.cancelled = true;

      overlayState = {
        ...overlayState,
        status:
          translationRun.activeRequestIds.size > 0
            ? `正在停止翻译，准备取消 ${translationRun.activeRequestIds.size} 个进行中的请求...`
            : '正在停止翻译并结束动态监听...',
      };
      render();

      disconnectTranslationRun(translationRun);
      flushTranslationRunWaiters(translationRun);
      await abortRunRequests(translationRun);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (!ui.mounted || !overlayRoot) {
        return;
      }

      const eventPath = event.composedPath();
      if (eventPath.includes(overlayRoot)) {
        return;
      }

      closeOverlay();
    };

    const messageListener = (message: ContentMessage) => {
      if (message.type !== 'overlay:toggle') {
        return;
      }

      if (ui.mounted) {
        closeOverlay();
        return;
      }

      overlayState = applyOverlayPayload(overlayState, message.payload);
      ui.mount();
      render();
    };

    browser.runtime.onMessage.addListener(messageListener);
    document.addEventListener('pointerdown', handlePointerDown, true);

    ctx.onInvalidated(() => {
      void stopTranslation();
      browser.runtime.onMessage.removeListener(messageListener);
      document.removeEventListener('pointerdown', handlePointerDown, true);
      closeOverlay();
    });
  },
});

function createOverlayState(payload: OverlayPayload) {
  return {
    pageTitle: document.title,
    pageUrl: window.location.href,
    providerId: payload.providerId,
    targetLanguage: payload.targetLanguage,
    apiBaseUrl: payload.apiBaseUrl,
    modelName: payload.modelName,
    translationConcurrency: payload.translationConcurrency,
    tokenState: payload.tokenState,
    status: '',
    translating: false,
  };
}

function applyOverlayPayload(
  currentState: ReturnType<typeof createOverlayState>,
  payload: OverlayPayload,
) {
  return {
    ...currentState,
    pageTitle: document.title,
    pageUrl: window.location.href,
    providerId: payload.providerId,
    targetLanguage: payload.targetLanguage,
    apiBaseUrl: payload.apiBaseUrl,
    modelName: payload.modelName,
    translationConcurrency: payload.translationConcurrency,
    tokenState: payload.tokenState,
  };
}

async function openOptionsPage(): Promise<void> {
  await browser.runtime.sendMessage({
    type: 'options:open',
  });
}

function toBackgroundRequestError(error: unknown): Error {
  if (!(error instanceof Error)) {
    return new Error('Background request failed.');
  }

  if (
    /Receiving end does not exist|message port closed|Extension context invalidated/i.test(
      error.message,
    )
  ) {
    return new Error('后台服务暂时不可用，请重试。');
  }

  return error;
}

function assertTranslationResponse(response: unknown): TranslationResponse {
  if (
    !response ||
    typeof response !== 'object' ||
    !('ok' in response) ||
    typeof response.ok !== 'boolean'
  ) {
    throw new Error('后台没有返回有效响应。');
  }

  return response as TranslationResponse;
}

function collectPageTargets(
  root: ParentNode = document,
  translationRun?: ActiveTranslationRun,
): PageTranslationTarget[] {
  return getTargetCandidateElements(root)
    .filter((element, _, elements) => !elements.some((other) => other !== element && element.contains(other)))
    .map((element) => toPageTranslationTarget(element, translationRun))
    .filter((target): target is PageTranslationTarget => target !== null);
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && isAbortErrorMessage(error.message);
}

function isAbortErrorMessage(message: string): boolean {
  return /\babort(?:ed)?\b|\bcancel(?:led)?\b/i.test(message);
}

function extractBlockText(element: HTMLElement): string {
  return serializeNodeText(element)
    .replace(/\r/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function shouldProcessBlockText(text: string): boolean {
  if (text.length < 2) {
    return false;
  }

  if (!/[\p{L}\p{N}\p{Script=Han}]/u.test(text)) {
    return false;
  }

  return true;
}

function isVisibleElement(element: HTMLElement): boolean {
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') {
    return false;
  }

  const rect = element.getBoundingClientRect();
  return rect.width > 0 || rect.height > 0;
}

function clearInlineTranslationLabels(): void {
  document
    .querySelectorAll<HTMLElement>(`[${INLINE_TRANSLATION_ATTR}="true"]`)
    .forEach((element) => element.remove());
}

function getTargetCandidateElements(root: ParentNode): HTMLElement[] {
  const candidates = new Set<HTMLElement>();

  if (root instanceof HTMLElement && root.matches(BLOCK_SELECTOR)) {
    candidates.add(root);
  }

  if ('querySelectorAll' in root && typeof root.querySelectorAll === 'function') {
    root
      .querySelectorAll<HTMLElement>(BLOCK_SELECTOR)
      .forEach((element) => candidates.add(element));

    root.querySelectorAll('br').forEach((breakElement) => {
      const container = getBrParagraphContainer(breakElement);
      if (container) {
        candidates.add(container);
      }
    });
  }

  return Array.from(candidates);
}

function toPageTranslationTarget(
  element: HTMLElement,
  translationRun?: ActiveTranslationRun,
): PageTranslationTarget | null {
  if (element.closest(`[${INLINE_TRANSLATION_ATTR}]`)) {
    return null;
  }

  if (element.closest(SKIP_CONTAINER_SELECTOR)) {
    return null;
  }

  if (!isVisibleElement(element)) {
    return null;
  }

  const text = extractBlockText(element);
  if (!shouldProcessBlockText(text)) {
    return null;
  }

  if (!translationRun) {
    return {
      element,
      text,
    };
  }

  if (translationRun.activeElements.has(element)) {
    return null;
  }

  const previousText = translationRun.processedTextByElement.get(element);
  if (previousText === text) {
    return null;
  }

  if (previousText && previousText !== text) {
    removeInlineTranslation(element, translationRun);
  }

  return {
    element,
    text,
  };
}

function getScanRootElement(node: Node | null): HTMLElement | null {
  if (!node) {
    return null;
  }

  if (node instanceof HTMLElement) {
    return node;
  }

  if (node instanceof Text) {
    return node.parentElement;
  }

  return null;
}

function getBrParagraphContainer(node: Element): HTMLElement | null {
  if (!(node instanceof HTMLBRElement)) {
    return null;
  }

  const container = node.parentElement;
  if (!container) {
    return null;
  }

  if (containsNestedBlockCandidate(container)) {
    return null;
  }

  const extractedText = extractBlockText(container);
  if (!shouldProcessBlockText(extractedText)) {
    return null;
  }

  return container;
}

function containsNestedBlockCandidate(container: HTMLElement): boolean {
  return Array.from(container.querySelectorAll<HTMLElement>(BLOCK_SELECTOR)).some(
    (candidate) => candidate !== container,
  );
}

function serializeNodeText(node: Node): string {
  if (node instanceof Text) {
    return node.textContent ?? '';
  }

  if (!(node instanceof HTMLElement)) {
    return '';
  }

  if (node.hasAttribute(INLINE_TRANSLATION_ATTR)) {
    return '';
  }

  if (node.tagName === 'BR') {
    return '\n\n';
  }

  let text = '';
  node.childNodes.forEach((childNode) => {
    text += serializeNodeText(childNode);
  });

  return text;
}

function upsertInlineTranslation(
  anchor: HTMLElement,
  translatedText: string,
  translationRun: ActiveTranslationRun,
): void {
  removeInlineTranslation(anchor, translationRun);
  const host = insertInlineTranslation(anchor, translatedText);
  translationRun.translationHosts.set(anchor, host);
}

function removeInlineTranslation(
  anchor: HTMLElement,
  translationRun: ActiveTranslationRun,
): void {
  const existingHost = translationRun.translationHosts.get(anchor);
  if (existingHost?.isConnected) {
    existingHost.remove();
  }
  translationRun.translationHosts.delete(anchor);
}

function insertInlineTranslation(anchor: HTMLElement, translatedText: string): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute(INLINE_TRANSLATION_ATTR, 'true');
  host.style.display = 'block';
  applyMirroredLayoutStyles(anchor, host);
  host.style.marginTop = '8px';

  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial;
      display: block;
    }

    .translation-wrap {
      display: grid;
      gap: 6px;
    }

    .translation-tag {
      display: inline-flex;
      align-items: center;
      justify-self: start;
      padding: 6px 10px;
      border-radius: 999px;
      background: rgba(234, 88, 12, 0.12);
      color: #c2410c;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
    }

    .translation-result {
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
    }
  `;

  const wrapper = document.createElement('div');
  wrapper.className = 'translation-wrap';

  const tag = document.createElement('span');
  tag.className = 'translation-tag';
  tag.textContent = '翻译';

  const result = document.createElement('div');
  result.className = 'translation-result';
  result.textContent = translatedText;
  applyMirroredTextStyles(anchor, result);
  applyMirroredSurfaceStyles(anchor, result);

  wrapper.append(tag, result);
  shadow.append(style, wrapper);

  anchor.insertAdjacentElement('afterend', host);
  return host;
}

function applyMirroredTextStyles(source: HTMLElement, target: HTMLElement): void {
  const computed = window.getComputedStyle(source);

  for (const property of MIRRORED_TEXT_STYLE_PROPERTIES) {
    const value = computed.getPropertyValue(property);
    if (value) {
      target.style.setProperty(property, value);
    }
  }

  target.style.display = 'block';
  target.style.margin = '0';
  target.style.padding = '0';
  target.style.border = '0';
  target.style.background = 'transparent';
  target.style.width = '100%';
  target.style.maxWidth = '100%';
  target.style.boxSizing = 'border-box';
}

function applyMirroredLayoutStyles(source: HTMLElement, target: HTMLElement): void {
  const computed = window.getComputedStyle(source);

  for (const property of MIRRORED_LAYOUT_STYLE_PROPERTIES) {
    const value = computed.getPropertyValue(property);
    if (value) {
      target.style.setProperty(property, value);
    }
  }

  target.style.boxSizing = 'border-box';

  const rect = source.getBoundingClientRect();
  const computedWidth = computed.getPropertyValue('width').trim();
  if (computedWidth && computedWidth !== 'auto') {
    target.style.width = computedWidth;
  } else if (rect.width > 0) {
    target.style.width = `${rect.width}px`;
  }
}

function applyMirroredSurfaceStyles(source: HTMLElement, target: HTMLElement): void {
  const computed = window.getComputedStyle(source);

  for (const property of MIRRORED_SURFACE_STYLE_PROPERTIES) {
    const value = computed.getPropertyValue(property);
    if (value) {
      target.style.setProperty(property, value);
    }
  }
}
