/**
 * The counsellor shown to a student once they have registered. The name, profile link, mobile number
 * and email and photo are supplied by Uni Enrol. If `photoUrl` is null the card shows his initials instead.
 */
export interface AssignedCounsellor {
  name: string;
  /** Public profile page, linked from the name. */
  profileUrl: string;
  /** As shown to the student. */
  phoneDisplay: string;
  /** wa.me format: digits only, country code first, no '+' or spaces. */
  whatsappNumber: string;
  email: string;
  /** Profile picture URL; null shows initials instead. */
  photoUrl: string | null;
}

export const ASSIGNED_COUNSELLOR: AssignedCounsellor = {
  name: 'Lee Vei Kit',
  profileUrl: 'https://unienrol.com/education-consultant/kit-lee',
  phoneDisplay: '012-123 4567',
  whatsappNumber: '60121234567',
  email: 'veikit@unienrol.com',
  photoUrl: `${import.meta.env.BASE_URL}counsellors/lee-vei-kit.jpg`,
};

export function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}
