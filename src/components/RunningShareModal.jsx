import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Share2, ImagePlus, Pencil, Loader2 } from 'lucide-react';
import { ModalBackdrop, ModalPanel } from './ui/Modal';
import { generateRunShareCanvas, SHARE_STYLES, autoRunTitle, formatDistancePt } from './share/runShareCanvas';
import { triggerHaptic } from '../utils/audio';
import { tr } from '../i18n/tr.js';

const FORMATS = [
  { id: 'story', label: tr('running:share.story916') },
  { id: 'post', label: tr('running:share.feed11') }
];

function Segmented({ options, value, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-1 p-1 rounded-full bg-surface border border-white/[0.08]" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`min-h-[44px] rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${on ? 'bg-primary text-app' : 'text-zinc-400 hover:text-white'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Partilhar corrida: um cartão bonito e um único botão. A folha de partilha do sistema já tem Instagram,
 * WhatsApp, Guardar imagem e Copiar; no computador (sem partilha de ficheiros) o botão descarrega a imagem.
 */
export default function RunningShareModal({ runData, isOpen, onClose }) {
  const runDate = runData?.timestamp ? new Date(runData.timestamp) : runData?.date ? new Date(runData.date) : new Date();
  const [style, setStyle] = useState('card');
  const [aspectRatio, setAspectRatio] = useState('story');
  const [photoUrl, setPhotoUrl] = useState(null);
  const [title, setTitle] = useState(() => autoRunTitle(runDate));
  const [previewUrl, setPreviewUrl] = useState(null);
  const [rendering, setRendering] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState('');
  const blobRef = useRef(null);
  const fileInputRef = useRef(null);
  const renderIdRef = useRef(0);

  // Gera o cartão sempre que algo muda; a pré-visualização é a própria imagem final
  useEffect(() => {
    if (!isOpen || !runData) return undefined;
    const id = ++renderIdRef.current;
    let objectUrl = null;
    setRendering(true);
    generateRunShareCanvas({
      style,
      aspectRatio,
      photoUrl,
      title: title.trim() || autoRunTitle(runDate),
      date: runDate,
      coordinates: runData.coordinates,
      distanceKm: runData.distanceKm,
      durationSeconds: runData.durationSeconds,
      avgPaceSeconds: runData.avgPaceSeconds
    })
      .then((canvas) => new Promise((resolve) => canvas.toBlob(resolve, 'image/png')))
      .then((blob) => {
        if (id !== renderIdRef.current || !blob) return;
        blobRef.current = blob;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
        setRendering(false);
      })
      .catch(() => {
        if (id === renderIdRef.current) setRendering(false);
      });
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // runDate deriva de runData
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, runData, style, aspectRatio, photoUrl, title]);

  // Liberta a foto escolhida ao fechar
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  if (!isOpen || !runData) return null;

  const pickPhoto = () => fileInputRef.current?.click();

  const handleStyle = (id) => {
    triggerHaptic(8);
    setStyle(id);
    if (id === 'photo' && !photoUrl) pickPhoto();
  };

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
    setStyle('photo');
    triggerHaptic(12);
  };

  const fileName = `ab-fitness-corrida-${formatDistancePt(runData.distanceKm).replace(',', '-')}km.png`;

  // Sem await antes do share: a folha de partilha precisa do toque do utilizador (o blob já está pronto)
  const handleShare = () => {
    const blob = blobRef.current;
    if (!blob || sharing) return;
    triggerHaptic(15);
    const file = new File([blob], fileName, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      setSharing(true);
      navigator
        .share({ files: [file] })
        .catch(() => {})
        .finally(() => setSharing(false));
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice(tr('running:share.imagemGuardada'));
    setTimeout(() => setNotice(''), 3500);
  };

  const isStory = aspectRatio === 'story';
  const transparentPreview = style === 'route';

  return createPortal(
    <ModalBackdrop className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center sm:p-4 bg-black/85 backdrop-blur-xl">
      <ModalPanel
        onClose={onClose}
        ariaLabel={tr('running:share.partilharCorrida')}
        className="w-full sm:max-w-md bg-app border border-white/[0.08] rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[calc(100dvh-env(safe-area-inset-top,0px)-16px)] overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between pl-5 pr-2 pt-3 pb-2">
          <h2 className="font-heading text-[17px] font-bold text-white">{tr('running:share.partilharCorrida')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={tr('running:share.fechar')}
            className="w-11 h-11 rounded-full flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-3 space-y-3">
          {/* Pré-visualização: a própria imagem que vai ser partilhada */}
          <div
            className="relative mx-auto rounded-2xl overflow-hidden border border-white/[0.08]"
            style={{
              width: isStory ? 216 : 288,
              aspectRatio: isStory ? '9 / 16' : '1 / 1',
              // O estilo Percurso é transparente: mostra-o por cima da foto escolhida ou de um fundo de exemplo
              background: transparentPreview
                ? photoUrl
                  ? `center / cover no-repeat url(${photoUrl})`
                  : 'linear-gradient(160deg, var(--color-surface-3) 0%, var(--color-surface-2) 50%, var(--color-surface) 100%)'
                : 'var(--color-app)'
            }}
          >
            {previewUrl && <img src={previewUrl} alt={tr('running:share.preVisualizacaoDoCartao')} className="absolute inset-0 w-full h-full object-cover" />}
            {rendering && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                <Loader2 className="w-5 h-5 text-white animate-spin" aria-hidden="true" />
              </div>
            )}
            {style === 'photo' && !photoUrl && (
              <button
                type="button"
                onClick={pickPhoto}
                className="absolute inset-x-6 bottom-6 min-h-[44px] rounded-full bg-primary text-app text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" /> {tr('running:share.escolherFoto')}
              </button>
            )}
          </div>
          {transparentPreview && (
            <p className="text-center text-[12px] text-zinc-400">{tr('running:share.fundoTransparenteColaO')}</p>
          )}

          <label className="flex items-center gap-2 min-h-[48px] px-4 rounded-2xl bg-surface border border-white/[0.08] focus-within:border-white/25">
            <Pencil className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={title}
              maxLength={40}
              onChange={(e) => setTitle(e.target.value)}
              aria-label={tr('running:share.tituloDaCorrida')}
              className="flex-1 min-w-0 bg-transparent text-base text-white font-semibold outline-none placeholder:text-zinc-500"
              placeholder={autoRunTitle(runDate)}
            />
          </label>

          <Segmented label={tr('running:share.estiloDoCartao')} options={SHARE_STYLES} value={style} onChange={handleStyle} />
          <Segmented label={tr('running:share.formato')} options={FORMATS} value={aspectRatio} onChange={(id) => { triggerHaptic(8); setAspectRatio(id); }} />

          {style === 'photo' && photoUrl && (
            <button type="button" onClick={pickPhoto} className="w-full min-h-[44px] text-[13px] font-semibold text-zinc-400 hover:text-white cursor-pointer">
              {tr('running:share.trocarFoto')}
            </button>
          )}
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
        </div>

        <div className="shrink-0 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/[0.06] bg-app">
          {notice && <p role="status" className="mb-2 text-center text-[12px] text-zinc-300">{notice}</p>}
          <button
            type="button"
            onClick={handleShare}
            disabled={rendering || !blobRef.current || sharing}
            className="w-full min-h-[52px] rounded-full bg-primary text-app font-bold text-[15px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Share2 className="w-[18px] h-[18px]" aria-hidden="true" />
            {tr('running:share.partilhar')}
          </button>
        </div>
      </ModalPanel>
    </ModalBackdrop>,
    document.body
  );
}
