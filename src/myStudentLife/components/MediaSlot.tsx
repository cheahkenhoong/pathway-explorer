// =============================================================================
// MediaSlot — one atom mediaSlots[] entry, rendered as a placeholder for an
// image: a dropped image file or a pasted image URL.
// =============================================================================
import { useState } from 'react';
import { stockPhotoFor } from '../../data/stockPhotos';
import { stockPlaceFor, stockThemeFor } from '../stockTheme';
import { useMediaConfig } from './mediaConfig';
import type { MediaSlotValue } from './mediaConfig';

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|gif|webp|svg|avif)$/i;

function isImageUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    return IMAGE_EXTENSION_RE.test(url.pathname);
  } catch {
    return false;
  }
}

function classifyUrl(rawUrl: string): MediaSlotValue {
  if (isImageUrl(rawUrl)) return { kind: 'image', rawUrl };
  return { kind: 'error', rawUrl, message: "Doesn't look like an image URL (it should end in .jpg, .png, .webp …)." };
}

interface MediaSlotProps {
  /** The owning atom's id (discipline code, transition key, place/institution id, ...) — used
   * only to build the "copy media config" export key, never rendered. */
  atomId: string;
  slotIndex: number;
  label: string;
}

export function MediaSlot({ atomId, slotIndex, label }: MediaSlotProps) {
  const configKey = `${atomId}::slot${slotIndex}`;
  const media = useMediaConfig();
  // Until the viewer adds their own, the placeholder shows a stock photo of the right kind of place (see data/stockPhotos.ts).
  const [value, setValue] = useState<MediaSlotValue | undefined>(() => {
    const own = media.get(configKey);
    if (own) return own;
    const photo = stockPhotoFor(stockThemeFor(label, atomId), `${media.varietySeed}|${atomId}|${label}`, stockPlaceFor(atomId));
    return { kind: 'image', rawUrl: photo.url, stock: { credit: photo.credit, license: photo.license, page: photo.page, position: photo.position } };
  });
  const [urlDraft, setUrlDraft] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const commit = (next: MediaSlotValue | undefined) => {
    setValue(next);
    media.set(configKey, next);
  };

  const handleFiles = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    commit({ kind: 'file', filename: file.name, previewUrl: URL.createObjectURL(file) });
  };

  const handleUrlSubmit = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) return;
    commit(classifyUrl(trimmed));
    setUrlDraft('');
  };

  if (value?.kind === 'file') {
    return (
      <div className="student-life-media-slot student-life-media-slot--filled">
        <img src={value.previewUrl} alt="" className="student-life-media-slot__preview" />
        <p className="student-life-media-slot__filename">{value.filename} (local preview only — won't survive a reload)</p>
        <button type="button" className="student-life-media-slot__clear" onClick={() => commit(undefined)}>
          Remove
        </button>
      </div>
    );
  }

  if (value?.kind === 'image') {
    return (
      <div className="student-life-media-slot student-life-media-slot--filled">
        <img src={value.rawUrl} alt={label.replace(/^PHOTO:\s*/i, '')} className="student-life-media-slot__preview" loading="lazy" style={value.stock?.position ? { objectPosition: value.stock.position } : undefined} />
        {value.stock && (
          <a className="student-life-media-slot__credit" href={value.stock.page} target="_blank" rel="noreferrer" title="Stock photo from Unsplash: see the source page">
            Stock photo: {value.stock.credit} · {value.stock.license}
          </a>
        )}
        <button type="button" className="student-life-media-slot__clear" onClick={() => commit(undefined)}>
          {value.stock ? 'Use my own photo' : 'Remove'}
        </button>
      </div>
    );
  }

  return (
    <div
      className={`student-life-media-slot${dragOver ? ' student-life-media-slot--drag-over' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <p className="student-life-media-slot__label">{label}</p>
      {value?.kind === 'error' && <p className="student-life-media-slot__error">{value.message}</p>}
      <div className="student-life-media-slot__url-row">
        <input
          type="text"
          className="student-life-media-slot__url-input"
          placeholder="Paste an image URL…"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleUrlSubmit();
          }}
        />
        <button type="button" className="student-life-media-slot__url-submit" onClick={handleUrlSubmit}>
          Add
        </button>
      </div>
      <label className="student-life-media-slot__file-label">
        or drop an image here
        <input type="file" accept="image/*" className="student-life-media-slot__file-input" onChange={(e) => handleFiles(e.target.files)} />
      </label>
    </div>
  );
}
