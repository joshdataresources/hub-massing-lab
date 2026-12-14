import { app } from '../app.js';

/**
 * Where floors above the cap may go, by the points setback. Ignore: straight up from the setback at
 * the cap. Single: the whole mass above the street wall moves back until its top meets the slope.
 * Layered: the floors above the cap step back to the slope, at least the smallest setback further.
 * Reads the Ring rules draft when it is open.
 */
function ptsArea(q, lst) {
  const S = app.D ? { ...app.S, ...app.D } : app.S,
    vc = q.vAt(q.cap, q.swMax),
    on = S.pts > 0 && vc < q.vr && lst[1] >= q.cap - 0.01,
    vTop = q.vAt(q.lim, q.swMax),
    m = S.ptsSetback,
    pl0 = m === 'single' ? vTop : m === 'layered' ? Math.min(q.vr, Math.max(vTop, vc + q.stp)) : vc,
    y0 = m === 'single' ? q.swMax : q.cap;
  return {
    vc,
    pl0,
    pp:
      on && pl0 < q.vr - 0.5
        ? [
            [pl0, y0],
            [pl0, q.lim],
            [q.vr, q.lim],
            [q.vr, y0],
          ]
        : null,
  };
}

/** The building's floors grouped into runs that share a setback and depth, from the ground up. */
function segs(q, b) {
  const out = [];
  let y = 0;
  b.fl.forEach((f, j) => {
    const v0 = j < b.np ? 0 : b.d,
      v1 = j < q.full ? q.Ld : q.vr,
      t = y + f[0],
      l = out[out.length - 1];
    if (l && l.v0 === v0 && l.v1 === v1) {
      l.lines.push(y);
      l.y1 = t;
    } else out.push({ v0, v1, y0: y, y1: t, lines: [] });
    y = t;
  });
  return out;
}

/**
 * Side view: the street in the middle, lot line to lot line, and the same building mirrored on a lot on
 * each side. The setback line runs from the street's centerline at the ground through each wall top up
 * to the cap, then dashed up to the cap with points, so the two lines make a V. k is px per ft, the same
 * in all six panels. top is the tallest height in the row, Wmax the widest street in any panel, so every
 * panel has the same width and the street sits in the same place.
 */
export function pairSvg(q, k, top, Wmax) {
  const S = app.D ? { ...app.S, ...app.D } : app.S,
    half = q.W / 2,
    cx = 10 + (q.Ld + Wmax / 2) * k,
    TOP = 16,
    Y = (h) => TOP + (top - h) * k,
    HH = Y(0) + 34,
    VW = cx + (Wmax / 2 + q.Ld) * k + 10,
    X = (x) => cx + x * k,
    // a point v ft back from the lot line, on side s: -1 the left lot, 1 the right
    Xs = (s, v) => X(s * (half + v)),
    n = (x) => x.toFixed(1),
    f1 = (x) => Math.round(x * 10) / 10,
    zc = `var(--z${q.r + 1})`,
    o = [];
  const pl = (s, a) => a.map(([v, h]) => `${n(Xs(s, v))},${n(Y(h))}`).join(' '),
    rect = (s, v0, v1, y0, y1, ex) => {
      const a = Xs(s, v0),
        b = Xs(s, v1);
      return `<rect x="${n(Math.min(a, b))}" y="${n(Y(y1))}" width="${n(Math.abs(b - a))}" height="${n((y1 - y0) * k)}"${ex}/>`;
    },
    line = (x1, y1, x2, y2, st) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" ${st}/>`,
    text = (x, y, t, ex) => `<text x="${n(x)}" y="${n(y)}"${ex || ''}>${t}</text>`,
    dash = 'stroke="var(--mute)" stroke-width=".75" stroke-dasharray="3 3"',
    red = (w, d, op) =>
      `stroke="#ef4444" stroke-width="${w}"${d ? ` stroke-dasharray="${d}"` : ''}${op ? ` stroke-opacity="${op}"` : ''}`;
  // the ground: a lot on each side, the street between, a sidewalk along each lot line
  const ground = (x0, x1, fill) =>
    `<rect x="${n(Math.min(x0, x1))}" y="${n(Y(0))}" width="${n(Math.abs(x1 - x0))}" height="3" fill="${fill}"/>`;
  o.push(ground(X(-half), X(half), 'var(--street)'));
  for (const s of [-1, 1]) o.push(ground(Xs(s, 0), Xs(s, q.Ld), 'var(--block)'));
  const sw = Math.min(S.sidewalk || 0, half);
  if (sw > 0)
    for (const s of [-1, 1])
      o.push(
        ground(X(s * half), X(s * (half - sw)), 'var(--mute)').replace('height="3"', 'height="1.5" fill-opacity=".3"'),
      );
  // the envelope, the points area and the building, the same on both sides
  const ev = [[0, 0], ...q.env(q.swMax)],
    lst = ev[ev.length - 1];
  if (lst[0] < q.vr) ev.push([q.vr, lst[1]]);
  ev.push([q.vr, q.fullH], [q.Ld, q.fullH], [q.Ld, 0]);
  const { pl0, pp } = ptsArea(q, lst),
    sA = segs(q, q.A);
  for (const s of [-1, 1]) {
    if (pp) o.push(`<polygon points="${pl(s, pp)}" fill="rgba(251,113,133,.08)"/>`);
    sA.forEach((g) => o.push(rect(s, g.v0, g.v1, g.y0, g.y1, ' fill="var(--bf)"')));
    let y = 0;
    q.A.fl.forEach((f, j) => {
      if (f[1] !== 'res')
        o.push(
          rect(s, j < q.A.np ? 0 : q.A.d, j < q.full ? q.Ld : q.vr, y, y + f[0], ` fill="${zc}" fill-opacity=".2"`),
        );
      y += f[0];
    });
    sA.forEach((g) =>
      g.lines.forEach((h) =>
        o.push(
          line(Xs(s, g.v0), Y(h), Xs(s, g.v1), Y(h), 'stroke="var(--mute)" stroke-opacity=".28" stroke-width=".5"'),
        ),
      ),
    );
    if (sA.length) {
      const ol = [
        ...sA.flatMap((g) => [
          [g.v0, g.y0],
          [g.v0, g.y1],
        ]),
        ...sA
          .slice()
          .reverse()
          .flatMap((g) => [
            [g.v1, g.y1],
            [g.v1, g.y0],
          ]),
      ];
      o.push(`<polygon points="${pl(s, ol)}" fill="none" stroke="var(--mute)" stroke-width=".75"/>`);
    }
    o.push(`<polygon points="${pl(s, ev)}" fill="none" ${red(1.25, 0, 0.85)} stroke-linejoin="round"/>`);
    if (pp) {
      o.push(`<polygon points="${pl(s, pp)}" fill="none" stroke="#fb7185" stroke-width="1" stroke-dasharray="4 3"/>`);
      for (let h = q.cap + S.resH; h < q.lim - 0.01; h += S.resH)
        o.push(line(Xs(s, pl0), Y(h), Xs(s, q.vr), Y(h), 'stroke="#fb7185" stroke-width=".5" stroke-dasharray="3 3"'));
    }
  }
  // The setback line on each side: from the centerline at the ground (or where it meets the other side's,
  // when the wall is taller than the slope from the center allows) through the wall top, solid to the cap,
  // then dashed to the cap with points.
  const sl = q.sl,
    x0 = half - q.swMax / sl,
    apex = x0 >= -1e-6 ? [Math.max(0, x0), 0] : [0, q.swMax - sl * half],
    dCap = Math.max(0, (q.cap - q.swMax) / sl),
    vCap = Math.min(dCap, q.vr),
    hCap = q.swMax + sl * vCap,
    dLim = Math.min(Math.max(0, (q.lim - q.swMax) / sl), q.vr),
    hLim = q.swMax + sl * dLim;
  for (const s of [-1, 1]) {
    o.push(line(X(s * apex[0]), Y(apex[1]), Xs(s, vCap), Y(hCap), `${red(1.1)} class="vl"`));
    if (q.lim > q.cap + 0.01 && dLim > vCap + 0.01)
      o.push(line(Xs(s, vCap), Y(hCap), Xs(s, dLim), Y(hLim), red(0.9, '4 3')));
    // the wall's plane, on up to the cap
    if (q.cap > q.swMax + 0.5) o.push(line(Xs(s, 0), Y(q.swMax), Xs(s, 0), Y(q.cap), red(0.6, '3 3', 0.6)));
  }
  // the street centerline, where the V starts
  o.push(line(X(0), Y(0) + 14, X(0), Y(0) - 18, 'stroke="var(--mute)" stroke-width=".75" stroke-dasharray="6 2 1 2"'));
  // the wall, across the street: the multiple times the street width, or fixed
  {
    const wy = Y(q.swMax),
      Wc = Math.min(100, Math.max(60, q.W));
    o.push(
      line(X(-half), wy, X(half), wy, dash),
      text(cx, wy - 4, `wall <tspan class="v">${f1(q.swMax)}</tspan>`, ' text-anchor="middle"'),
      text(cx, wy - 15, S.swMode === 'fixed' ? 'fixed' : `${+q.m.toFixed(2)} × ${f1(Wc)} ft`, ' text-anchor="middle"'),
    );
    if (q.mw < q.swMax - 0.5) {
      const my = Y(q.mw),
        lo = (q.swMax - q.mw) * k < 13;
      o.push(
        line(X(-half), my, X(half), my, dash),
        text(cx, my + (lo ? 11 : -3), `min <tspan class="v">${f1(q.mw)}</tspan>`, ' text-anchor="middle"'),
      );
    }
  }
  // the slope, and how far behind the wall the line reaches the cap
  if (q.cap > q.swMax + 0.5) {
    // Between the wall's labels and the cap's label when there is room, else above the cap's dimension.
    // Either way inside the V, against the line.
    const wy = Y(q.swMax),
      lo = Y(hCap) + 14,
      hi = wy - 26,
      yb = hi - lo >= 18 || Y(q.cap) - 34 < 0 ? (lo + hi) / 2 + 4 : Y(q.cap) - 25,
      // the line's height at the text's baseline, where the line is nearest the text
      hm = top - (yb - TOP) / k,
      vm = Math.min(q.vr, (hm - q.swMax) / sl);
    o.push(text(Xs(1, vm) - 5, yb, `slope ${+sl.toFixed(2)}:1`, ' text-anchor="end" class="e"'));
    if (dCap <= q.vr + 0.01) {
      const y = Y(q.cap) - 5,
        a = Xs(1, 0),
        b = Xs(1, dCap);
      o.push(
        line(a, y, b, y, 'stroke="var(--ink)" stroke-width=".75"'),
        line(a, y - 3, a, y + 3, 'stroke="var(--ink)" stroke-width=".75"'),
        line(b, y - 3, b, y + 3, 'stroke="var(--ink)" stroke-width=".75"'),
        text((a + b) / 2, y - 4, `<tspan class="v">${f1(dCap)}</tspan> ft back`, ' text-anchor="middle"'),
      );
    }
  }
  // the street's width, under it
  {
    const y = Y(0) + 9;
    o.push(
      line(X(-half), y, X(half), y, 'stroke="var(--mute)" stroke-width=".75"'),
      line(X(-half), y - 3, X(-half), y + 3, 'stroke="var(--mute)" stroke-width=".75"'),
      line(X(half), y - 3, X(half), y + 3, 'stroke="var(--mute)" stroke-width=".75"'),
      text(cx, Y(0) + 21, `${f1(q.W)} ft street`, ' text-anchor="middle"'),
    );
  }
  // a 6 ft person on the sidewalk, for scale
  {
    const px = X(half - Math.max(sw, 6) / 2);
    o.push(
      `<g fill="var(--ink)"><title>A 6 ft person</title><circle cx="${n(px)}" cy="${n(Y(5.4))}" r="${n(0.6 * k)}"/><rect x="${n(px - 0.7 * k)}" y="${n(Y(4.7))}" width="${n(1.4 * k)}" height="${n(4.7 * k)}" rx="${n(0.5 * k)}"/></g>`,
    );
  }
  // the rear yard, on the right lot
  if (q.rear > 0) {
    const y = Y(0) + 9;
    o.push(
      line(Xs(1, q.vr), Y(q.fullH), Xs(1, q.vr), Y(0) + 12, dash),
      line(Xs(1, q.vr), y, Xs(1, q.Ld), y, 'stroke="var(--mute)" stroke-width=".75"'),
      text(
        (Xs(1, q.vr) + Xs(1, q.Ld)) / 2,
        y + 11,
        `rear <tspan class="v">${f1(q.rear)}</tspan>`,
        ' text-anchor="middle"',
      ),
    );
  }
  // Levels, inside the drawing: the cap and the cap with points over the street, between the two
  // buildings' lines at that height. The commercial floors are named on the right building's.
  o.push(text(cx, Y(q.cap) + 12, `cap <tspan class="v">${f1(q.cap)}</tspan>`, ' text-anchor="middle"'));
  if (pp)
    o.push(
      text(cx, Y(q.lim) - 4, `<tspan class="v">${f1(q.lim)}</tspan> with points`, ' text-anchor="middle" class="p"'),
    );
  if (q.nc) o.push(text(Xs(1, q.vr / 2), Y(q.comTop / 2) + 3, `${q.nc} commercial`, ' text-anchor="middle"'));
  return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street, the same building on each side of a ${f1(q.W)} ft street">${o.join('')}</svg>`;
}

export function isoSvg(q, k, top, F, Wmax, Fm) {
  const c = 0.866,
    s = 0.5,
    x0 = 8 + Math.max(Wmax * c * k, 82),
    y0 = 14 + q.Ld * s * k + top * k,
    HH = y0 + (Wmax + Fm) * s * k + 24,
    VW = x0 + (Fm + q.Ld) * c * k + 112,
    R0 = x0 + (Fm + q.Ld) * c * k + 8;
  const P = (u, v, h) => [x0 + (u + v) * c * k, y0 - (v - u) * s * k - h * k],
    pt = (u, v, h) =>
      P(u, v, h)
        .map((n) => n.toFixed(1))
        .join(','),
    pg = (a, fill, ex) => `<polygon points="${a.map((p) => pt(...p)).join(' ')}" fill="${fill}"${ex || ''}/>`;
  const onF = (a) => a.map(([v, h]) => [F, v, h]),
    on0 = (a) => a.map(([v, h]) => [0, v, h]),
    f1 = (x) => Math.round(x * 10) / 10,
    zc = `var(--z${q.r + 1})`,
    o = [];
  const ln = (a, b, st) => {
    const A = P(...a),
      B = P(...b);
    return `<line x1="${A[0].toFixed(1)}" y1="${A[1].toFixed(1)}" x2="${B[0].toFixed(1)}" y2="${B[1].toFixed(1)}" ${st}/>`;
  };
  o.push(
    pg(
      [
        [0, -q.W, 0],
        [F, -q.W, 0],
        [F, 0, 0],
        [0, 0, 0],
      ],
      'var(--street)',
    ),
    pg(
      [
        [0, 0, 0],
        [F, 0, 0],
        [F, q.Ld, 0],
        [0, q.Ld, 0],
      ],
      'var(--block)',
    ),
  );
  const ev = [[0, 0], ...q.env(q.swMax)],
    lst = ev[ev.length - 1];
  if (lst[0] < q.vr) ev.push([q.vr, lst[1]]);
  ev.push([q.vr, q.fullH], [q.Ld, q.fullH], [q.Ld, 0]);
  const { vc, pl0, pp } = ptsArea(q, lst);
  const faint = 'stroke="#ef4444" stroke-opacity=".4" stroke-width="1"';
  o.push(pg(on0(ev), 'none', ' ' + faint));
  ev.forEach(([v, h]) => o.push(ln([0, v, h], [F, v, h], faint)));
  if (pp) {
    o.push(pg(on0(pp), 'none', ' stroke="#fb7185" stroke-opacity=".5" stroke-dasharray="4 3"'));
    pp.forEach(([v, h]) =>
      o.push(ln([0, v, h], [F, v, h], 'stroke="#fb7185" stroke-opacity=".45" stroke-dasharray="4 3"')),
    );
  }
  const sA = [];
  {
    let y = 0;
    q.A.fl.forEach((f, j) => {
      const v0 = j < q.A.np ? 0 : q.A.d,
        v1 = j < q.full ? q.Ld : q.vr,
        t = y + f[0],
        l = sA[sA.length - 1];
      if (l && l.v0 === v0 && l.v1 === v1) {
        l.fl.push([y, t, f[1]]);
        l.y1 = t;
      } else
        sA.push({
          v0,
          v1,
          y0: y,
          y1: t,
          fl: [[y, t, f[1]]],
        });
      y = t;
    });
  }
  const ed = ' stroke="var(--mute)" stroke-width=".6"';
  sA.forEach((g) => {
    const { v0, v1, y0, y1 } = g;
    o.push(
      pg(
        [
          [0, v0, y0],
          [F, v0, y0],
          [F, v0, y1],
          [0, v0, y1],
        ],
        'var(--bf)',
        ed,
      ),
      pg(
        [
          [F, v0, y0],
          [F, v1, y0],
          [F, v1, y1],
          [F, v0, y1],
        ],
        'var(--bs)',
        ed,
      ),
      pg(
        [
          [0, v0, y1],
          [F, v0, y1],
          [F, v1, y1],
          [0, v1, y1],
        ],
        'var(--bt)',
        ed,
      ),
    );
    g.fl.forEach(([a, b, kd], i) => {
      if (kd !== 'res')
        o.push(
          pg(
            [
              [0, v0, a],
              [F, v0, a],
              [F, v0, b],
              [0, v0, b],
            ],
            zc,
            ' fill-opacity=".28"',
          ),
          pg(
            [
              [F, v0, a],
              [F, v1, a],
              [F, v1, b],
              [F, v0, b],
            ],
            zc,
            ' fill-opacity=".22"',
          ),
        );
      if (i)
        o.push(
          ln([0, v0, a], [F, v0, a], 'stroke="var(--mute)" stroke-opacity=".45" stroke-width=".6"'),
          ln([F, v0, a], [F, v1, a], 'stroke="var(--mute)" stroke-opacity=".35" stroke-width=".6"'),
        );
    });
  });
  o.push(pg(onF(ev), 'none', ' stroke="#ef4444" stroke-width="2" stroke-linejoin="round"'));
  if (pp)
    for (let h = q.cap + app.S.resH; h < q.lim - 0.01; h += app.S.resH) {
      const st = 'stroke="#fb7185" stroke-width=".8" stroke-dasharray="3 3"';
      o.push(ln([0, pl0, h], [F, pl0, h], st), ln([F, pl0, h], [F, q.vr, h], st));
    }
  if (pp) o.push(pg(onF(pp), 'rgba(251,113,133,.12)', ' stroke="#fb7185" stroke-width="1.5" stroke-dasharray="4 3"'));
  // Single and Layered: the slope runs on up to the top with points
  if (pp && pl0 > vc + 0.5)
    o.push(
      ln(
        [F, vc, q.cap],
        [F, q.vAt(q.lim, q.swMax), q.lim],
        'stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 3"',
      ),
    );
  const dash = 'stroke="var(--mute)" stroke-dasharray="3 3"';
  if (q.cap > q.swMax + 0.5)
    o.push(
      ln([F, 0, q.swMax], [F, 0, q.cap], 'stroke="#ef4444" stroke-width=".9" stroke-dasharray="3 3"'),
      ln([F, 0, q.cap], [F, vc, q.cap], 'stroke="#ef4444" stroke-width=".9" stroke-dasharray="3 3"'),
    );
  const wl = (h, t, dy) => {
    const A = P(0, 0, h);
    o.push(
      `<line x1="${A[0] - 14}" x2="${A[0]}" y1="${A[1]}" y2="${A[1]}" ${dash}/>`,
      `<text x="${A[0] - 16}" y="${A[1] + dy}" text-anchor="end">${t}</text>`,
    );
  };
  wl(q.swMax, `max wall <tspan class="v">${f1(q.swMax)}</tspan>`, 3);
  if (q.mw < q.swMax - 0.5)
    wl(q.mw, `min wall <tspan class="v">${f1(q.mw)}</tspan>`, (q.swMax - q.mw) * k < 13 ? 12 : 3);
  if (q.cap > q.swMax + 0.5) {
    const h = (q.swMax + q.cap) / 2,
      A = P(F, Math.min(q.vr, (h - q.swMax) / q.sl), h);
    o.push(`<text x="${A[0] - 5}" y="${A[1]}" text-anchor="end" class="e">slope ${f1(q.sl)}:1</text>`);
  }
  const dim = (b, lab, below) => {
    if (!(b.d > 0)) return;
    const A = P(F, 0, b.wb),
      B = P(F, b.d, b.wb),
      dy = below ? 6 : -5;
    o.push(
      `<line x1="${A[0]}" y1="${A[1] + dy}" x2="${B[0]}" y2="${B[1] + dy}" stroke="var(--ink)"${below ? ' stroke-dasharray="3 2"' : ''}/>`,
      `<text x="${B[0] + 3}" y="${B[1] + dy + (below ? 9 : -1)}" class="v">${f1(b.d)}${lab}</text>`,
    );
  };
  dim(q.A, ' ft', 0);
  if (q.rear > 0) {
    const A = P(F, q.vr, 0),
      B = P(F, q.Ld, 0);
    o.push(
      `<line x1="${A[0]}" y1="${A[1] + 8}" x2="${B[0]}" y2="${B[1] + 8}" stroke="var(--mute)"/>`,
      `<text x="${(A[0] + B[0]) / 2 + 6}" y="${(A[1] + B[1]) / 2 + 22}">rear <tspan class="v">${f1(q.rear)}</tspan></text>`,
    );
  }
  {
    const A = P(F / 2, -q.W / 2, 0);
    o.push(`<text x="${A[0]}" y="${A[1] + 4}" text-anchor="middle">${q.W} ft street</text>`);
  }
  const rl = [[q.cap, `cap <tspan class="v">${f1(q.cap)}</tspan>`, '']];
  if (pp) rl.push([q.lim, `<tspan class="v">${f1(q.lim)}</tspan> with points`, 'p']);
  if (q.nc) rl.push([q.comTop, `${q.nc} commercial`, '']);
  const lab = rl
    .map(([h, t, cl]) => ({
      y: P(F, q.vr, h)[1] + 3,
      t,
      cl,
    }))
    .sort((a, b) => a.y - b.y);
  for (let i = 1; i < lab.length; i++) if (lab[i].y - lab[i - 1].y < 12) lab[i].y = lab[i - 1].y + 12;
  lab.forEach((l) => o.push(`<text x="${R0}" y="${l.y}"${l.cl ? ` class="${l.cl}"` : ''}>${l.t}</text>`));
  return `<svg class="rs" viewBox="0 0 ${VW.toFixed(0)} ${HH.toFixed(0)}" role="img" aria-label="Ring ${q.r + 1}, ${q.wide ? 'wide' : 'narrow'} street, seen from the street">${o.join('')}</svg>`;
}
