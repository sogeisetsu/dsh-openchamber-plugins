# Diagnose/repair the Windows rights DSH's sandbox grant needs and extend the
# workspace capability grant to a linked worktree's Git directories.
#
# Run from the plugin Host (unconfined). Never run inside a confined shell:
# a confined token cannot write DACLs or integrity labels.
#
# Request JSON (UTF-8):
#   { "entries": [ { "path": "...", "ensureUserAccess": true,
#                    "capabilitySid": "S-1-4-...", "setLowLabel": true } ] }
# Response JSON (stdout): { "results": [ { ... } ] }.
param(
  [Parameter(Mandatory = $true)][string]$RequestFile
)

$ErrorActionPreference = 'Stop'

if (-not ('DshGitSandboxAccess' -as [type])) {
  Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using System.Security.Principal;

public static class DshGitSandboxAccess
{
    public const uint WRITE_DAC = 0x00040000;
    public const uint WRITE_OWNER = 0x00080000;
    public const uint SANDBOX_WRITE_MASK = 0x00110156;
    public const uint FILE_DELETE_CHILD = 0x00000040;
    private const int SE_FILE_OBJECT = 1;
    private const uint DACL_SECURITY_INFORMATION = 0x00000004;
    private const uint LABEL_SECURITY_INFORMATION = 0x00000010;
    private const uint PROTECTED_DACL_SECURITY_INFORMATION = 0x80000000;
    private const uint FILE_FLAG_BACKUP_SEMANTICS_AND_OPEN_REPARSE = 0x02200000;
    private const uint OPEN_EXISTING = 3;

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(
        string lpFileName, uint dwDesiredAccess, uint dwShareMode, IntPtr lpSecurityAttributes,
        uint dwCreationDisposition, uint dwFlagsAndAttributes, IntPtr hTemplateFile);

    [DllImport("advapi32.dll", CharSet = CharSet.Unicode)]
    private static extern uint SetNamedSecurityInfoW(
        string pObjectName, int ObjectType, uint SecurityInfo,
        IntPtr psidOwner, IntPtr psidGroup, byte[] pDacl, byte[] pSacl);

    private static bool HasAccess(string path, uint access)
    {
        using (var handle = CreateFileW(path, access, 7, IntPtr.Zero, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS_AND_OPEN_REPARSE, IntPtr.Zero))
        {
            if (!handle.IsInvalid) return true;
            int error = Marshal.GetLastWin32Error();
            if (error == 5) return false;
            throw new Win32Exception(error, "CreateFileW access check failed: " + path);
        }
    }

    public static string InspectUserAccess(string path)
    {
        if (HasAccess(path, WRITE_DAC | WRITE_OWNER)) return "ok";
        if (HasAccess(path, WRITE_DAC)) return "missing-write-owner";
        return "missing-write-dac";
    }

    private static bool HasRule(AuthorizationRuleCollection rules, SecurityIdentifier sid, AccessControlType type, int mask, InheritanceFlags flags)
    {
        foreach (AuthorizationRule item in rules)
        {
            var rule = item as FileSystemAccessRule;
            if (rule == null) continue;
            var owner = rule.IdentityReference as SecurityIdentifier;
            if (owner == null || !owner.Equals(sid)) continue;
            if (rule.AccessControlType != type) continue;
            if (((int)rule.FileSystemRights & mask) != mask) continue;
            if ((rule.InheritanceFlags & flags) != flags) continue;
            return true;
        }
        return false;
    }

    private static byte[] BuildLabelSacl(bool container)
    {
        var low = new SecurityIdentifier("S-1-16-4096");
        byte[] sid = new byte[low.BinaryLength];
        low.GetBinaryForm(sid, 0);
        int aceSize = 8 + sid.Length;
        byte[] acl = new byte[8 + aceSize];
        acl[0] = 2;
        acl[1] = 0;
        acl[2] = (byte)(acl.Length & 0xFF);
        acl[3] = (byte)((acl.Length >> 8) & 0xFF);
        acl[4] = 1;
        acl[5] = 0;
        acl[6] = 0;
        acl[7] = 0;
        int offset = 8;
        acl[offset] = 0x11;
        acl[offset + 1] = (byte)(container ? 0x03 : 0x00);
        acl[offset + 2] = (byte)(aceSize & 0xFF);
        acl[offset + 3] = (byte)((aceSize >> 8) & 0xFF);
        acl[offset + 4] = 1;
        acl[offset + 5] = 0;
        acl[offset + 6] = 0;
        acl[offset + 7] = 0;
        Buffer.BlockCopy(sid, 0, acl, offset + 8, sid.Length);
        return acl;
    }

    private static void PersistDacl(string path, FileSystemSecurity security, bool setLowLabel, bool container)
    {
        string sddl = security.GetSecurityDescriptorSddlForm(AccessControlSections.Access);
        var raw = new RawSecurityDescriptor(sddl);
        bool isProtected = (raw.ControlFlags & ControlFlags.DiscretionaryAclProtected) != 0;
        byte[] dacl = new byte[raw.DiscretionaryAcl.BinaryLength];
        raw.DiscretionaryAcl.GetBinaryForm(dacl, 0);
        byte[] sacl = setLowLabel ? BuildLabelSacl(container) : null;
        uint info = DACL_SECURITY_INFORMATION | (isProtected ? PROTECTED_DACL_SECURITY_INFORMATION : 0u);
        if (setLowLabel) info |= LABEL_SECURITY_INFORMATION;
        uint result = SetNamedSecurityInfoW(path, SE_FILE_OBJECT, info, IntPtr.Zero, IntPtr.Zero, dacl, sacl);
        if (result != 0) throw new Win32Exception((int)result, "SetNamedSecurityInfoW failed (Win32 " + result + ") for " + path);
    }

    private static bool Exists(string path, bool isDirectory)
    {
        return isDirectory ? Directory.Exists(path) : File.Exists(path);
    }

    private static FileSystemSecurity LoadSecurity(string path, bool isDirectory)
    {
        return isDirectory
            ? (FileSystemSecurity)new DirectorySecurity(path, AccessControlSections.Access)
            : new FileSecurity(path, AccessControlSections.Access);
    }

    private static string EnsureUserAccessCore(string path, bool isDirectory)
    {
        if (!Exists(path, isDirectory)) return "not-found";
        if (HasAccess(path, WRITE_DAC | WRITE_OWNER)) return "present";
        if (!HasAccess(path, WRITE_DAC)) return "missing-write-dac";
        var security = LoadSecurity(path, isDirectory);
        var me = WindowsIdentity.GetCurrent().User;
        var rule = new FileSystemAccessRule(
            me, FileSystemRights.FullControl, InheritanceFlags.None, PropagationFlags.None, AccessControlType.Allow);
        security.AddAccessRule(rule);
        PersistDacl(path, security, false, isDirectory);
        return HasAccess(path, WRITE_DAC | WRITE_OWNER) ? "granted" : "granted-unverified";
    }

    public static string EnsureUserAccess(string path)
    {
        return EnsureUserAccessCore(path, true);
    }

    public static string ApplySandboxAccess(string path, string capabilitySid, bool setLowLabel)
    {
        return ApplyObjectAccess(path, true, capabilitySid, setLowLabel);
    }

    public static string ApplyObjectAccess(string path, bool isDirectory, string capabilitySid, bool setLowLabel)
    {
        if (!Exists(path, isDirectory)) return "not-found";
        string userAccess = EnsureUserAccessCore(path, isDirectory);
        if (userAccess != "present" && userAccess != "granted" && userAccess != "granted-unverified")
        {
            return "user-" + userAccess;
        }
        var security = LoadSecurity(path, isDirectory);
        var rules = security.GetAccessRules(true, true, typeof(SecurityIdentifier));
        bool changed = false;
        if (!String.IsNullOrEmpty(capabilitySid))
        {
            var capability = new SecurityIdentifier(capabilitySid);
            InheritanceFlags inheritFlags = isDirectory
                ? (InheritanceFlags.ContainerInherit | InheritanceFlags.ObjectInherit)
                : InheritanceFlags.None;
            if (!HasRule(rules, capability, AccessControlType.Allow, (int)SANDBOX_WRITE_MASK,
                inheritFlags))
            {
                security.AddAccessRule(new FileSystemAccessRule(
                    capability, (FileSystemRights)SANDBOX_WRITE_MASK, inheritFlags,
                    PropagationFlags.None, AccessControlType.Allow));
                changed = true;
            }
            if (isDirectory)
            {
                var world = new SecurityIdentifier("S-1-1-0");
                if (!HasRule(rules, world, AccessControlType.Deny, (int)FILE_DELETE_CHILD, InheritanceFlags.ContainerInherit))
                {
                    security.AddAccessRule(new FileSystemAccessRule(
                        world, (FileSystemRights)FILE_DELETE_CHILD,
                        InheritanceFlags.ContainerInherit, PropagationFlags.None, AccessControlType.Deny));
                    changed = true;
                }
            }
        }
        if (!changed && !setLowLabel) return "unchanged";
        PersistDacl(path, security, setLowLabel, isDirectory);
        if (changed && setLowLabel) return "granted+label";
        return changed ? "granted" : "label";
    }
}
'@
}

try {
  $raw = [System.IO.File]::ReadAllText($RequestFile, [System.Text.Encoding]::UTF8)
  $request = $raw | ConvertFrom-Json
  $entries = @($request.entries)
} catch {
  [Console]::Error.WriteLine("invalid request: $($_.Exception.Message)")
  exit 2
}

$results = New-Object System.Collections.ArrayList
foreach ($entry in $entries) {
  $path = [string]$entry.path
  $result = [ordered]@{
    path = $path
    userAccess = 'skipped'
    capability = 'skipped'
    label = 'skipped'
    error = $null
  }
  try {
    $isDirectory = if ($null -ne $entry.directory) { [bool]$entry.directory } else { $true }
    $exists = if ($isDirectory) { [System.IO.Directory]::Exists($path) } else { [System.IO.File]::Exists($path) }
    if (-not $exists) {
      if ($isDirectory) { throw "path is not an existing directory: $path" }
      throw "path is not an existing file: $path"
    }
    if ($entry.ensureUserAccess -eq $true) {
      $result.userAccess = [DshGitSandboxAccess]::EnsureUserAccess($path)
    }
    if ($entry.inspectUserAccess -eq $true) {
      $result.userAccess = [DshGitSandboxAccess]::InspectUserAccess($path)
    }
    $capabilitySid = if ($null -ne $entry.capabilitySid) { [string]$entry.capabilitySid } else { '' }
    $setLowLabel = $entry.setLowLabel -eq $true
    if ($capabilitySid.Length -gt 0 -or $setLowLabel) {
      $applied = [DshGitSandboxAccess]::ApplyObjectAccess($path, $isDirectory, $capabilitySid, $setLowLabel)
      if ($applied -eq 'not-found' -or $applied.StartsWith('user-')) {
        throw "access update failed: $applied"
      }
      if ($capabilitySid.Length -gt 0) {
        $result.capability = if ($applied -eq 'unchanged') { 'unchanged' } elseif ($applied -eq 'label') { 'unchanged' } else { $applied }
      }
      if ($setLowLabel) { $result.label = 'set' }
    }
  } catch {
    $result.error = $_.Exception.Message
  }
  [void]$results.Add([pscustomobject]$result)
}

$payload = [pscustomobject]@{ results = @($results) }
[Console]::Out.WriteLine(($payload | ConvertTo-Json -Depth 6 -Compress))
