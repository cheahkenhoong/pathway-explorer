import { createContext, useContext } from 'react';

/** The university the student already studies their starting programme at (a graph institution id), or null when generic. Provided by the pathways box. */
export const StartInstitutionContext = createContext<string | null>(null);

export const useStartInstitution = (): string | null => useContext(StartInstitutionContext);
