export type ReadMode = 0 | 1 | 2 | 3;

function normalizeMode(x: unknown): ReadMode {
  if (typeof x !== "number" && (typeof x !== "string" || x.trim() === "")) {
    return 0;
  }

  switch (Math.trunc(Number(x))) {
    case 1:
      return 1;
    case 2:
      return 2;
    case 3:
      return 3;
    default:
      return 0;
  }
}

export function readFileContent(file: File, mode?: 0 | 1 | 3): Promise<string>;
export function readFileContent(file: File, mode: 2): Promise<ArrayBuffer>;
export function readFileContent(file: File, mode?: unknown): Promise<string | ArrayBuffer>;

export function readFileContent(
  file: File,
  rawMode: unknown = 0
): Promise<string | ArrayBuffer> {
  const mode = normalizeMode(rawMode);

  return new Promise((resolve, reject) => {
    let reader = new FileReader();

    reader.onload = () => {
      if (reader.result !== null) {
        resolve(reader.result);
      } else {
        reject(new Error("invalid file content read result"));
      }
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error("error reading file"));
    };

    switch (mode) {
      case 1:
        reader.readAsDataURL(file);
        break;
      case 2:
        reader.readAsArrayBuffer(file);
        break;
      case 3:
        reader.readAsBinaryString(file);
        break;
      case 0:
      default:
        reader.readAsText(file);
        break;
    }
  });
}
