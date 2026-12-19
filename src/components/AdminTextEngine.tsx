import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Download,
  FileEdit,
  ListChecks,
  MousePointerClick,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  makeOverrideKey,
  sanitizeScope,
  useAdminText,
  type TextOverrideRecord,
} from '../context/AdminTextContext';

interface EditableCandidate {
  originalText: string;
  currentText: string;
  kind: 'text' | 'placeholder';
  tagName: string;
}

interface EditorModalState {
  candidates: EditableCandidate[];
  selectedIdx: number;
  draftText: string;
  scope: string;
}

// Persistent per-DOM-node tracking maps so React updates and repeated edits never drift
const textNodeOriginalMap = new WeakMap<Text, string>();
const textNodeLastWrittenMap = new WeakMap<Text, string>();
const placeholderOriginalMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();
const placeholderLastWrittenMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();

const IGNORED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'PATH', 'TEXTAREA', 'INPUT']);

function isInsideAdminUi(node: Node | null): boolean {
  let el: Element | null =
    node instanceof Element ? node : node?.parentElement ?? null;
  while (el) {
    if (el.getAttribute('data-admin-ui') === 'true') return true;
    el = el.parentElement;
  }
  return false;
}

function getDirectTextNodes(el: Element): Text[] {
  const nodes: Text[] = [];
  for (let i = 0; i < el.childNodes.length; i += 1) {
    const child = el.childNodes[i];
    if (child.nodeType === Node.TEXT_NODE && (child.nodeValue || '').trim().length > 0) {
      nodes.push(child as Text);
    }
  }
  return nodes;
}

function getAllTextNodesWithin(el: Element, maxCount = 8): Text[] {
  const result: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let cur = walker.nextNode();
  while (cur && result.length < maxCount) {
    const parent = cur.parentElement;
    if (
      parent &&
      !IGNORED_TAGS.has(parent.tagName) &&
      !isInsideAdminUi(parent) &&
      (cur.nodeValue || '').trim().length > 0
    ) {
      result.push(cur as Text);
    }
    cur = walker.nextNode();
  }
  return result;
}

function getOriginalForTextNode(node: Text): string {
  const raw = node.nodeValue || '';
  const trimmed = raw.trim();
  const lastWritten = textNodeLastWrittenMap.get(node);
  if (!textNodeOriginalMap.has(node) || (lastWritten !== undefined && raw !== lastWritten)) {
    if (trimmed) {
      textNodeOriginalMap.set(node, trimmed);
      textNodeLastWrittenMap.set(node, raw);
    }
    return trimmed;
  }
  return textNodeOriginalMap.get(node) ?? trimmed;
}

function getOriginalForPlaceholder(el: HTMLInputElement | HTMLTextAreaElement): string {
  const raw = el.placeholder || '';
  const trimmed = raw.trim();
  const lastWritten = placeholderLastWrittenMap.get(el);
  if (!placeholderOriginalMap.has(el) || (lastWritten !== undefined && raw !== lastWritten)) {
    if (trimmed) {
      placeholderOriginalMap.set(el, trimmed);
      placeholderLastWrittenMap.set(el, raw);
    }
    return trimmed;
  }
  return placeholderOriginalMap.get(el) ?? trimmed;
}

function findEditableTargetElement(start: EventTarget | null): Element | null {
  if (!(start instanceof Element)) return null;
  if (isInsideAdminUi(start)) return null;

  if (
    (start instanceof HTMLInputElement || start instanceof HTMLTextAreaElement) &&
    start.placeholder.trim().length > 0
  ) {
    return start;
  }

  let cur: Element | null = start;
  let depth = 0;
  while (cur && depth < 6) {
    if (cur.getAttribute('data-admin-ui') === 'true') return null;
    if (
      (cur instanceof HTMLInputElement || cur instanceof HTMLTextAreaElement) &&
      cur.placeholder.trim().length > 0
    ) {
      return cur;
    }
    if (getDirectTextNodes(cur).length > 0) {
      return cur;
    }
    // If clicking a button/link/label containing an icon + span, check shallow text nodes
    if (
      (cur.tagName === 'BUTTON' ||
        cur.tagName === 'A' ||
        cur.tagName === 'LABEL' ||
        cur.tagName === 'OPTION') &&
      getAllTextNodesWithin(cur, 3).length > 0
    ) {
      return cur;
    }
    cur = cur.parentElement;
    depth += 1;
  }

  return null;
}

function getCaretTextNodeAtPoint(x: number, y: number): Text | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (px: number, py: number) => { offsetNode: Node } | null;
    caretRangeFromPoint?: (px: number, py: number) => Range | null;
  };
  try {
    if (typeof doc.caretPositionFromPoint === 'function') {
      const pos = doc.caretPositionFromPoint(x, y);
      if (pos?.offsetNode && pos.offsetNode.nodeType === Node.TEXT_NODE) {
        const tn = pos.offsetNode as Text;
        if ((tn.nodeValue || '').trim().length > 0 && !isInsideAdminUi(tn)) {
          return tn;
        }
      }
    } else if (typeof doc.caretRangeFromPoint === 'function') {
      const range = doc.caretRangeFromPoint(x, y);
      if (range?.startContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
        const tn = range.startContainer as Text;
        if ((tn.nodeValue || '').trim().length > 0 && !isInsideAdminUi(tn)) {
          return tn;
        }
      }
    }
  } catch {
    // Ignore browser differences
  }
  return null;
}

export function AdminTextEngine() {
  const {
    isAdmin,
    overrides,
    overrideList,
    activeScope,
    editMode,
    interactionMode,
    managerOpen,
    savingOverride,
    setEditMode,
    setInteractionMode,
    setManagerOpen,
    resolveOverride,
    saveOverride,
    deleteOverride,
    resetAllOverrides,
    importOverrides,
  } = useAdminText();

  const [editorModal, setEditorModal] = useState<EditorModalState | null>(null);
  const [managerTab, setManagerTab] = useState<'page' | 'overrides'>('page');
  const [managerSearch, setManagerSearch] = useState('');
  const [pageScanItems, setPageScanItems] = useState<EditableCandidate[]>([]);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  // Bulk find & replace state inside manager
  const [bulkFind, setBulkFind] = useState('');
  const [bulkReplace, setBulkReplace] = useState('');
  const [bulkNotice, setBulkNotice] = useState('');

  const isApplyingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const hoveredElRef = useRef<Element | null>(null);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  // Apply all active text overrides across the entire DOM (#root), excluding [data-admin-ui="true"]
  const applyOverridesToDom = useCallback(() => {
    const root = document.getElementById('root');
    if (!root) return;

    isApplyingRef.current = true;
    try {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node) {
        const textNode = node as Text;
        const parent = textNode.parentElement;
        if (parent && !IGNORED_TAGS.has(parent.tagName) && !isInsideAdminUi(parent)) {
          const raw = textNode.nodeValue || '';
          const trimmed = raw.trim();

          if (trimmed.length > 0 || textNodeOriginalMap.has(textNode)) {
            const lastWritten = textNodeLastWrittenMap.get(textNode);
            // Detect fresh node or ANY React dynamic content update (including when no override was active)
            if (
              !textNodeOriginalMap.has(textNode) ||
              (lastWritten !== undefined && raw !== lastWritten)
            ) {
              if (trimmed.length > 0) {
                textNodeOriginalMap.set(textNode, trimmed);
              } else {
                textNodeOriginalMap.delete(textNode);
                textNodeLastWrittenMap.delete(textNode);
              }
            }

            const orig = textNodeOriginalMap.get(textNode);
            if (orig) {
              const lead = raw.match(/^\s*/)?.[0] ?? '';
              const trail = raw.match(/\s*$/)?.[0] ?? '';
              const matched = resolveOverride(orig, activeScope);
              const desired = matched
                ? `${lead}${matched.customText}${trail}`
                : `${lead}${orig}${trail}`;

              if (textNode.nodeValue !== desired) {
                textNode.nodeValue = desired;
              }
              textNodeLastWrittenMap.set(textNode, desired);
            }
          }
        }
        node = walker.nextNode();
      }

      // Also apply overrides to input/textarea placeholders
      const inputs = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'input[placeholder], textarea[placeholder]'
      );
      inputs.forEach((inp) => {
        if (isInsideAdminUi(inp)) return;
        const raw = inp.placeholder || '';
        const trimmed = raw.trim();
        const lastWritten = placeholderLastWrittenMap.get(inp);
        if (
          !placeholderOriginalMap.has(inp) ||
          (lastWritten !== undefined && raw !== lastWritten)
        ) {
          if (trimmed.length > 0) {
            placeholderOriginalMap.set(inp, trimmed);
          } else {
            placeholderOriginalMap.delete(inp);
            placeholderLastWrittenMap.delete(inp);
          }
        }
        const orig = placeholderOriginalMap.get(inp);
        if (!orig) return;
        const matched = resolveOverride(orig, activeScope);
        const desired = matched ? matched.customText : orig;
        if (inp.placeholder !== desired) {
          inp.placeholder = desired;
        }
        placeholderLastWrittenMap.set(inp, desired);
      });
    } finally {
      isApplyingRef.current = false;
    }
  }, [resolveOverride, activeScope]);

  // Run immediately whenever overrides or activeScope change + observe all React DOM mutations
  useEffect(() => {
    applyOverridesToDom();

    const root = document.getElementById('root');
    if (!root) return;

    const scheduleApply = () => {
      if (isApplyingRef.current) return;
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        applyOverridesToDom();
      });
    };

    const observer = new MutationObserver((mutations) => {
      if (isApplyingRef.current) return;
      for (const m of mutations) {
        if (!isInsideAdminUi(m.target)) {
          scheduleApply();
          break;
        }
      }
    });

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [applyOverridesToDom]);

  // Scan ALL text items currently displayed on screen for the Page Text Inspector
  const scanCurrentPageTexts = useCallback(() => {
    const root = document.getElementById('root');
    if (!root) return;
    const seen = new Set<string>();
    const list: EditableCandidate[] = [];

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    while (node) {
      const tn = node as Text;
      const parent = tn.parentElement;
      if (parent && !IGNORED_TAGS.has(parent.tagName) && !isInsideAdminUi(parent)) {
        const orig = getOriginalForTextNode(tn);
        if (orig && !seen.has(`text::${orig}`)) {
          seen.add(`text::${orig}`);
          const matched = resolveOverride(orig, activeScope);
          list.push({
            originalText: orig,
            currentText: matched ? matched.customText : orig,
            kind: 'text',
            tagName: parent.tagName.toLowerCase(),
          });
        }
      }
      node = walker.nextNode();
    }

    const inputs = root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input[placeholder], textarea[placeholder]'
    );
    inputs.forEach((inp) => {
      if (isInsideAdminUi(inp)) return;
      const orig = getOriginalForPlaceholder(inp);
      if (orig && !seen.has(`placeholder::${orig}`)) {
        seen.add(`placeholder::${orig}`);
        const matched = resolveOverride(orig, activeScope);
        list.push({
          originalText: orig,
          currentText: matched ? matched.customText : orig,
          kind: 'placeholder',
          tagName: `${inp.tagName.toLowerCase()} placeholder`,
        });
      }
    });

    setPageScanItems(list);
  }, [resolveOverride, activeScope]);

  useEffect(() => {
    if (managerOpen && managerTab === 'page') {
      scanCurrentPageTexts();
    }
  }, [managerOpen, managerTab, scanCurrentPageTexts, overrides, activeScope]);

  const openEditorForCandidate = useCallback(
    (candidates: EditableCandidate[], initialIdx = 0) => {
      const target = candidates[initialIdx] || candidates[0];
      if (!target) return;
      const existingScoped =
        overrides[makeOverrideKey(activeScope, target.originalText)];
      const existingGlobal = overrides[makeOverrideKey('global', target.originalText)];
      const existing = existingScoped || existingGlobal;

      setEditorModal({
        candidates,
        selectedIdx: initialIdx,
        draftText: existing ? existing.customText : target.originalText,
        scope: existing ? existing.scope : 'global',
      });
    },
    [overrides, activeScope]
  );

  // Manage body highlight class & hover/click listeners when Admin Edit Mode is ON
  useEffect(() => {
    const clearHover = () => {
      if (hoveredElRef.current) {
        hoveredElRef.current.removeAttribute('data-admin-editable-hover');
        hoveredElRef.current = null;
      }
    };

    if (!isAdmin || !editMode) {
      document.body.classList.remove('admin-edit-mode-active');
      clearHover();
      return;
    }

    if (interactionMode === 'edit') {
      document.body.classList.add('admin-edit-mode-active');
    } else {
      document.body.classList.remove('admin-edit-mode-active');
      clearHover();
    }

    const handlePointerMove = (e: MouseEvent) => {
      if (interactionMode !== 'edit' && !e.shiftKey) {
        clearHover();
        return;
      }
      if (editorModal || managerOpen) {
        clearHover();
        return;
      }
      const el = findEditableTargetElement(e.target);
      if (el !== hoveredElRef.current) {
        clearHover();
        if (el) {
          el.setAttribute('data-admin-editable-hover', 'true');
          hoveredElRef.current = el;
        }
      }
    };

    const handleCaptureClick = (e: MouseEvent) => {
      if (editorModal || managerOpen) return;
      if (isInsideAdminUi(e.target as Node | null)) return;

      const shouldIntercept =
        (interactionMode === 'edit' && !e.ctrlKey && !e.metaKey) || e.shiftKey;
      if (!shouldIntercept) return;

      const targetEl = findEditableTargetElement(e.target);
      if (!targetEl) return;

      const candidates: EditableCandidate[] = [];
      const seenOrig = new Set<string>();

      // 1. Input/Textarea placeholder
      if (
        (targetEl instanceof HTMLInputElement || targetEl instanceof HTMLTextAreaElement) &&
        targetEl.placeholder.trim().length > 0
      ) {
        const orig = getOriginalForPlaceholder(targetEl);
        if (orig) {
          const matched = resolveOverride(orig, activeScope);
          candidates.push({
            originalText: orig,
            currentText: matched ? matched.customText : orig,
            kind: 'placeholder',
            tagName: `${targetEl.tagName.toLowerCase()} placeholder`,
          });
          seenOrig.add(orig);
        }
      } else {
        // 2. Exact clicked text node first (via caret point), then sibling/descendant text nodes
        const caretNode = getCaretTextNodeAtPoint(e.clientX, e.clientY);
        const collected: Text[] = [];
        if (caretNode && targetEl.contains(caretNode)) {
          collected.push(caretNode);
        }
        getDirectTextNodes(targetEl).forEach((tn) => {
          if (!collected.includes(tn)) collected.push(tn);
        });
        if (collected.length === 0) {
          getAllTextNodesWithin(targetEl, 6).forEach((tn) => {
            if (!collected.includes(tn)) collected.push(tn);
          });
        }

        collected.forEach((tn) => {
          const orig = getOriginalForTextNode(tn);
          if (orig && !seenOrig.has(orig)) {
            seenOrig.add(orig);
            const matched = resolveOverride(orig, activeScope);
            candidates.push({
              originalText: orig,
              currentText: matched ? matched.customText : orig,
              kind: 'text',
              tagName: (tn.parentElement?.tagName || targetEl.tagName).toLowerCase(),
            });
          }
        });
      }

      if (candidates.length === 0) return;

      e.preventDefault();
      e.stopPropagation();
      clearHover();
      openEditorForCandidate(candidates, 0);
    };

    window.addEventListener('mousemove', handlePointerMove, true);
    window.addEventListener('click', handleCaptureClick, true);

    return () => {
      document.body.classList.remove('admin-edit-mode-active');
      clearHover();
      window.removeEventListener('mousemove', handlePointerMove, true);
      window.removeEventListener('click', handleCaptureClick, true);
    };
  }, [
    isAdmin,
    editMode,
    interactionMode,
    editorModal,
    managerOpen,
    resolveOverride,
    activeScope,
    openEditorForCandidate,
  ]);

  // Escape closes modals
  useEffect(() => {
    if (!editorModal && !managerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editorModal) setEditorModal(null);
        else if (managerOpen) setManagerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editorModal, managerOpen, setManagerOpen]);

  const activeCandidate = editorModal?.candidates[editorModal.selectedIdx] ?? null;
  const activeExistingRecord: TextOverrideRecord | null = useMemo(() => {
    if (!activeCandidate || !editorModal) return null;
    const key = makeOverrideKey(editorModal.scope, activeCandidate.originalText);
    return overrides[key] || null;
  }, [activeCandidate, editorModal, overrides]);

  const handleSaveEditorModal = async () => {
    if (!editorModal || !activeCandidate) return;
    const ok = await saveOverride({
      originalText: activeCandidate.originalText,
      customText: editorModal.draftText,
      scope: editorModal.scope,
    });
    if (ok) {
      setEditorModal(null);
    }
  };

  const handleRevertEditorModal = async () => {
    if (!editorModal || !activeCandidate) return;
    const scopedKey = makeOverrideKey(editorModal.scope, activeCandidate.originalText);
    const globalKey = makeOverrideKey('global', activeCandidate.originalText);
    if (overrides[scopedKey]) {
      await deleteOverride(scopedKey);
    } else if (overrides[globalKey]) {
      await deleteOverride(globalKey);
    }
    setEditorModal(null);
  };

  const handleBulkReplaceOnPage = async () => {
    const findStr = bulkFind.trim();
    if (!findStr) return;
    const matches = pageScanItems.filter((item) => item.currentText.includes(findStr));
    if (matches.length === 0) {
      setBulkNotice(`Không tìm thấy chuỗi "${findStr}" trên màn hình hiện tại.`);
      return;
    }
    const payload = matches.map((m) => ({
      originalText: m.originalText,
      customText: m.currentText.split(findStr).join(bulkReplace),
      scope: 'global',
    }));
    const count = await importOverrides(payload);
    setBulkNotice(`Đã thay thế hàng loạt ${count} mục văn bản.`);
    setBulkFind('');
    setBulkReplace('');
  };

  const handleExportJson = () => {
    const data = overrideList.map(({ originalText, customText, scope }) => ({
      originalText,
      customText,
      scope,
    }));
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fluentis-text-overrides-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        await importOverrides(parsed);
      }
    } catch {
      setBulkNotice('Tệp JSON không hợp lệ.');
    } finally {
      e.target.value = '';
    }
  };

  const filteredPageItems = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    if (!q) return pageScanItems;
    return pageScanItems.filter(
      (it) =>
        it.originalText.toLowerCase().includes(q) ||
        it.currentText.toLowerCase().includes(q) ||
        it.tagName.toLowerCase().includes(q)
    );
  }, [pageScanItems, managerSearch]);

  const filteredOverrides = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    if (!q) return overrideList;
    return overrideList.filter(
      (ov) =>
        ov.originalText.toLowerCase().includes(q) ||
        ov.customText.toLowerCase().includes(q) ||
        ov.scope.toLowerCase().includes(q)
    );
  }, [overrideList, managerSearch]);

  if (!isAdmin) {
    return null;
  }

  return (
    <>
      {/* Compact Floating Admin Dock when Edit Mode is Active */}
      {editMode && (
        <div
          data-admin-ui="true"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-[96vw] bg-[#1B1726] dark:bg-[#F8F3F6] text-white dark:text-[#1B1726] border border-rose-500/50 rounded-2xl shadow-xl px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300 dark:text-rose-600 px-1.5 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Admin Sửa Text</span>
          </span>

          <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-white/10 dark:bg-[#1B1726]/10">
            <button
              type="button"
              onClick={() => setInteractionMode('edit')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 ${
                interactionMode === 'edit'
                  ? 'bg-rose-600 text-white'
                  : 'text-white/80 dark:text-[#4A3A44] hover:text-white dark:hover:text-[#1B1726]'
              }`}
            >
              <MousePointerClick className="w-3.5 h-3.5" />
              <span>Chọn chữ để sửa</span>
            </button>
            <button
              type="button"
              onClick={() => setInteractionMode('navigate')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium transition-colors whitespace-nowrap shrink-0 ${
                interactionMode === 'navigate'
                  ? 'bg-rose-600 text-white'
                  : 'text-white/80 dark:text-[#4A3A44] hover:text-white dark:hover:text-[#1B1726]'
              }`}
              title="Chuyển trang bình thường; giữ Shift + Click để sửa nhanh bất kỳ chữ nào"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Điều hướng (Shift+Click sửa)</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setManagerTab('page');
              setManagerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 dark:bg-[#1B1726]/10 hover:bg-white/20 dark:hover:bg-[#1B1726]/20 font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>Quản lý ({overrideList.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setEditMode(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-white/75 dark:text-[#6D5B67] hover:text-white dark:hover:text-[#1B1726] transition-colors whitespace-nowrap shrink-0"
            title="Thoát chế độ sửa (Alt+E)"
          >
            <X className="w-3.5 h-3.5" />
            <span>Thoát</span>
          </button>
        </div>
      )}

      {/* Inline Text Editor Modal */}
      {editorModal && activeCandidate && (
        <div
          data-admin-ui="true"
          className="fixed inset-0 z-[70] bg-[#13101A]/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditorModal(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740] rounded-2xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#F0E1E7] dark:border-[#2E2740] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <FileEdit className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6] truncate">
                  Chỉnh sửa văn bản ({activeCandidate.tagName})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditorModal(null)}
                className="p-1.5 rounded-lg text-[#7A6873] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]"
                aria-label="Đóng trình sửa text"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Multiple text fragments selector if element contains multiple text nodes */}
              {editorModal.candidates.length > 1 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                    Chọn đoạn chữ muốn sửa trong thành phần này:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {editorModal.candidates.map((cand, idx) => (
                      <button
                        key={`${cand.originalText}-${idx}`}
                        type="button"
                        onClick={() => openEditorForCandidate(editorModal.candidates, idx)}
                        className={`px-2.5 py-1 text-xs rounded-lg border text-left max-w-[220px] truncate transition-colors ${
                          idx === editorModal.selectedIdx
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-medium'
                            : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:border-rose-300'
                        }`}
                      >
                        {cand.currentText}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Original source text */}
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Văn bản gốc (mặc định của ứng dụng)
                </span>
                <div className="px-3.5 py-2.5 rounded-xl bg-[#FDF8FA] dark:bg-[#14101D] border border-[#F0E1E7] dark:border-[#2E2740] text-xs text-[#6E5866] dark:text-[#B5A4B5] max-h-24 overflow-y-auto whitespace-pre-wrap">
                  {activeCandidate.originalText}
                </div>
              </div>

              {/* Custom editable text */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="admin-text-editor-textarea"
                    className="text-xs font-semibold text-[#2B2129] dark:text-[#F8F3F6]"
                  >
                    Văn bản hiển thị mới
                  </label>
                  <span className="text-[11px] font-mono text-[#7A6873] dark:text-[#A99CB4] tabular-nums">
                    {editorModal.draftText.length}/4000
                  </span>
                </div>
                <textarea
                  id="admin-text-editor-textarea"
                  autoFocus
                  rows={4}
                  maxLength={4000}
                  value={editorModal.draftText}
                  onChange={(e) =>
                    setEditorModal((prev) =>
                      prev ? { ...prev, draftText: e.target.value } : null
                    )
                  }
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      void handleSaveEditorModal();
                    }
                  }}
                  placeholder="Nhập văn bản mới (để trống nếu muốn ẩn đoạn chữ này)..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#14101D] text-[#2B2129] dark:text-[#F8F3F6] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
                <p className="text-[11px] text-[#7A6873] dark:text-[#A99CB4]">
                  Mẹo: Bấm <kbd className="font-mono">Ctrl + Enter</kbd> để lưu nhanh và đồng bộ lên Firestore.
                </p>
              </div>

              {/* Scope selector */}
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#6E5866] dark:text-[#B5A4B5]">
                  Phạm vi áp dụng
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setEditorModal((prev) => (prev ? { ...prev, scope: 'global' } : null))
                    }
                    className={`px-3 py-2 text-xs rounded-xl border text-left transition-colors ${
                      editorModal.scope === 'global'
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold'
                        : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5]'
                    }`}
                  >
                    Toàn ứng dụng (mọi nơi có chữ này)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditorModal((prev) =>
                        prev ? { ...prev, scope: sanitizeScope(activeScope) } : null
                      )
                    }
                    className={`px-3 py-2 text-xs rounded-xl border text-left transition-colors ${
                      editorModal.scope !== 'global'
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold'
                        : 'border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5]'
                    }`}
                  >
                    Chỉ trong mục hiện tại ({activeScope})
                  </button>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#FDF8FA] dark:bg-[#14101D] border-t border-[#F0E1E7] dark:border-[#2E2740] flex flex-wrap items-center justify-between gap-2">
              <div>
                {(activeExistingRecord ||
                  overrides[makeOverrideKey('global', activeCandidate.originalText)]) && (
                  <button
                    type="button"
                    disabled={savingOverride}
                    onClick={() => void handleRevertEditorModal()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục gốc</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditorModal(null)}
                  className="px-3.5 py-2 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] whitespace-nowrap shrink-0"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={savingOverride}
                  onClick={() => void handleSaveEditorModal()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingOverride ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Full Admin Text Manager & Live Page Text Inspector Drawer */}
      {managerOpen && (
        <div
          data-admin-ui="true"
          className="fixed inset-0 z-[65] bg-[#13101A]/60 backdrop-blur-xs flex justify-end"
          onClick={() => setManagerOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-[#1B1726] h-full flex flex-col border-l border-[#F0E1E7] dark:border-[#2E2740] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#F0E1E7] dark:border-[#2E2740] flex items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  <h2 className="text-base font-display font-semibold text-[#2B2129] dark:text-[#F8F3F6]">
                    Quản trị viên — Trình quản lý toàn bộ Text
                  </h2>
                </div>
                <p className="text-xs text-[#6E5866] dark:text-[#B5A4B5]">
                  Sửa bất kỳ chữ nào đang hiển thị (kể cả menu, dropdown, nút bấm, bài học & bài tập) — tự động lưu lên Firestore.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManagerOpen(false)}
                className="p-2 rounded-xl text-[#7A6873] hover:text-[#2B2129] dark:hover:text-[#F8F3F6] hover:bg-[#FAF2F5] dark:hover:bg-[#241E33]"
                aria-label="Đóng trình quản lý"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sub-tabs + Search */}
            <div className="px-5 py-3 border-b border-[#F0E1E7] dark:border-[#2E2740] space-y-3 bg-[#FDF8FA]/70 dark:bg-[#14101D]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#1B1726] border border-[#F0E1E7] dark:border-[#2E2740]">
                  <button
                    type="button"
                    onClick={() => setManagerTab('page')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      managerTab === 'page'
                        ? 'bg-rose-600 text-white'
                        : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                    }`}
                  >
                    Text trên trang này ({pageScanItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setManagerTab('overrides')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                      managerTab === 'overrides'
                        ? 'bg-rose-600 text-white'
                        : 'text-[#6E5866] dark:text-[#B5A4B5] hover:text-[#2B2129] dark:hover:text-[#F8F3F6]'
                    }`}
                  >
                    Đã chỉnh sửa ({overrideList.length})
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    disabled={overrideList.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 disabled:opacity-40 whitespace-nowrap shrink-0"
                    title="Xuất bản sao lưu JSON"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Xuất</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importFileRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 whitespace-nowrap shrink-0"
                    title="Nhập tệp JSON bản sao lưu"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Nhập</span>
                  </button>
                  <input
                    ref={importFileRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => void handleImportFile(e)}
                  />
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#9E8895] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={managerSearch}
                  onChange={(e) => setManagerSearch(e.target.value)}
                  placeholder="Tìm nhanh bất kỳ đoạn chữ nào..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6] placeholder:text-[#9E8895] focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                />
              </div>

              {/* Bulk Find & Replace on Current Page */}
              {managerTab === 'page' && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={bulkFind}
                    onChange={(e) => setBulkFind(e.target.value)}
                    placeholder="Tìm chuỗi trên trang..."
                    className="flex-1 min-w-[140px] px-3 py-1.5 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6]"
                  />
                  <input
                    type="text"
                    value={bulkReplace}
                    onChange={(e) => setBulkReplace(e.target.value)}
                    placeholder="Thay bằng..."
                    className="flex-1 min-w-[140px] px-3 py-1.5 text-xs rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] bg-white dark:bg-[#1B1726] text-[#2B2129] dark:text-[#F8F3F6]"
                  />
                  <button
                    type="button"
                    disabled={!bulkFind.trim() || savingOverride}
                    onClick={() => void handleBulkReplaceOnPage()}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    Thay hàng loạt
                  </button>
                </div>
              )}

              {bulkNotice && (
                <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{bulkNotice}</p>
              )}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#F5E9EE] dark:divide-[#262036]">
              {managerTab === 'page' ? (
                filteredPageItems.length === 0 ? (
                  <div className="p-8 text-center text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                    Không tìm thấy đoạn text nào khớp từ khóa.
                  </div>
                ) : (
                  filteredPageItems.map((item) => {
                    const isEdited = item.currentText !== item.originalText;
                    return (
                      <div
                        key={`${item.kind}::${item.originalText}`}
                        className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-[#FDF8FA] dark:hover:bg-[#231E31]/60 transition-colors"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2 text-[11px] font-mono text-[#7A6873] dark:text-[#A99CB4]">
                            <span>{item.tagName}</span>
                            {isEdited && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                  Đã chỉnh sửa
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-sm text-[#2B2129] dark:text-[#F8F3F6] break-words">
                            {item.currentText || <span className="italic opacity-60">(Đã ẩn)</span>}
                          </p>
                          {isEdited && (
                            <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] line-through break-words">
                              Gốc: {item.originalText}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditorForCandidate([item], 0)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#4A3A44] dark:text-[#E5D7E5] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300 whitespace-nowrap shrink-0"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          <span>Sửa</span>
                        </button>
                      </div>
                    );
                  })
                )
              ) : filteredOverrides.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#6E5866] dark:text-[#B5A4B5]">
                  {overrideList.length === 0
                    ? 'Chưa có mục văn bản nào được chỉnh sửa. Bật "Sửa Text" rồi click bất kỳ chữ nào trên màn hình để bắt đầu.'
                    : 'Không tìm thấy bản chỉnh sửa nào khớp từ khóa.'}
                </div>
              ) : (
                filteredOverrides.map((ov) => (
                  <div
                    key={ov.overrideKey}
                    className="px-5 py-3.5 flex items-start justify-between gap-3 hover:bg-[#FDF8FA] dark:hover:bg-[#231E31]/60 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 text-[11px] font-mono text-[#7A6873] dark:text-[#A99CB4]">
                        <span>Phạm vi: {ov.scope === 'global' ? 'Toàn ứng dụng' : ov.scope}</span>
                      </div>
                      <p className="text-sm font-medium text-[#2B2129] dark:text-[#F8F3F6] break-words">
                        {ov.customText || <span className="italic opacity-60">(Đã ẩn)</span>}
                      </p>
                      <p className="text-xs text-[#7A6873] dark:text-[#A99CB4] line-through break-words">
                        Gốc: {ov.originalText}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          openEditorForCandidate(
                            [
                              {
                                originalText: ov.originalText,
                                currentText: ov.customText,
                                kind: 'text',
                                tagName: ov.scope,
                              },
                            ],
                            0
                          )
                        }
                        className="p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] hover:text-rose-600 hover:border-rose-400"
                        title="Chỉnh sửa lại"
                        aria-label="Chỉnh sửa lại"
                      >
                        <FileEdit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={savingOverride}
                        onClick={() => void deleteOverride(ov.overrideKey)}
                        className="p-1.5 rounded-lg border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] hover:text-red-600 hover:border-red-400"
                        title="Khôi phục về bản gốc"
                        aria-label="Khôi phục về bản gốc"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer with Reset All Confirmation */}
            {overrideList.length > 0 && (
              <div className="px-5 py-3.5 border-t border-[#F0E1E7] dark:border-[#2E2740] bg-[#FDF8FA] dark:bg-[#14101D] flex flex-wrap items-center justify-between gap-2">
                {confirmResetAll ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-red-600 dark:text-red-400">
                      Xóa toàn bộ {overrideList.length} bản sửa về mặc định?
                    </span>
                    <button
                      type="button"
                      disabled={savingOverride}
                      onClick={() => {
                        setConfirmResetAll(false);
                        void resetAllOverrides();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-red-600 text-white font-semibold hover:bg-red-700"
                    >
                      Xác nhận khôi phục
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(false)}
                      className="px-2.5 py-1.5 rounded-xl border border-[#F0E1E7] dark:border-[#2E2740] text-[#6E5866] dark:text-[#B5A4B5]"
                    >
                      Hủy
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục toàn bộ văn bản gốc ({overrideList.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setManagerOpen(false)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-xl bg-[#2B2129] dark:bg-[#F8F3F6] text-white dark:text-[#1B1726]"
                >
                  Đóng
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
