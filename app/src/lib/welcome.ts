import AsyncStorage from '@react-native-async-storage/async-storage'

/** Set once the welcome pages were read or skipped, so they show on the first launch only. */
export const WELCOMED = 'kc-welcomed'
export const welcomed = () => AsyncStorage.setItem(WELCOMED, '1').catch(() => {})
