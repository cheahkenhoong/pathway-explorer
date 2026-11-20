/** The field-of-study filter shared by the recommendation screens: "All" → an area → one specialisation. */
export interface FieldArea {
  id: string;
  fieldIds: string[];
}

/** The field ids a selection stands for: one specialisation, every field of an area, or `null` for All. */
export function scopedFieldIds(areas: readonly FieldArea[], areaId: string | null, fieldId: string | null): string[] | null {
  if (fieldId) return [fieldId];
  const area = areas.find((a) => a.id === areaId);
  return area ? area.fieldIds : null;
}
