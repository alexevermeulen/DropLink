import pathlib,plistlib,sys,subprocess
root=pathlib.Path(sys.argv[1])
def plist(p,**values):
 p.parent.mkdir(parents=True,exist_ok=True)
 p.write_bytes(plistlib.dumps(values))
ext=root/'PlugIns/DropLinkShare.appex/Contents'
plist(ext/'Info.plist',CFBundleExecutable='DropLinkShare',CFBundleName='DropLinkShare',CFBundleDisplayName='DropLink',CFBundleIdentifier='nl.alexevermeulen.droplink.share',CFBundlePackageType='XPC!',CFBundleVersion='0.4.0',CFBundleShortVersionString='0.4.0',LSMinimumSystemVersion='12.0',NSExtension=dict(NSExtensionPointIdentifier='com.apple.share-services',NSExtensionPrincipalClass='DropLinkShare',NSExtensionAttributes=dict(NSExtensionActivationRule=dict(NSExtensionActivationSupportsFileWithMaxCount=100))))
(ext/'MacOS').mkdir(exist_ok=True)
subprocess.run(['swiftc','-O','-application-extension','-parse-as-library','-target',__import__('platform').machine()+'-apple-macos12.0','-Xlinker','-e','-Xlinker','_NSExtensionMain','build/Share.swift','-o',str(ext/'MacOS/DropLinkShare')],check=True)
plist(root.parent.parent/'share.plist',**{'com.apple.security.app-sandbox':True,'com.apple.security.files.user-selected.read-only':True})
subprocess.run(['codesign','--force','--sign','-','--entitlements',str(root.parent.parent/'share.plist'),str(ext.parent)],check=True)
w=root/'Resources/Verstuur met DropLink.workflow/Contents'
title='Verstuur met DropLink'
plist(w/'Info.plist',NSServices=[dict(NSMenuItem=dict(default=title),NSMessage='runWorkflowAsService',NSSendFileTypes=['public.item'],NSRequiredContext={'NSApplicationIdentifier':'com.apple.finder'})])
action={'AMAccepts':dict(Container='List',Optional=True,Types=['com.apple.cocoa.string']),'AMProvides':dict(Container='List',Types=['com.apple.cocoa.string']),'ActionBundlePath':'/System/Library/Automator/Run Shell Script.action','ActionName':'Run Shell Script','ActionParameters':dict(COMMAND_STRING='/usr/bin/open -b nl.alexevermeulen.droplink "$@"',inputMethod=1,shell='/bin/zsh',source='',CheckedForUserDefaultShell=True),'BundleIdentifier':'com.apple.RunShellScript','Class Name':'RunShellScriptAction','isViewVisible':True,'UUID':'AB18A397-0A26-48DF-80D2-CAB71A423563','InputUUID':'F8F1D89B-60FE-4A69-AFCB-993800EC9599','OutputUUID':'FE95CE27-9F8E-4EF9-BC26-3229B2570522'}
plist(w/'document.wflow',AMApplicationBuild='523',AMApplicationVersion='2.10',AMDocumentVersion='2',actions=[dict(action=action)],connectors={},workflowMetaData=dict(workflowTypeIdentifier='com.apple.Automator.servicesMenu',serviceInputTypeIdentifier='com.apple.Automator.fileSystemObject',serviceOutputTypeIdentifier='com.apple.Automator.nothing',serviceApplicationBundleID='com.apple.finder',serviceApplicationPath='/System/Library/CoreServices/Finder.app',serviceProcessesInput=0))
