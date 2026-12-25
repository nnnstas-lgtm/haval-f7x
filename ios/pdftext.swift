// Текст и число страниц PDF: swift pdftext.swift файл
import PDFKit
let d = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1]))!
print("страниц: \(d.pageCount)\n\(d.string ?? "")")
