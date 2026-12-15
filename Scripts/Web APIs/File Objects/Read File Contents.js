// fileReader.ts

export const READ_MODE = {
  TEXT: 0,
  DATA_URL: 1,
  ARRAY_BUFFER: 2,
  BINARY_STRING: 3,
} as const;

// Derives `0 | 1 | 2 | 3` automatically from the object values
export type ReadMode = (typeof READ_MODE)[keyof typeof READ_MODE];

function normalizeMode(x: unknown): ReadMode {
  if (typeof x !== "number" && (typeof x !== "string" || x.trim() === "")) {
    return READ_MODE.TEXT;
  }

  switch (Math.trunc(Number(x))) {
    case READ_MODE.DATA_URL:
      return READ_MODE.DATA_URL;
    case READ_MODE.ARRAY_BUFFER:
      return READ_MODE.ARRAY_BUFFER;
    case READ_MODE.BINARY_STRING:
      return READ_MODE.BINARY_STRING;
    default:
      return READ_MODE.TEXT;
  }
}

// Overloads using the named constants
export function readFileContent(
  file: File,
  mode?: typeof READ_MODE.TEXT | typeof READ_MODE.DATA_URL | typeof READ_MODE.BINARY_STRING
): Promise<string>;
export function readFileContent(
  file: File,
  mode: typeof READ_MODE.ARRAY_BUFFER
): Promise<ArrayBuffer>;
export function readFileContent(
  file: File,
  mode?: unknown
): Promise<string | ArrayBuffer>;

// Implementation
export function readFileContent(
  file: File,
  rawMode: unknown = READ_MODE.TEXT
): Promise<string | ArrayBuffer> {
  const mode = normalizeMode(rawMode);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (reader.result !== null) {
        resolve(reader.result);
      } else {
        reject(new Error(`FileReader returned null for "${file.name}".`));
      }
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error(`Failed to read "${file.name}".`));
    };

    switch (mode) {
      case READ_MODE.DATA_URL:
        reader.readAsDataURL(file);
        break;
      case READ_MODE.ARRAY_BUFFER:
        reader.readAsArrayBuffer(file);
        break;
      case READ_MODE.BINARY_STRING:
        reader.readAsBinaryString(file);
        break;
      case READ_MODE.TEXT:
      default:
        reader.readAsText(file);
        break;
    }
  });
}
