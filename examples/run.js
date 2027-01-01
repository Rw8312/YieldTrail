'use strict';
// The quick tour and the README chart share the same input and analysis.
const yt = require('../src/core.js');
const {nightShift} = require('../night-shift.js');

function tour() {
  const shifts = nightShift();
  const a = yt.analyze(shifts.a), b = yt.analyze(shifts.b);
  if (a.warnings.length || b.warnings.length) throw Error('Unexpected demo warnings');
  const comparison = yt.compare(a.units, b.units);
  const rigs = yt.fixtureSummary(b.units, {exclude:a.units, failure:'Pressure drift'});
  const [top, ...others] = rigs;
  const rest = others.reduce((sum, r) => ({
    hits:sum.hits + r.hits.length, pairs:sum.pairs + r.total
  }), {hits:0, pairs:0});
  const summarize = s => ({
    pairs:s.total, fpy:(100*s.fpy).toFixed(2)+'%', final:(100*s.finalYield).toFixed(2)+'%',
    retested:s.retested, extra:yt.extraAttempts(s)
  });
  return {
    a:summarize(comparison.before), b:summarize(comparison.after),
    overlap:comparison.overlap, delta:comparison.delta.fpy.toFixed(2),
    focus:{name:top.fixture, hits:top.hits.length, pairs:top.total}, rest
  };
}

if (require.main === module) {
  const {a,b,overlap,delta,focus,rest} = tour();
  console.log('Synthetic night shifts | Shared pairs excluded on each side:',overlap);
  for (const [label,s] of [['A',a],['B',b]]) {
    console.log(label, s.pairs+' pairs | FPY '+s.fpy+' | final '+s.final+
      ' | retested pairs '+s.retested+' | extra attempts '+s.extra);
  }
  console.log('FPY change:',delta,'pp');
  console.log('B first-test pressure drift | '+focus.name+': '+focus.hits+' / '+focus.pairs+
    ' | others: '+rest.hits+' / '+rest.pairs);
  console.log('Check timing and sample mix before attributing a cause.');
}
module.exports = {tour};
