export async function safeImport(importFile, fallback = null) {
  try {
    return await import(importFile);
  } catch (fail) {
    if (fail?.code === "ERR_MODULE_NOT_FOUND" || fail?.code === "MODULE_NOT_FOUND") {
      return fallback;
    }
    throw fail;
  }
}
