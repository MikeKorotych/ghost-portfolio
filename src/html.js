// Small helpers shared by the page templates.

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

/** Escapes text for use in HTML content and in double-quoted attributes. */
export const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => ENTITIES[ch]);

/** Fills {placeholders}; a missing value is a mistake, not an empty string. */
export const fill = (text, values) =>
  text.replace(/\{(\w+)\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`No value for {${key}} in "${text}"`);
    return values[key];
  });

export const external = 'target="_blank" rel="noopener"';
