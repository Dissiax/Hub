export function readContent(file) {
  let reader = new FileReader();
  reader.onload = function(e) {
    return e;
  }
  reader.readAsArrayBuffer(file);
  //reader.readAsDataURL(file);
  //reader.readAsText(file);
  //reader.readAsBinaryString(file);
}
