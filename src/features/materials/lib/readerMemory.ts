// The PDF a student read last in each study material, in this browser, so the material's
// Read button picks up there. Storage can be refused (private windows); then it starts at the first.

const keyOf = (materialId: string) => `reader:last:${materialId}`;

export function rememberLastDocument(materialId: string, documentId: string) {
  try {
    localStorage.setItem(keyOf(materialId), documentId);
  } catch {
    // Works without it.
  }
}

export function lastDocument(materialId: string): string | null {
  try {
    return localStorage.getItem(keyOf(materialId));
  } catch {
    return null;
  }
}
