// Печать отчёта движком WebKit, как на iPhone, но на Mac и без окон: osascript -l JavaScript ios/print.js отчёт.html отчёт.pdf
ObjC.import('Cocoa'); ObjC.import('WebKit');
function run(a) {
  const app = $.NSApplication.sharedApplication; app.setActivationPolicy(2);
  const tick = (f, s) => { const end = Date.now() + s * 1000; while (!f() && Date.now() < end) $.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.05)); return f(); };
  const r = $.NSMakeRect(0, 0, 595, 842), web = $.WKWebView.alloc.initWithFrameConfiguration(r, $.WKWebViewConfiguration.alloc.init);
  const win = $.NSWindow.alloc.initWithContentRectStyleMaskBackingDefer(r, 0, 2, false); win.contentView = web;
  web.loadHTMLStringBaseURL($.NSString.stringWithContentsOfFileEncodingError(a[0], 4, null), $());
  tick(() => false, 0.3); if (!tick(() => !web.isLoading, 10)) return 'не загрузилось';
  // сначала во временный файл: иначе старый отчёт на том же месте сойдёт за новый
  const fm = $.NSFileManager.defaultManager, tmp = a[1] + '.новый-' + Date.now() + '.pdf';
  const info = $.NSPrintInfo.alloc.init; info.paperSize = $.NSMakeSize(595, 842);
  for (const k of ['topMargin', 'bottomMargin', 'leftMargin', 'rightMargin']) info[k] = 34;
  info.jobDisposition = 'NSPrintSaveJob'; info.dictionary.setObjectForKey($.NSURL.fileURLWithPath(tmp), 'NSJobSavingURL');
  const op = web.printOperationWithPrintInfo(info); op.showsPrintPanel = false; op.showsProgressPanel = false; op.view.frame = r;
  op.runOperationModalForWindowDelegateDidRunSelectorContextInfo(win, $(), null, null);
  const size = () => { const x = fm.attributesOfItemAtPathError(tmp, null); return x.isNil() ? 0 : Number(ObjC.unwrap(x.objectForKey('NSFileSize'))); };
  let was = -1; if (!tick(() => { const n = size(), ok = n > 0 && n === was; was = n; return ok; }, 15)) return 'пусто';
  fm.removeItemAtPathError(a[1], null);
  return fm.moveItemAtPathToPathError(tmp, a[1], null) ? 'готово, байт: ' + was : 'не удалось записать ' + a[1];
}
