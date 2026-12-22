#!/usr/bin/env node
// The iOS licence is for the bundle identifier ai.qazsmartvision.alpr.demo.ios. Cordova names the iOS bundle after the
// widget id (ai.qazsmartvision.alpr.demo, the Android application id), so this sets the iOS build's bundle id and
// signing team (the same team as the React Native iOS demo).
const fs = require('fs');
const path = require('path');

const TEAM = '6G7RACBX72';
const BUNDLE = 'ai.qazsmartvision.alpr.demo.ios';

module.exports = function (context) {
  const platforms = (context.opts && context.opts.platforms) || [];
  if (!platforms.includes('ios')) return;
  const iosDir = path.join(context.opts.projectRoot, 'platforms', 'ios');
  const xcodeproj = fs.readdirSync(iosDir).find((name) => name.endsWith('.xcodeproj'));
  if (!xcodeproj) return;
  const file = path.join(iosDir, xcodeproj, 'project.pbxproj');
  const before = fs.readFileSync(file, 'utf8');
  // Drop team lines this hook added before, so the team appears once per build configuration.
  const cleaned = before.replace(new RegExp(`^\\s*DEVELOPMENT_TEAM = ${TEAM};\\n`, 'gm'), '');
  const after = cleaned.replace(
    /^(\s*)PRODUCT_BUNDLE_IDENTIFIER = "?ai\.qazsmartvision\.alpr\.demo"?;/gm,
    (match, indent) => `${indent}DEVELOPMENT_TEAM = ${TEAM};\n${indent}PRODUCT_BUNDLE_IDENTIFIER = "${BUNDLE}";`
  );
  if (after !== before) fs.writeFileSync(file, after);
};
