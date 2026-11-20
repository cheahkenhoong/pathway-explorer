import { useRef, useState } from 'react';
import { useResultsSourceForLevel } from '../../hooks/useEligibility';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';

/**
 * Attach the student's actual results transcript for one qualification. This prototype has no server, so only the file's
 * name and size are remembered (in this browser); the file itself is not stored or sent anywhere.
 */
export function TranscriptUpload({ levelId, qualificationName }: { levelId: string; qualificationName: string }) {
  const { transcript, setTranscript } = useResultsSourceForLevel(levelId);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError('That file is over 5 MB. Please choose a smaller PDF, JPG or PNG.');
      return;
    }
    setError(null);
    setTranscript({ name: file.name, size: file.size, addedAt: new Date().toISOString() });
  };

  return (
    <div className="transcript-upload">
      {transcript ? (
        <p className="transcript-upload__attached">
          📎 <strong>{transcript.name}</strong> attached ({Math.max(1, Math.round(transcript.size / 1024))} KB)
          <button type="button" className="recommend-link" onClick={() => setTranscript(undefined)}>
            Remove
          </button>
        </p>
      ) : (
        <button type="button" className="transcript-upload__button" onClick={() => input.current?.click()}>
          ⬆ Upload my {qualificationName} transcript
        </button>
      )}
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <p className="transcript-upload__error" role="alert">{error}</p>}
      <p className="transcript-upload__hint">Upload is optional. PDF, JPG or PNG, up to 5 MB.</p>
    </div>
  );
}
