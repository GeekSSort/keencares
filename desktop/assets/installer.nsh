; The Windows installer's own pages (electron-builder reads assets/installer.nsh by itself).
; A short branded wizard: Welcome (Next), installing, Finish (with "Open KeenCares now" ticked).
; It always installs for the person signed in to Windows, as the one-click installer of 1.0.0 did, so it never asks
; for an administrator and updates install over it quietly. Saved with a BOM so the Bangla line reads right.

!macro customHeader
  !define MUI_FINISHPAGE_TITLE "KeenCares is ready"
  !define MUI_FINISHPAGE_TEXT "KeenCares is installed on this computer, with a shortcut on the desktop and in the Start menu.$\r$\n$\r$\nKeenCares এই কম্পিউটারে বসানো হয়েছে।"
  !define MUI_FINISHPAGE_RUN_TEXT "Open KeenCares now"
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Welcome to KeenCares"
  !define MUI_WELCOMEPAGE_TEXT "This puts the KeenCares till and back office on this computer.$\r$\n$\r$\nWhen it opens, a few short steps connect it to your shop.$\r$\n$\r$\nএই কম্পিউটারে KeenCares টিল ও ব্যাক অফিস বসানো হবে।$\r$\n$\r$\nClick Next to install."
  !insertmacro MUI_PAGE_WELCOME
!macroend

; no "for me or for everyone" page: always for this person
!macro customInstallMode
  StrCpy $isForceCurrentInstall "1"
!macroend
