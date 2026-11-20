/** Payload RegistrationForm hands to whoever opens it — mirrors its own local state 1:1, minus
 * examResultsFile (a File can't be usefully persisted to sessionStorage/JSON, and nothing
 * downstream needs it — the form keeps it purely as local UI state). */
export interface RegistrationFormValues {
  fullName: string;
  mobile: string;
  email: string;
  country: string;
  state: string;
  school: string;
  bumiputeraStatus: 'Bumiputera' | 'Non-Bumiputera' | '';
  highestQualification: string;
  /** Free-text fill-in, used only when highestQualification === 'Others' (Malaysia-origin only —
   * see RegistrationForm.tsx's MY_HIGHEST_QUALIFICATION_OPTIONS). Empty otherwise. */
  highestQualificationOther: string;
  /** Self-assessed progress in the qualification just named above — Malaysia-origin only, asked
   * as a follow-up once highestQualification is answered (see RegistrationForm.tsx's
   * STUDY_STATUS_OPTIONS). Empty for non-Malaysia, where this follow-up isn't asked at all. */
  studyStatus: 'Still studying.' | 'Just completed and waiting for results.' | 'Completed with results.' | '';
  /** Only asked (and only meaningful) when studyStatus === 'Still studying.' — one of
   * RegistrationForm.tsx's own COMPLETION_YEAR_OPTIONS (the current year + four more ahead,
   * recomputed on every load so the list keeps moving forward). Empty otherwise. */
  completionYear: string;
  institutionType: 'Private Only' | 'Public Only' | 'Private or Public' | '';
  fieldOfStudy: string;
  university: string;
  priorities: string[];
  /** Self-assessed stage in the overall university-planning journey — the form's final question,
   * one of RegistrationForm.tsx's own PLANNING_STAGE_OPTIONS. */
  planningStage: string;
}

/** Session-persisted identity — same shape as the registration form payload; a separate alias
 * (not just reused inline) so callers reading the profile aren't coupled to "this came from a
 * form". `identity.fullName === ''` is the "not yet registered" test — no extra boolean needed. */
export type StudentProfileIdentity = RegistrationFormValues;

export const DEFAULT_STUDENT_PROFILE_IDENTITY: StudentProfileIdentity = {
  fullName: '',
  mobile: '',
  email: '',
  country: '',
  state: '',
  school: '',
  bumiputeraStatus: '',
  highestQualification: '',
  highestQualificationOther: '',
  studyStatus: '',
  completionYear: '',
  institutionType: '',
  fieldOfStudy: '',
  university: '',
  priorities: [],
  planningStage: '',
};

export type StudentProfileTagCategory = 'academic' | 'field' | 'country' | 'budget' | 'aid' | 'engagement' | 'arrangement';

/** An auto-computed, non-editable summary chip — see graph/studentProfileTags.ts for how these
 * are derived. Never hand-entered, never stored — recomputed live from current identity/saved
 * pathways/PTPTN settings every time. */
export interface StudentProfileTag {
  category: StudentProfileTagCategory;
  label: string;
}
