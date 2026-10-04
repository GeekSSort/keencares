// iOS 27 stops an app at launch unless it uses the scene life cycle. Expo ships the scene delegate
// (ExpoAppSceneDelegate) but its project template does not switch it on yet, so this plugin does:
// it declares the scene in Info.plist and lets the scene delegate, not the app delegate, create the window.
// Remove this plugin once `npx expo prebuild` generates a project that does this by itself.
const { withInfoPlist, withAppDelegate } = require('expo/config-plugins')

module.exports = function withIosScenes(config) {
  config = withInfoPlist(config, (c) => {
    c.modResults.UIApplicationSceneManifest = {
      UIApplicationSupportsMultipleScenes: false,
      UISceneConfigurations: {
        UIWindowSceneSessionRoleApplication: [
          { UISceneConfigurationName: 'Default Configuration', UISceneDelegateClassName: 'EXExpoAppSceneDelegate' },
        ],
      },
    }
    return c
  })
  return withAppDelegate(config, (c) => {
    let src = c.modResults.contents
    if (!src.includes('ExpoReactNativeFactoryProvider')) {
      src = src.replace('class AppDelegate: ExpoAppDelegate {', 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {')
      // the scene delegate starts React Native in the window it creates
      src = src.replace(/#if os\(iOS\) \|\| os\(tvOS\)\s+window = UIWindow\(frame: UIScreen\.main\.bounds\)[\s\S]*?#endif\n/, '')
      if (!src.includes('ExpoReactNativeFactoryProvider') || src.includes('UIScreen.main.bounds')) {
        throw new Error('with-ios-scenes: AppDelegate.swift no longer matches; update the plugin')
      }
    }
    c.modResults.contents = src
    return c
  })
}
