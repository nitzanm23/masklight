; MaskLight: the Windows installer, made by Inno Setup from PyInstaller's dist\MaskLight\.
;
; The release workflow runs it as: iscc /DAppVersion=1.0.0 packaging\windows\masklight.iss
; It installs into Program Files (or the user's own folder, if they choose), adds MaskLight to
; the Start menu, opens .masklight projects with a double-click, and has an uninstaller. Setup
; speaks English or Hebrew, chosen by the Windows display language (Hebrew.isl comes with Inno
; Setup 6). The file is saved as UTF-8 with a byte order mark, which Inno Setup needs to read
; the Hebrew in it.

#ifndef AppVersion
  #define AppVersion "1.3.0"
#endif

[Setup]
; The same id in every version, so a new installer updates the installed app in place.
AppId={{F571B377-23E3-4413-9EF0-4D87DB80F8D2}
AppName=MaskLight
AppVersion={#AppVersion}
AppVerName=MaskLight {#AppVersion}
AppPublisher=NM Dev
AppPublisherURL=https://nitzanm23.github.io/masklight/
AppSupportURL=https://github.com/nitzanm23/masklight/issues
DefaultDirName={autopf}\MaskLight
DefaultGroupName=MaskLight
DisableProgramGroupPage=yes
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=..\..\installers
OutputBaseFilename=MaskLight-Windows-Setup
SetupIconFile=..\icons\masklight.ico
UninstallDisplayIcon={app}\MaskLight.exe
LicenseFile=..\..\LICENSE
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
ChangesAssociations=yes

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"
Name: "hebrew"; MessagesFile: "compiler:Languages\Hebrew.isl"

[CustomMessages]
english.ProjectType=MaskLight project
hebrew.ProjectType=פרויקט MaskLight

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "..\..\dist\MaskLight\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\MaskLight"; Filename: "{app}\MaskLight.exe"
Name: "{autodesktop}\MaskLight"; Filename: "{app}\MaskLight.exe"; Tasks: desktopicon

[Registry]
; .masklight files open in MaskLight, with its icon.
Root: HKA; Subkey: "Software\Classes\.masklight"; ValueType: string; ValueName: ""; ValueData: "MaskLight.Project"; Flags: uninsdeletevalue
Root: HKA; Subkey: "Software\Classes\MaskLight.Project"; ValueType: string; ValueName: ""; ValueData: "{cm:ProjectType}"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\MaskLight.Project\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: "{app}\MaskLight.exe,0"
Root: HKA; Subkey: "Software\Classes\MaskLight.Project\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\MaskLight.exe"" ""%1"""

[Run]
Filename: "{app}\MaskLight.exe"; Description: "{cm:LaunchProgram,MaskLight}"; Flags: nowait postinstall skipifsilent
