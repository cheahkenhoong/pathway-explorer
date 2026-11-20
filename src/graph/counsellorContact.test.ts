import { describe, expect, it } from 'vitest';
import { COUNSELLOR_EMAIL, COUNSELLOR_WHATSAPP_NUMBER, mailtoLink, whatsappLink } from './counsellorContact';
import { ASSIGNED_COUNSELLOR, initialsOf } from '../data/assignedCounsellor';

describe('counsellor contact links', () => {
  it('defaults to the general counsellor inbox', () => {
    expect(whatsappLink('hi')).toBe(`https://wa.me/${COUNSELLOR_WHATSAPP_NUMBER}?text=hi`);
    expect(mailtoLink('Subject', 'Body')).toBe(`mailto:${COUNSELLOR_EMAIL}?subject=Subject&body=Body`);
  });

  it('points at the assigned counsellor when given his details', () => {
    expect(whatsappLink('hi', ASSIGNED_COUNSELLOR.whatsappNumber)).toBe('https://wa.me/60121234567?text=hi');
    expect(mailtoLink('S', 'B', ASSIGNED_COUNSELLOR.email)).toBe('mailto:veikit@unienrol.com?subject=S&body=B');
  });
});

describe('assigned counsellor', () => {
  it('has the details Uni Enrol supplied', () => {
    expect(ASSIGNED_COUNSELLOR.name).toBe('Lee Vei Kit');
    expect(ASSIGNED_COUNSELLOR.profileUrl).toBe('https://unienrol.com/education-consultant/kit-lee');
    expect(ASSIGNED_COUNSELLOR.phoneDisplay).toBe('012-123 4567');
    expect(ASSIGNED_COUNSELLOR.whatsappNumber).toBe('60121234567');
  });

  it('makes initials from the first and last name', () => {
    expect(initialsOf('Lee Vei Kit')).toBe('LK');
    expect(initialsOf('Madonna')).toBe('M');
    expect(initialsOf('')).toBe('');
  });
});
