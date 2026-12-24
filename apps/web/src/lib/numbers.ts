/** Turns Bangla (০-৯) and Arabic (٠-٩, ۰-۹) digits into 0-9 so any keyboard can fill in the form. */
export function toLatinDigits(text: string): string {
  return text
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace('٫', '.');
}
