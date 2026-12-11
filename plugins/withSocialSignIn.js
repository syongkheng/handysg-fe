// Wires "Continue with Google" into the native projects without ever breaking a build.
//
// react-native-nitro-google-signin's own config plugin throws when it has no iOS URL scheme, which would
// stop every build (including ones made before the owner has Google client IDs). So this wrapper reads the
// public iOS client ID from EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID (the same key the app reads at run time; see
// env.example), turns it into the reversed form Google needs ("com.googleusercontent.apps.<id>"), and hands
// that to the real plugin. With no key set, a harmless placeholder scheme is registered instead and a warning
// is printed; the Google button stays hidden anyway until the API says Google is on.
const nitro = require('react-native-nitro-google-signin/app.plugin.js');

const SUFFIX = '.apps.googleusercontent.com';
const PLACEHOLDER = 'com.googleusercontent.apps.not-configured';

function reversedClientId(clientId) {
  const id = (clientId || '').trim();
  if (!id.endsWith(SUFFIX)) return undefined;
  const prefix = id.slice(0, -SUFFIX.length);
  return /^[A-Za-z0-9-]+$/.test(prefix) ? `com.googleusercontent.apps.${prefix}` : undefined;
}

module.exports = function withSocialSignIn(config) {
  const iosUrlScheme = reversedClientId(process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID);
  if (!iosUrlScheme) {
    console.warn(
      'withSocialSignIn: EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is missing or not an iOS client ID ("<id>.apps.googleusercontent.com"). ' +
        'Using a placeholder URL scheme: Google sign-in will not work on iOS in this build.',
    );
  }
  return nitro(config, { iosUrlScheme: iosUrlScheme ?? PLACEHOLDER });
};
