import { useEffect, useState } from 'react';
import type { Pathway } from '../../types/pathway';
import { chainStepsForLeaf, sendPathwayToStudent } from '../../graph/counsellorPathways';

const FEEDBACK_MS = 3500;

/**
 * "+ For Student" on the counsellor's canvas (in place of Ask Counsellor): copies this pathway into the student's pathway
 * list as the next numbered pathway, named "Pathway N (by counsellor)". The copy is a separate pathway the student can then
 * edit, save or delete; changing this one afterwards does not change it.
 */
export function ForStudentButton({ pathway, leafTreeNodeId }: { pathway: Pathway; leafTreeNodeId: string }) {
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  const send = () => {
    const rootGraphNodeId = pathway.nodes[pathway.rootId]?.graphNodeId;
    const result = rootGraphNodeId ? sendPathwayToStudent(chainStepsForLeaf(pathway, leafTreeNodeId), rootGraphNodeId) : { ok: false, reason: 'This canvas has no starting point.' };
    setFeedback(result.ok ? { ok: true, text: 'Added to the student’s pathways' } : { ok: false, text: result.reason ?? 'Could not add this pathway.' });
  };

  return (
    <div className="for-student">
      <button type="button" className="for-student__button" onClick={send}>
        {feedback?.ok ? '✓ Added for student' : '+ For Student'}
      </button>
      {feedback && <p className={`for-student__note${feedback.ok ? '' : ' for-student__note--error'}`}>{feedback.text}</p>}
    </div>
  );
}
