#ifndef MyAppVersion
#define MyAppVersion "1.1.0"
#endif

[Setup]
AppId={{2DA02F44-D186-4C70-83F5-B41D61C7E54E}
AppName=Lurnelly
AppVersion={#MyAppVersion}
AppPublisher=Lurnelly
DefaultDirName={localappdata}\Programs\Lurnelly
DefaultGroupName=Lurnelly
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=LurnellySetup-{#MyAppVersion}
SourceDir=..
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=lowest
SetupLogging=yes
UninstallDisplayName=Lurnelly

[Files]
Source: "index.js"; DestDir: "{app}"; Flags: ignoreversion
Source: "package.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "package-lock.json"; DestDir: "{app}"; Flags: ignoreversion
Source: ".env.example"; DestDir: "{app}"; Flags: ignoreversion
Source: "ecosystem.config.cjs"; DestDir: "{app}"; Flags: ignoreversion
Source: "setup-env.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "install-service.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "install.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "uninstall-service.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "uninstall.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "start.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "stop.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "restart.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "logs.bat"; DestDir: "{app}"; Flags: ignoreversion
Source: "INSTALL.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "src\*"; DestDir: "{app}\src"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Lurnelly\Panel"; Filename: "{win}\explorer.exe"; Parameters: "http://localhost:3001"
Name: "{autoprograms}\Lurnelly\Start"; Filename: "{app}\start.bat"; WorkingDir: "{app}"
Name: "{autoprograms}\Lurnelly\Logs"; Filename: "{app}\logs.bat"; WorkingDir: "{app}"
Name: "{autoprograms}\Lurnelly\Restart"; Filename: "{app}\restart.bat"; WorkingDir: "{app}"
Name: "{autoprograms}\Lurnelly\Uninstall"; Filename: "{uninstallexe}"

[UninstallRun]
Filename: "{cmd}"; Parameters: "/c ""{app}\uninstall-service.bat"""; WorkingDir: "{app}"; RunOnceId: "lurnelly-pm2-stop"; Flags: runhidden waituntilterminated skipifdoesntexist

[UninstallDelete]
Type: filesandordirs; Name: "{app}\node_modules"
Type: filesandordirs; Name: "{app}\.npm-cache"
Type: filesandordirs; Name: "{app}\.npm-tmp"
Type: filesandordirs; Name: "{app}\.puppeteer-cache"

[Code]
var
  TokenPage: TInputQueryWizardPage;
  TokenFileName: String;

function InitializeSetup(): Boolean;
var
  ResultCode: Integer;
begin
  if not Exec(ExpandConstant('{cmd}'), '/c where node', '', SW_HIDE, ewWaitUntilTerminated, ResultCode) or (ResultCode <> 0) then
  begin
    MsgBox('Node.js LTS is required before installing Lurnelly.', mbError, MB_OK);
    Result := False;
  end
  else
  begin
    Result := True;
  end;
end;

procedure InitializeWizard();
begin
  TokenPage := CreateInputQueryPage(
    wpSelectDir,
    'Activation',
    'Enter your key',
    'Paste the key assigned from the dashboard. Leave it blank only when upgrading an existing installation.'
  );
  TokenPage.Add('Key:', True);
end;

function ExistingEnvFileExists(): Boolean;
begin
  Result := FileExists(ExpandConstant('{app}\.env'));
end;

function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;

  if CurPageID = TokenPage.ID then
  begin
    if (Trim(TokenPage.Values[0]) = '') and not ExistingEnvFileExists() then
    begin
      MsgBox('Key is required for a new installation.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;

procedure WriteTokenFile();
begin
  TokenFileName := ExpandConstant('{tmp}\lurnelly-token.txt');

  if not SaveStringToFile(TokenFileName, TokenPage.Values[0], False) then
  begin
    RaiseException('Could not prepare key for setup.');
  end;
end;

procedure DeleteTokenFile();
begin
  if TokenFileName <> '' then
  begin
    DeleteFile(TokenFileName);
  end;
end;

procedure RunLurnellySetup();
var
  ResultCode: Integer;
  Parameters: String;
  LogFileName: String;
begin
  WizardForm.StatusLabel.Caption := 'Configuring Lurnelly...';
  WriteTokenFile();

  LogFileName := ExpandConstant('{app}\install.log');
  Parameters := '/c ' + AddQuotes(
    AddQuotes(ExpandConstant('{app}\install-service.bat')) +
    ' --wizard ' + AddQuotes(TokenFileName) +
    ' --no-start' +
    ' > ' + AddQuotes(LogFileName) + ' 2>&1'
  );

  if not Exec(ExpandConstant('{cmd}'), Parameters, ExpandConstant('{app}'), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
  begin
    DeleteTokenFile();
    RaiseException('Could not start Lurnelly setup.');
  end;

  DeleteTokenFile();

  if ResultCode <> 0 then
  begin
    RaiseException('Lurnelly setup failed. Exit code: ' + IntToStr(ResultCode) + '. Log: ' + LogFileName);
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssPostInstall then
  begin
    RunLurnellySetup();
  end;
end;

procedure DeinitializeSetup();
begin
  DeleteTokenFile();
end;
