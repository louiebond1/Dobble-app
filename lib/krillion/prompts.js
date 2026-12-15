'use strict';

const { compileAll } = require('./engine');

module.exports = compileAll(require('./bank.json'));
