// Lets CocoaPods integrate Google sign-in's Swift pods as static libraries.
//
// Why it exists: react-native-nitro-google-signin pulls in GoogleSignIn, whose Swift pod AppCheckCore
// depends on GoogleUtilities and RecaptchaInterop. Those two do not define modules, so `pod install`
// stops with "The following Swift pods cannot yet be integrated as static libraries" and no iOS build can
// be made. The error itself names the fix: `:modular_headers => true` for those dependencies. Only the
// named pods change. The block is wrapped in marker comments, so running prebuild again does not add it twice.
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const BEGIN = '# @begin withGoogleModularHeaders (see plugins/withGoogleModularHeaders.js)';
const END = '# @end withGoogleModularHeaders';
const PODS = ['GoogleUtilities', 'RecaptchaInterop'];
const ANCHOR = /^([ \t]*)target '[^']+' do[ \t]*$/m;

module.exports = function withGoogleModularHeaders(config) {
  return withDangerousMod(config, [
    'ios',
    async (cfg) => {
      const file = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      let text = fs.readFileSync(file, 'utf8');
      if (text.includes(BEGIN)) return cfg;
      const block = [BEGIN, ...PODS.map((p) => `pod '${p}', :modular_headers => true`), END, ''].join('\n');
      text = text.replace(ANCHOR, (match) => `${block}${match}`);
      fs.writeFileSync(file, text);
      return cfg;
    },
  ]);
};
