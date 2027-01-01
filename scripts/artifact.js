'use strict';
const fs = require('node:fs');

// Check mode never repairs a stale artifact during the test run.
module.exports = function artifact(file, content) {
  if (!process.argv.includes('--check')) return fs.writeFileSync(file, content);
  if (fs.readFileSync(file, 'utf8') !== content) {
    throw Error(file + ' is stale. Run node build.js and node showcase.js.');
  }
};
