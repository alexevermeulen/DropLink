import AppKit

@objc(DropLinkShare)
final class DropLinkShare: NSViewController {
    private var started = false
    private let label = NSTextField(labelWithString: "Selectie openen in DropLink…")
    override func loadView() {
        view = NSView(frame: NSRect(x:0,y:0,width:375,height:100))
        label.frame = NSRect(x:18,y:45,width:342,height:42)
        label.maximumNumberOfLines = 2
        view.addSubview(label)
        let close = NSButton(title:"Sluiten",target:self,action:#selector(finish))
        close.frame = NSRect(x:265,y:8,width:90,height:30)
        view.addSubview(close)
    }
    @objc func finish() { extensionContext?.completeRequest(returningItems:nil) }
    override func viewDidAppear() {
        super.viewDidAppear()
        guard !started, let ctx = extensionContext else { return }
        started = true
        let providers = ctx.inputItems.compactMap{$0 as? NSExtensionItem}.flatMap{$0.attachments ?? []}
        let group = DispatchGroup()
        var urls = [URL]()
        for p in providers where p.hasItemConformingToTypeIdentifier("public.file-url") {
            group.enter()
            p.loadItem(forTypeIdentifier:"public.file-url",options:nil) { item,_ in
                let url = (item as? URL) ?? (item as? Data).flatMap{URL(dataRepresentation:$0,relativeTo:nil)}
                DispatchQueue.main.async {
                    if let u = url, u.isFileURL { urls.append(u) }
                    group.leave()
                }
            }
        }
        group.notify(queue:.main) {
            guard !urls.isEmpty, urls.count == providers.count else {
                self.label.stringValue = "Probeer Finder → Voorzieningen → Verstuur met DropLink."
                return
            }
            let host = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
            NSWorkspace.shared.open(urls,withApplicationAt:host,configuration:NSWorkspace.OpenConfiguration()) { _,error in
                DispatchQueue.main.async {
                    if error == nil { self.finish() }
                    else { self.label.stringValue = "Gebruik de snelle taak ‘Verstuur met DropLink’." }
                }
            }
        }
    }
}
