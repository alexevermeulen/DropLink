!macro customInstall
  WriteRegStr SHCTX "Software\Classes\*\shell\DropLink" "" "Verstuur met DropLink"
  WriteRegStr SHCTX "Software\Classes\*\shell\DropLink" "Icon" "$INSTDIR\DropLink.exe"
  WriteRegStr SHCTX "Software\Classes\*\shell\DropLink\command" "" '"$INSTDIR\DropLink.exe" --share "%1"'
  WriteRegStr SHCTX "Software\Classes\Directory\shell\DropLink" "" "Verstuur met DropLink"
  WriteRegStr SHCTX "Software\Classes\Directory\shell\DropLink\command" "" '"$INSTDIR\DropLink.exe" --share "%1"'
!macroend
!macro customUnInstall
  DeleteRegKey SHCTX "Software\Classes\*\shell\DropLink"
  DeleteRegKey SHCTX "Software\Classes\Directory\shell\DropLink"
!macroend
