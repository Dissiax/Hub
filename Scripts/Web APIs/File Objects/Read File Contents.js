export function readContents(file, readType) {
  let reader = new FileReader();
  reader.onload = function(e) {
    return e;
  }
  if (typeof readType == "number") {
    readType = readType % 4;
    if (readType > 1) {
      if (readType > 2) {
        reader.readAsDataURL(file);
      } else {
        reader.readAsArrayBuffer(file);
      }
    } else {
      if (readType > 0) {
        reader.readAsText(file);
      } else {
        reader.readAsBinaryString(file);
      }
    }
  }
  //reader.readAsArrayBuffer(file);
  //reader.readAsDataURL(file);
  //reader.readAsText(file);
  //reader.readAsBinaryString(file);
}
