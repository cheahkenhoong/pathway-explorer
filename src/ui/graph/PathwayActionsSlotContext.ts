import { createContext } from 'react';

/**
 * Where the shown pathway's own action buttons (My Student Life, Ask Counsellor) are drawn: a slot under that pathway's
 * button in the list below the starting card (see PathwayTabs.tsx). The pathway's last card renders them into this slot
 * with a portal, so they keep working with that card's state while sitting beside the pathway button. Null until the slot
 * is mounted.
 */
export const PathwayActionsSlotContext = createContext<HTMLElement | null>(null);
