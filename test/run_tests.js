/* Corre las pruebas en Node (Linux). No toca Supabase. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');

function runFile(file, extra) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  const sandbox = {
    console,
    Promise,
    Date,
    JSON,
    Math,
    String,
    Number,
    Object,
    Array,
    Error,
    encodeURIComponent,
    decodeURIComponent,
    setTimeout,
    clearTimeout,
    readFile: (p) => fs.readFileSync(path.join(root, p), 'utf8'),
    print: (s) => process.stdout.write(String(s) + '\n'),
    ...(extra || {})
  };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: file });
  return sandbox;
}

function runAndWait(file, doneRe) {
  return new Promise((resolve, reject) => {
    let out = '';
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    const sandbox = {
      console,
      Promise,
      Date,
      JSON,
      Math,
      String,
      Number,
      Object,
      Array,
      Error,
      encodeURIComponent,
      decodeURIComponent,
      setTimeout,
      clearTimeout,
      readFile: (p) => fs.readFileSync(path.join(root, p), 'utf8'),
      print: (s) => { out += String(s) + '\n'; process.stdout.write(String(s) + '\n'); },
    };
    vm.createContext(sandbox);
    try { vm.runInContext(src, sandbox, { filename: file }); }
    catch (e) { reject(e); return; }
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (doneRe.test(out)) { clearInterval(iv); resolve(out); }
      else if (Date.now() - t0 > 15000) { clearInterval(iv); reject(new Error(file + ' no terminó\n' + out)); }
    }, 50);
  });
}

(async function () {
  const syncOut = await runAndWait('test/safe_sync_test.js', /RESULTADO:/);
  if (!/RESULTADO: .* 0 fallas/.test(syncOut)) process.exit(1);
  const plusOut = await runAndWait('test/plus_test.js', /RESULTADO R2:/);
  if (!/RESULTADO PLUS: .* 0 fallas/.test(plusOut) || !/RESULTADO R2: .* 0 fallas/.test(plusOut)) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
