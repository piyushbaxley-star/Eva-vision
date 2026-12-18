import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import DOMPurify from 'dompurify';
import { collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Save,
  Sparkles,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  createSafeId,
  STARTER_SVG_TEMPLATES,
  VALIDATION_RULES,
} from '../data/catalog';

export interface SavedLabelDesign {
  id: string;
  uid: string;
  title: string;
  roastName: string;
  svgContent: string;
  layerCount: number;
}

interface ParsedLayer {
  index: number;
  id: string;
  name: string;
  visible: boolean;
  fillColor: string;
  strokeColor: string;
  texts: { index: number; content: string }[];
}

interface LayerStudioSectionProps {
  user: User | null;
  onRequireSignIn: () => Promise<User | null>;
  externalSvgRequest?: { title: string; roastName: string; svgContent: string } | null;
  onDesignSaved: (design: SavedLabelDesign) => void;
}

function sanitizeSvgMarkup(rawSvg: string): string {
  return DOMPurify.sanitize(rawSvg, {
    USE_PROFILES: { svg: true },
    ADD_ATTR: ['data-layer-name', 'text-anchor', 'letter-spacing', 'stroke-dasharray'],
  });
}

function parseSvgLayers(svgString: string): { sanitized: string; layers: ParsedLayer[] } {
  const sanitized = sanitizeSvgMarkup(svgString);
  const parser = new DOMParser();
  const docXml = parser.parseFromString(sanitized, 'image/svg+xml');
  const svgEl = docXml.querySelector('svg');
  if (!svgEl) {
    return { sanitized, layers: [] };
  }

  const groupNodes = Array.from(svgEl.children).filter(
    (el) => el.tagName.toLowerCase() === 'g',
  );

  const layers: ParsedLayer[] = groupNodes.map((g, idx) => {
    const id = g.getAttribute('id') || `layer-${idx + 1}`;
    const name =
      g.getAttribute('data-layer-name') ||
      g.getAttribute('id')?.replace(/[-_]/g, ' ') ||
      `Layer ${idx + 1}`;
    const displayAttr = g.getAttribute('display');
    const styleAttr = g.getAttribute('style') || '';
    const visible = displayAttr !== 'none' && !styleAttr.includes('display: none');

    const shapeWithFill = g.querySelector('[fill]:not([fill="none"])');
    const shapeWithStroke = g.querySelector('[stroke]:not([stroke="none"])');
    const fillColor = shapeWithFill?.getAttribute('fill') || '#121212';
    const strokeColor = shapeWithStroke?.getAttribute('stroke') || '#121212';

    const textEls = Array.from(g.querySelectorAll('text'));
    const texts = textEls.map((t, tIdx) => ({
      index: tIdx,
      content: t.textContent || '',
    }));

    return {
      index: idx,
      id,
      name,
      visible,
      fillColor: /^#[0-9a-fA-F]{6}$/.test(fillColor) ? fillColor : '#121212',
      strokeColor: /^#[0-9a-fA-F]{6}$/.test(strokeColor) ? strokeColor : '#121212',
      texts,
    };
  });

  return { sanitized: svgEl.outerHTML, layers };
}

function mutateSvgDocument(
  svgString: string,
  mutator: (svgEl: SVGSVGElement, groups: Element[]) => void,
): string {
  const sanitized = sanitizeSvgMarkup(svgString);
  const parser = new DOMParser();
  const docXml = parser.parseFromString(sanitized, 'image/svg+xml');
  const svgEl = docXml.querySelector('svg');
  if (!svgEl) return sanitized;

  const groups = Array.from(svgEl.children).filter((el) => el.tagName.toLowerCase() === 'g');
  mutator(svgEl, groups);
  return sanitizeSvgMarkup(svgEl.outerHTML);
}

export function LayerStudioSection({
  user,
  onRequireSignIn,
  externalSvgRequest,
  onDesignSaved,
}: LayerStudioSectionProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState(STARTER_SVG_TEMPLATES[0].id);
  const [designTitle, setDesignTitle] = useState(STARTER_SVG_TEMPLATES[0].name);
  const [roastName, setRoastName] = useState(STARTER_SVG_TEMPLATES[0].roastName);
  const [svgMarkup, setSvgMarkup] = useState(() =>
    sanitizeSvgMarkup(STARTER_SVG_TEMPLATES[0].svg),
  );
  const [aiPrompt, setAiPrompt] = useState('');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (externalSvgRequest) {
      setDesignTitle(externalSvgRequest.title);
      setRoastName(externalSvgRequest.roastName);
      setSvgMarkup(sanitizeSvgMarkup(externalSvgRequest.svgContent));
      setStatusMessage('Loaded saved label design into the editor.');
      setErrorMsg(null);
    }
  }, [externalSvgRequest]);

  const parsed = useMemo(() => parseSvgLayers(svgMarkup), [svgMarkup]);

  const handleSelectTemplate = (templateId: string) => {
    const found = STARTER_SVG_TEMPLATES.find((t) => t.id === templateId);
    if (!found) return;
    setSelectedTemplateId(found.id);
    setDesignTitle(found.name);
    setRoastName(found.roastName);
    setSvgMarkup(sanitizeSvgMarkup(found.svg));
    setErrorMsg(null);
    setStatusMessage(null);
  };

  const handleToggleLayer = (layerIdx: number) => {
    setSvgMarkup((prev) =>
      mutateSvgDocument(prev, (_svg, groups) => {
        const target = groups[layerIdx];
        if (!target) return;
        const currentlyHidden = target.getAttribute('display') === 'none';
        if (currentlyHidden) {
          target.removeAttribute('display');
        } else {
          target.setAttribute('display', 'none');
        }
      }),
    );
  };

  const handleMoveLayer = (layerIdx: number, direction: -1 | 1) => {
    const targetIdx = layerIdx + direction;
    if (targetIdx < 0 || targetIdx >= parsed.layers.length) return;
    setSvgMarkup((prev) =>
      mutateSvgDocument(prev, (svgEl, groups) => {
        const current = groups[layerIdx];
        const neighbor = groups[targetIdx];
        if (!current || !neighbor) return;
        if (direction === -1) {
          svgEl.insertBefore(current, neighbor);
        } else {
          svgEl.insertBefore(neighbor, current);
        }
      }),
    );
  };

  const handleEditText = (layerIdx: number, textIdx: number, nextValue: string) => {
    setSvgMarkup((prev) =>
      mutateSvgDocument(prev, (_svg, groups) => {
        const group = groups[layerIdx];
        if (!group) return;
        const textNodes = Array.from(group.querySelectorAll('text'));
        const target = textNodes[textIdx];
        if (target) {
          target.textContent = nextValue;
        }
      }),
    );
  };

  const handleRestyleLayer = (layerIdx: number, kind: 'fill' | 'stroke', color: string) => {
    setSvgMarkup((prev) =>
      mutateSvgDocument(prev, (_svg, groups) => {
        const group = groups[layerIdx];
        if (!group) return;
        const targets = Array.from(
          group.querySelectorAll(
            kind === 'fill'
              ? '[fill]:not([fill="none"]), path:not([fill]), circle:not([fill]), rect:not([fill])'
              : '[stroke]:not([stroke="none"])',
          ),
        );
        targets.forEach((el) => {
          el.setAttribute(kind, color);
        });
      }),
    );
  };

  const handleGenerateLayers = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMessage(null);
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 4) {
      setErrorMsg('Please describe the layered coffee sleeve artwork you want to generate.');
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch('/api/layers/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmed, aspectRatio: '3:4' }),
      });
      const data = await response.json();
      if (!response.ok || !data.svg) {
        setErrorMsg(
          data.error || 'Could not generate layered SVG. Verify a paid Gemini API key in Settings > Secrets.',
        );
        return;
      }

      const cleaned = sanitizeSvgMarkup(data.svg);
      setSvgMarkup(cleaned);
      setDesignTitle(trimmed.slice(0, 50));
      setStatusMessage('Generated new layered SVG artwork via Nano Banana 3.');
    } catch {
      setErrorMsg('Network error while contacting the layered SVG generation service.');
    } finally {
      setGenerating(false);
    }
  };

  const handleExportSvg = () => {
    const clean = sanitizeSvgMarkup(svgMarkup);
    const blob = new Blob([clean], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const safeFile = designTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'kova-sleeve';
    link.download = `${safeFile}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleSaveDesign = async () => {
    setErrorMsg(null);
    setStatusMessage(null);
    const cleanTitle = designTitle.trim().slice(0, VALIDATION_RULES.limits.labelTitleMax);
    const cleanRoast = roastName.trim().slice(0, VALIDATION_RULES.limits.roastNameMax);
    const cleanSvg = sanitizeSvgMarkup(svgMarkup).slice(0, VALIDATION_RULES.limits.svgContentMax);

    if (cleanTitle.length < 2 || cleanRoast.length < 2) {
      setErrorMsg('Please enter both a sleeve title and roast label name before saving.');
      return;
    }

    setSaving(true);
    try {
      let activeUser = user;
      if (!activeUser) {
        activeUser = await onRequireSignIn();
        if (!activeUser) {
          setErrorMsg('Sign in with Google to save custom sleeve designs to your account.');
          setSaving(false);
          return;
        }
      }

      const designId = createSafeId('lbl');
      const designRef = doc(collection(db, 'label_designs'), designId);
      const layerCount = Math.max(1, parsed.layers.length);

      try {
        await setDoc(designRef, {
          uid: activeUser.uid,
          title: cleanTitle,
          roastName: cleanRoast,
          svgContent: cleanSvg,
          layerCount,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (fsErr) {
        handleFirestoreError(fsErr, OperationType.CREATE, `label_designs/${designId}`);
      }

      onDesignSaved({
        id: designId,
        uid: activeUser.uid,
        title: cleanTitle,
        roastName: cleanRoast,
        svgContent: cleanSvg,
        layerCount,
      });
      setStatusMessage('Custom sleeve design saved to your Firestore account.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save label design.';
      setErrorMsg(msg.startsWith('{') ? 'Permission check blocked saving this label design.' : msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section id="studio" className="border-t border-[#e4e0d8] bg-[#f6f4ef]">
      <div className="max-w-[1200px] mx-auto px-6 py-20 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-[#6e6559]">
              03. Custom Bag Sleeve Studio
            </p>
            <h2 className="font-display text-3xl lg:text-4xl font-medium tracking-tight text-[#121212]">
              Customise editable layers for gift sleeves
            </h2>
            <p className="text-[15px] text-[#4a443c] leading-relaxed">
              Personalise a seasonal sleeve for gifting or household storage. Toggle and reorder{' '}
              <span className="font-mono-tabular text-xs">&lt;g&gt;</span> layers, edit typography live,
              restyle colours, export clean <span className="font-mono-tabular text-xs">.svg</span> artwork,
              or generate fresh layered motifs with Nano Banana 3.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {STARTER_SVG_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleSelectTemplate(tpl.id)}
                className={`px-3.5 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTemplateId === tpl.id
                    ? 'bg-[#121212] text-[#fbfbfb] border-[#121212]'
                    : 'bg-[#fbfbfb] text-[#4a443c] border-[#d6d0c4] hover:border-[#121212]'
                }`}
              >
                {tpl.name}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleGenerateLayers}
          className="bg-[#fbfbfb] border border-[#e4e0d8] p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
        >
          <input
            type="text"
            value={aiPrompt}
            onChange={(e) => setAiPrompt(e.target.value)}
            placeholder="Describe a layered coffee sleeve motif (e.g. Western Ghats mist ridges with gold coffee blossom)..."
            aria-label="Prompt for Nano Banana 3 layered SVG generation"
            className="flex-1 px-3.5 py-2.5 bg-[#fbfbfb] border border-[#d6d0c4] text-sm text-[#121212] placeholder:text-[#8c8376] focus:outline-none focus:border-[#121212]"
          />
          <button
            type="submit"
            disabled={generating}
            className="px-5 py-2.5 bg-[#121212] text-[#fbfbfb] text-xs font-medium hover:bg-[#2c2a26] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {generating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>{generating ? 'Generating Layers...' : 'Generate Layered SVG'}</span>
          </button>
        </form>

        {(errorMsg || statusMessage) && (
          <div
            role={errorMsg ? 'alert' : 'status'}
            className={`px-4 py-3 text-xs border ${
              errorMsg
                ? 'bg-[#fbf0ee] border-[#e8c6c1] text-[#8f2d24]'
                : 'bg-[#eef3ee] border-[#c8d8c9] text-[#2e4730]'
            }`}
          >
            {errorMsg || statusMessage}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Live Sanitized SVG Canvas */}
          <div className="lg:col-span-5 bg-[#fbfbfb] border border-[#e4e0d8] p-6 flex flex-col items-center space-y-5">
            <div className="w-full flex items-center justify-between text-xs text-[#6e6559] border-b border-[#ece8df] pb-3">
              <span>Live Sleeve Preview</span>
              <span className="font-mono-tabular">{parsed.layers.length} layers</span>
            </div>

            <div
              className="w-full max-w-[340px] aspect-[3/4] border border-[#e4e0d8] bg-[#f3f0ea] flex items-center justify-center overflow-hidden [&_svg]:w-full [&_svg]:h-full [&_svg]:block"
              dangerouslySetInnerHTML={{ __html: parsed.sanitized }}
            />

            <div className="w-full flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleExportSvg}
                className="flex-1 px-4 py-2.5 border border-[#121212] text-xs font-medium text-[#121212] hover:bg-[#121212] hover:text-[#fbfbfb] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .svg</span>
              </button>
              <button
                type="button"
                onClick={handleSaveDesign}
                disabled={saving}
                className="flex-1 px-4 py-2.5 bg-[#121212] text-[#fbfbfb] text-xs font-medium hover:bg-[#2c2a26] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>{saving ? 'Saving...' : 'Save Design'}</span>
              </button>
            </div>
          </div>

          {/* Layer Tree, Text Copy, & Colour Controls */}
          <div className="lg:col-span-7 bg-[#fbfbfb] border border-[#e4e0d8] p-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#ece8df]">
              <div>
                <label htmlFor="lbl-title" className="block text-xs font-medium text-[#3b3731] mb-1">
                  Sleeve Design Title
                </label>
                <input
                  id="lbl-title"
                  type="text"
                  maxLength={VALIDATION_RULES.limits.labelTitleMax}
                  value={designTitle}
                  onChange={(e) => setDesignTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                />
              </div>
              <div>
                <label htmlFor="lbl-roast" className="block text-xs font-medium text-[#3b3731] mb-1">
                  Roast Pairing
                </label>
                <input
                  id="lbl-roast"
                  type="text"
                  maxLength={VALIDATION_RULES.limits.roastNameMax}
                  value={roastName}
                  onChange={(e) => setRoastName(e.target.value)}
                  className="w-full px-3 py-2 border border-[#d6d0c4] text-sm bg-[#fbfbfb] focus:outline-none focus:border-[#121212]"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[#6e6559]">
                <span className="uppercase tracking-wider">SVG Layer Stack (&lt;g&gt;)</span>
                <span>Reorder, toggle, edit text &amp; restyle</span>
              </div>

              {parsed.layers.length === 0 ? (
                <p className="text-sm text-[#5c5346] py-6">
                  No separate &lt;g&gt; layers detected in this SVG document.
                </p>
              ) : (
                <div className="divide-y divide-[#ece8df] border border-[#ece8df]">
                  {parsed.layers.map((layer, idx) => (
                    <div key={`${layer.id}-${idx}`} className="p-4 space-y-3 bg-[#fbfbfb]">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleLayer(idx)}
                            aria-label={
                              layer.visible
                                ? `Hide layer ${layer.name}`
                                : `Show layer ${layer.name}`
                            }
                            className="p-1.5 border border-[#e4e0d8] text-[#4a443c] hover:text-[#121212] cursor-pointer"
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-[#9c9488]" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#121212] truncate capitalize">
                              {layer.name}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[#7c7366] truncate">
                              #{layer.id}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5c5346] cursor-pointer">
                            <span>Fill</span>
                            <input
                              type="color"
                              value={layer.fillColor}
                              onChange={(e) => handleRestyleLayer(idx, 'fill', e.target.value)}
                              aria-label={`Fill colour for ${layer.name}`}
                              className="w-6 h-6 border border-[#d6d0c4] bg-transparent cursor-pointer"
                            />
                          </label>

                          <label className="inline-flex items-center gap-1.5 text-[11px] text-[#5c5346] cursor-pointer">
                            <span>Stroke</span>
                            <input
                              type="color"
                              value={layer.strokeColor}
                              onChange={(e) => handleRestyleLayer(idx, 'stroke', e.target.value)}
                              aria-label={`Stroke colour for ${layer.name}`}
                              className="w-6 h-6 border border-[#d6d0c4] bg-transparent cursor-pointer"
                            />
                          </label>

                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveLayer(idx, -1)}
                            aria-label={`Move ${layer.name} down in paint order`}
                            className="p-1.5 border border-[#e4e0d8] text-[#4a443c] hover:text-[#121212] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === parsed.layers.length - 1}
                            onClick={() => handleMoveLayer(idx, 1)}
                            aria-label={`Move ${layer.name} up in paint order`}
                            className="p-1.5 border border-[#e4e0d8] text-[#4a443c] hover:text-[#121212] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {layer.texts.length > 0 && (
                        <div className="pl-9 space-y-2">
                          {layer.texts.map((textNode) => (
                            <div key={textNode.index}>
                              <label className="block text-[11px] text-[#6e6559] mb-1">
                                Text Copy {layer.texts.length > 1 ? `#${textNode.index + 1}` : ''}
                              </label>
                              <input
                                type="text"
                                value={textNode.content}
                                onChange={(e) =>
                                  handleEditText(idx, textNode.index, e.target.value)
                                }
                                className="w-full px-3 py-1.5 border border-[#d6d0c4] text-xs bg-[#fbfbfb] text-[#121212] focus:outline-none focus:border-[#121212]"
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
