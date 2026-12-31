; The Windows installer: installs for this person only, so no administrator password is needed.
Unicode true
!include MUI2.nsh
!include FileFunc.nsh
!define NAME "Parachute Pet"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\ParachutePet"
Name "${NAME}"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Parachute Pet"
RequestExecutionLevel user
!ifndef QUICK
SetCompressor /SOLID lzma
!endif
BrandingText "${NAME} ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey FileDescription "${NAME} Setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey ProductVersion "${VERSION}"
VIAddVersionKey LegalCopyright ""
!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_WELCOMEPAGE_TITLE "Meet your Parachute Pet"
!define MUI_WELCOMEPAGE_TEXT "A small 3D buddy and its cat will live at the bottom of your screen. They walk, climb, play and parachute down.$\r$\n$\r$\nRight-click the pet for its menu, and to quit.$\r$\n$\r$\nClick Install to start."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Parachute Pet.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Start Parachute Pet now"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English

Function .onInit ; always its own folder, so uninstalling can never empty another one
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Parachute Pet"
FunctionEnd

!macro CLOSE ; the pet must not be running while its files change
  nsExec::Exec 'taskkill /F /T /IM "Parachute Pet.exe"'
  Pop $0
  Sleep 800
!macroend

Section
  !insertmacro CLOSE
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${APP}\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  IfFileExists "$DESKTOP\${NAME}.lnk" +3 ; never replace a shortcut that is already there
    CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\Parachute Pet.exe"
    WriteRegStr HKCU "${KEY}" DesktopShortcut "yes"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\Parachute Pet.exe"
  WriteRegStr HKCU "${KEY}" DisplayName "${NAME}"
  WriteRegStr HKCU "${KEY}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\Parachute Pet.exe"
  WriteRegStr HKCU "${KEY}" InstallLocation "$INSTDIR"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" QuietUninstallString '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${KEY}" EstimatedSize "$0"
SectionEnd

Section Uninstall
  !insertmacro CLOSE
  IfFileExists "$INSTDIR\Parachute Pet.exe" 0 +2 ; only ever empty its own folder
    RMDir /r "$INSTDIR"
  ReadRegStr $0 HKCU "${KEY}" DesktopShortcut
  StrCmp $0 "yes" 0 +2 ; only the shortcut that this installer made
    Delete "$DESKTOP\${NAME}.lnk"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "electron.app.Parachute Pet"
  DeleteRegKey HKCU "${KEY}"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Also delete your pet's settings and daily logs?" /SD IDNO IDNO keep
    RMDir /r "$APPDATA\Parachute Pet"
  keep:
SectionEnd
