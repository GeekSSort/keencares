#!/usr/bin/env bash
# Makes the release signing key of each Android app, once. Run it yourself: bash tools/android-keys.sh
# It asks for a password per app and writes, outside this repository (which is public), into ~/.keencares/android-signing:
#   keenadmin.jks + keenadmin.properties   the staff app    (mobile/, com.keencares.app)
#   keencares.jks + keencares.properties   the customer app (app/, com.keencares.shop)
# The builds read the .properties file. An existing key is never replaced: a phone only accepts an update signed with the same key.
# Back up the whole folder and the passwords somewhere safe. KC_ANDROID_SIGNING_DIR puts it in another folder.
set -euo pipefail
dir="${KC_ANDROID_SIGNING_DIR:-$HOME/.keencares/android-signing}"
command -v keytool >/dev/null || { echo "keytool is missing: install a JDK (21) first"; exit 1; }
umask 077
mkdir -p "$dir"
dir="$(cd "$dir" && pwd)"

make_key() { # make_key <file name> <app name>
  local jks="$dir/$1.jks" props="$dir/$1.properties" again
  if [ -e "$jks" ] || [ -e "$props" ]; then echo "$2: there is already a key in $dir, left as it is"; return; fi
  while :; do
    read -rsp "$2: choose a password (12 or more letters, digits or . _ - ): " KC_PASS; echo
    # a .properties file gives \ : = # and spaces a meaning of their own, so only plain characters are taken
    if ! [[ "$KC_PASS" =~ ^[A-Za-z0-9._-]{12,}$ ]]; then echo "  Too short, or it has other characters. Try again."; continue; fi
    read -rsp "$2: the same password again: " again; echo
    [ "$KC_PASS" = "$again" ] && break
    echo "  The two are different. Try again."
  done
  export KC_PASS
  # the password goes through the environment, so it is not in the list of running programs
  keytool -genkeypair -keystore "$jks" -storetype PKCS12 -alias "$1" -keyalg RSA -keysize 4096 -validity 10000 \
    -dname "CN=$2, O=KeenCares, C=BD" -storepass:env KC_PASS >/dev/null 2>&1 || { rm -f "$jks"; echo "$2: keytool failed"; exit 1; }
  printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' "$jks" "$KC_PASS" "$1" "$KC_PASS" > "$props"
  echo "$2: key made. Its fingerprint (safe to share):"
  keytool -list -v -keystore "$jks" -storepass:env KC_PASS 2>/dev/null | grep 'SHA256:' | sed 's/^[[:space:]]*/  /'
  unset KC_PASS
}

make_key keenadmin KeenAdmin
make_key keencares KeenCares
echo
echo "Done: $dir"
echo "Now copy that folder and both passwords to a safe place that is not this computer."
