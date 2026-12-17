// Runs a circuit the way the scorer does: every wire that is not in the circuit carries its average.
// Each receiver gets mean + sum over its wires of (sender's live output - sender's mean).
function makeEngine(data) {
  // build/kernel.ts, compiled: the two hot loops in SIMD. Without WebAssembly the plain loops below still work.
  const WASM = "AGFzbQEAAAABEwJgCH9/f39/f39/AGAEf39/fwADAwIAAQUEAQCAAgcbAwNtdWwAAAhhZGREZWx0YQABBm1lbW9yeQIACrYDAuoCAgZ/BXsgBUECdCELA0AgASACSARAIAAgASADbEECdGohCCAHIAEgC2xqIQxBACEJA0AgCSALSQRA/QwAAAAAAAAAAAAAAAAAAAAAIQ/9DAAAAAAAAAAAAAAAAAAAAAAhEP0MAAAAAAAAAAAAAAAAAAAAACERIAYEeyAGIAlqIgX9AAQAIQ8gBf0ABCAhECAF/QAEMCERIAX9AAQQBf0MAAAAAAAAAAAAAAAAAAAAAAshDiAEIAlqIQogCCIFIANBAnRqIQ0DQCAFIA1JBEAgDyAF/QkCACISIAr9AAQA/eYB/eQBIQ8gDiASIAr9AAQQ/eYB/eQBIQ4gECASIAr9AAQg/eYB/eQBIRAgESASIAr9AAQw/eYB/eQBIREgCiALaiEKIAVBBGohBQwBCwsgCSAMaiIFIA/9CwQAIAUgDv0LBBAgBSAQ/QsEICAFIBH9CwQwIAlBQGshCQwBCwsgAUEBaiEBDAELCwtIAQJ/IANBAnQhBQNAIAQgBUkEQCAAIARqIgMgA/0ABAAgASAEav0ABAAgAiAEav0ABAD95QH95AH9CwQAIARBEGohBAwBCwsL";
  const T = 19, D = data.d, K = data.dh, M = data.mlp || 0, EPS = 1e-5;
  const raw = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
  const half = (s) => Float32Array.from(new Uint16Array(raw(s)), (h) => {
    const e = (h >> 10) & 31, f = h & 1023;
    return (h >> 15 ? -1 : 1) * (e ? (1 + f / 1024) * 2 ** (e - 15) : f * 2 ** -24);
  });
  let wasm = null, top = 4096; // every array lives in the kernel's memory, handed out from `top`
  try { wasm = new WebAssembly.Instance(new WebAssembly.Module(raw(WASM)), { env: { abort() {} } }).exports; } catch { /* plain loops */ }
  const alloc = (n) => {
    if (!wasm) return new Float32Array(n);
    const a = new Float32Array(wasm.memory.buffer, top, n); top += (n * 4 + 15) & ~15; return a;
  };
  const put = (a) => { const b = alloc(a.length); b.set(a); return b; };
  const W = {}, mean = {};
  for (const k in data.weights) W[k] = put(half(data.weights[k]));
  for (const k in data.means) mean[k] = put(new Float32Array(raw(data.means[k])));
  const x = data.x, y = data.y, N = x.length / 10;
  const erf = (v) => { // Numerical Recipes erfc, relative error below 1.2e-7
    const z = Math.abs(v), t = 1 / (1 + z / 2);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 +
      t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return v >= 0 ? 1 - r : r - 1;
  };
  const buf = alloc(T * D), loaded = top;
  function port(base, senders, live) {
    buf.set(mean[base]);
    for (const s of senders) { const a = live[s], m = mean[s]; if (wasm) wasm.addDelta(buf.byteOffset, a.byteOffset, m.byteOffset, buf.length); else for (let i = 0; i < buf.length; i++) buf[i] += a[i] - m[i]; }
    for (let t = 0; t < T; t++) {
      let mu = 0, v = 0; const o = t * D;
      for (let i = 0; i < D; i++) mu += buf[o + i];
      mu /= D;
      for (let i = 0; i < D; i++) { const z = buf[o + i] - mu; v += z * z; }
      const s = 1 / Math.sqrt(v / D + EPS);
      for (let i = 0; i < D; i++) buf[o + i] = (buf[o + i] - mu) * s;
    }
    return buf;
  }
  function mul(X, rows, inner, A, cols, bias, from = 0) {
    const out = alloc(rows * cols);
    if (wasm && cols % 16 === 0) { wasm.mul(X.byteOffset, from, rows, inner, A.byteOffset, cols, bias ? bias.byteOffset : 0, out.byteOffset); return out; }
    out.fill(0);
    for (let r = from; r < rows; r++) {
      const o = r * cols; if (bias) for (let c = 0; c < cols; c++) out[o + c] = bias[c];
      for (let i = 0; i < inner; i++) { const v = X[r * inner + i], a = i * cols; for (let c = 0; c < cols; c++) out[o + c] += v * A[a + c]; }
    }
    return out;
  }
  // compile a list of wires ("a0.h1->m3", "input->a0.h1<v>", ...) into a function: row number -> ten output digits
  function compile(edges) { // one circuit at a time: compiling a new one reuses the old one's memory
    let floor = top = loaded;
    const into = {}, heads = new Set();
    for (const e of edges) {
      const [s, r] = e.split("->"); (into[r] ||= []).push(s);
      for (const n of [s, r.replace(/<.>$/, "")]) if (n !== "input" && n !== "logits") heads.add(n);
    }
    const rank = (n) => (n[0] === "m" ? 2 * +n.slice(1) + 1 : 2 * +n[1]);
        const order = [...heads].sort((a, b) => rank(a) - rank(b)), fixed = {}, later = [];
    const proj = (n, l, p, live) => {
      const key = `${n}<${p}>`, P = p.toUpperCase();
      if (fixed[key]) return fixed[key];
      const v = mul(port("pre" + l, into[key] || [], live), T, D, W[`${n}.${P}`], K, W[`${n}.b${P}`]);
      if (!into[key]) later.push([key, v]); // nothing wired in: the same for every row
      return v;
    };
    function pattern(n, l, live) {
      if (fixed[n]) return fixed[n];
      const q = proj(n, l, "q", live), k = proj(n, l, "k", live), A = alloc(T * T);
      for (let i = 0; i < T; i++) {
        let top = -Infinity, sum = 0;
        for (let j = 0; j <= i; j++) { let s = 0; for (let c = 0; c < K; c++) s += q[i * K + c] * k[j * K + c]; A[i * T + j] = s /= Math.sqrt(K); if (s > top) top = s; }
        for (let j = 0; j <= i; j++) sum += A[i * T + j] = Math.exp(A[i * T + j] - top);
        for (let j = 0; j <= i; j++) A[i * T + j] /= sum;
      }
      if (!into[n + "<q>"] && !into[n + "<k>"]) later.push([n, A]);
      return A;
    }
    return (row) => {
      if (later.length) { const t = later.splice(0).map(([k, a]) => [k, Float32Array.from(a)]); top = floor; for (const [k, a] of t) fixed[k] = put(a); floor = top; }
      top = floor; // last row's scratch arrays are done with
      const live = { input: alloc(T * D) };
      for (let t = 0; t < T; t++) {
        const d = t < 10 ? +x[row * 10 + t] : +y[row * 10 + t - 10];
        for (let i = 0; i < D; i++) live.input[t * D + i] = W.E[d * D + i] + W.pos[t * D + i];
      }
      for (const n of order) {
        if (n[0] === "m") {
          const h = mul(port("mid" + n.slice(1), into[n] || [], live), T, D, W[n + ".in"], M, W[n + ".bin"], 9);
          for (let i = 9 * M; i < h.length; i++) h[i] *= 0.5 * (1 + erf(h[i] / Math.SQRT2));
          live[n] = mul(h, T, M, W[n + ".out"], D, W[n + ".bout"], 9); continue;
        }
        const l = n[1], A = pattern(n, l, live), v = proj(n, l, "v", live), z = alloc(T * K); z.fill(0);
        for (let i = 0; i < T; i++) for (let j = 0; j <= i; j++) { const a = A[i * T + j]; if (a > 1e-9) for (let c = 0; c < K; c++) z[i * K + c] += a * v[j * K + c]; }
        live[n] = mul(z, T, K, W[n + ".O"], D, null);
      }
      const lg = mul(port("post", into.logits || [], live), T, D, W.U, 10, W.bU, 9);
      let ans = "";
      for (let t = 9; t < T; t++) { let b = 0; for (let c = 1; c < 10; c++) if (lg[t * 10 + c] > lg[t * 10 + b]) b = c; ans += b; }
      return ans;
    };
  }
  return { N, compile, x: (r) => x.substr(r * 10, 10), y: (r) => y.substr(r * 10, 10) };
}
