; Nimble Engine kurulumuna eklemeler (electron-builder NSIS include)
; Başlat menüsüne "Nimble Engine'i kaldır" kısayolu; kaldırırken kısayol da silinir.
; Projeler (%APPDATA%\Nimble Engine) kaldırmada silinmez; böylece yeniden kurunca kaybolmaz.

!macro customInstall
  CreateShortCut "$SMPROGRAMS\Nimble Engine'i kaldır.lnk" "$INSTDIR\Uninstall Nimble Engine.exe" "" "$INSTDIR\Uninstall Nimble Engine.exe" 0
!macroend

!macro customUnInstall
  Delete "$SMPROGRAMS\Nimble Engine'i kaldır.lnk"
!macroend
