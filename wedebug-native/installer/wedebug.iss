; WeDebug Windows Setup Installer Script (Inno Setup 6 — Free & Open Source)
; Invoked by .github/workflows/release.yml with:
;   ISCC.exe /DAppVersion=0.16.0 /DSourceExe="..\target\x86_64-pc-windows-msvc\release\wedebug.exe" /DOutputDir="..\dist" installer\wedebug.iss

#ifndef AppVersion
  #define AppVersion "0.16.0"
#endif

#ifndef SourceExe
  #define SourceExe "..\target\x86_64-pc-windows-msvc\release\wedebug.exe"
#endif

#ifndef OutputDir
  #define OutputDir "..\dist"
#endif

[Setup]
AppId={{8D6B9E12-4F5A-4B2E-9C7A-1A2B3C4D5E6F}
AppName=WeDebug
AppVersion={#AppVersion}
AppVerName=WeDebug v{#AppVersion}
AppPublisher=WeDebug Contributors
AppPublisherURL=https://github.com/wedebug/wedebug
AppSupportURL=https://github.com/wedebug/wedebug/issues
DefaultDirName={autopf}\WeDebug
DefaultGroupName=WeDebug
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir={#OutputDir}
OutputBaseFilename=WeDebug-v{#AppVersion}-setup-x64
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
UninstallDisplayIcon={app}\wedebug.exe
DisableProgramGroupPage=yes
#ifdef SetupIcon
SetupIconFile={#SetupIcon}
#endif

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#SourceExe}"; DestDir: "{app}"; DestName: "wedebug.exe"; Flags: ignoreversion

[Icons]
Name: "{group}\WeDebug"; Filename: "{app}\wedebug.exe"
Name: "{group}\{cm:UninstallProgram,WeDebug}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\WeDebug"; Filename: "{app}\wedebug.exe"; Tasks: desktopicon

[Run]
Filename: "{app}\wedebug.exe"; Description: "{cm:LaunchProgram,WeDebug}"; Flags: nowait postinstall skipifsilent
