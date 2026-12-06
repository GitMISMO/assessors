/* The test clock (CN-275, Jonna, Dec 6, 2026: tests never assume today's date). With TEST_NOW set (for example
   TEST_NOW=2026-12-31T16:00:00Z) every browser page runs with its clock started at that moment, and now() gives the
   same moment to the test itself, so sample dates are built from the test's own date. Without it, the real clock. */
"use strict";
const AT = process.env.TEST_NOW ? Date.parse(process.env.TEST_NOW) : NaN;
if (process.env.TEST_NOW && isNaN(AT)) throw new Error("TEST_NOW is not a date: " + process.env.TEST_NOW);
const START = Date.now();
exports.now = () => (isNaN(AT) ? Date.now() : AT + (Date.now() - START));
exports.set = async target => { if (!isNaN(AT)) await target.clock.install({ time: new Date(exports.now()) }); return target; };
exports.label = () => (isNaN(AT) ? "" : " (clock set to " + new Date(AT).toISOString() + ")");
