const { withAppBuildGradle } = require('expo/config-plugins');

// `expo prebuild` writes the android folder anew and signs a release with the debug key. Sign it with the shop's own key instead,
// read from outside the repository (tools/android-keys.sh makes it). Without the key a release is left unsigned, so it does not
// install and cannot be handed out by mistake.
const LOAD = `
def kcSigning = new Properties()
def kcSigningDir = System.getenv("KC_ANDROID_SIGNING_DIR") ?: "\${System.getProperty('user.home')}/.keencares/android-signing"
def kcSigningFile = new File(kcSigningDir, "keencares.properties")
if (kcSigningFile.exists()) kcSigningFile.withInputStream { kcSigning.load(it) }
else logger.warn("No signing key in \${kcSigningDir}: a release build will be unsigned. Run: bash tools/android-keys.sh")

android {`;

const CONFIG = `signingConfigs {
        if (kcSigning.storeFile) {
            release {
                storeFile file(kcSigning.storeFile)
                storePassword kcSigning.storePassword
                keyAlias kcSigning.keyAlias
                keyPassword kcSigning.keyPassword
            }
        }`;

function swap(text, from, to) {
  if (text.split(from).length !== 2) throw new Error(`with-release-signing: expected one "${from}" in app/build.gradle; the Expo template changed`);
  return text.replace(from, () => to);
}

module.exports = (config) => {
  // GitHub numbers its builds (.github/workflows/android.yml); a build made by hand is 1
  const code = Number(process.env.KC_ANDROID_VERSION_CODE || 0);
  if (code) config = { ...config, android: { ...config.android, versionCode: code } };
  return withAppBuildGradle(config, (c) => {
    let text = swap(c.modResults.contents, '\nandroid {', LOAD);
    text = swap(text, 'signingConfigs {', CONFIG);
    // the release build type is the last one in the template that names the debug key
    const at = text.lastIndexOf('signingConfig signingConfigs.debug');
    if (at < text.indexOf('buildTypes {')) throw new Error('with-release-signing: no release signing line in app/build.gradle; the Expo template changed');
    c.modResults.contents = text.slice(0, at) + 'signingConfig signingConfigs.findByName("release")' + text.slice(at + 'signingConfig signingConfigs.debug'.length);
    return c;
  });
};
